const http = require('node:http');
const { randomUUID, randomBytes, createHash } = require('node:crypto');
const createApp = require('../../src/app');
const {createAuthModule} = require('../../src/modules/auth');
const {createHasher} = require('../../src/modules/auth/infrastructure/password-hasher');
const {runMigration,testPool,clearAuth} = require('../helpers/database');
const jwt = require('jsonwebtoken');
const password = 'contraseña ficticia de prueba';
const env = {JWT_SECRET:'test-only-secret-not-for-production-123456789',JWT_EXPIRES_IN:'30m'};
let pool, server, url, userId, hash;
class Browser {
 constructor(){ this.cookies=new Map();this.csrf=''; }
 async request(path,method='GET',body,extra={}) {
   const headers={cookie:[...this.cookies].map(([k,v])=>`${k}=${v}`).join('; '),...extra};
   if(method!=='GET') {headers['Content-Type']='application/json';headers['X-CSRF-Token']=extra['X-CSRF-Token'] ?? this.csrf;}
   const response=await fetch(url+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
   for(const cookie of response.headers.getSetCookie()) {
     const first=cookie.split(';')[0];const split=first.indexOf('=');this.cookies.set(first.slice(0,split),first.slice(split+1));
   }
   return response;
 }
 async token(){const res=await this.request('/api/v1/auth/csrf');this.csrf=(await res.json()).csrfToken;}
 async login(email='client@example.ec',pass=password){return this.request('/api/v1/auth/login','POST',{email,password:pass});}
}
beforeAll(async()=>{runMigration();pool=testPool();hash=await (await createHasher()).hash(password);});
beforeEach(async()=>{
 await clearAuth(pool);userId=randomUUID();
 await pool.query("INSERT INTO users(id,email,password_hash,role) VALUES($1,'client@example.ec',$2,'CUSTOMER')",[userId,hash]);
 const auth=await createAuthModule({pool,env});
 server=http.createServer(createApp({auth,pool,trustProxy:true}));
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 url=`http://127.0.0.1:${server.address().port}`;
});
afterEach(async()=>{if(server) await new Promise(resolve=>server.close(resolve));});
afterAll(async()=>{if(pool) await pool.end();});
test('login crea sesión, claims y cookie HttpOnly/Lax con vigencia idéntica',async()=>{
 const browser=new Browser();await browser.token();const res=await browser.login(' CLIENT@EXAMPLE.EC ');
 expect(res.status).toBe(200);expect(await res.text()).toBe('');
 const cookie=res.headers.getSetCookie().find(c=>c.startsWith('access_token='));
 expect(cookie).toContain('HttpOnly');expect(cookie).toContain('SameSite=Lax');expect(cookie).not.toContain('Secure');
 const claims=jwt.verify(decodeURIComponent(browser.cookies.get('access_token')),env.JWT_SECRET);
 expect(claims.sub).toBe(userId);expect(claims.role).toBe('CUSTOMER');expect(claims.cooperative_id).toBeNull();
 const result=await pool.query('SELECT * FROM auth_sessions WHERE id=$1',[claims.sid]);
 expect(result.rows).toHaveLength(1);expect(result.rows[0].expires_at.getTime()).toBe(claims.exp*1000);
});
test('cookie lleva Secure con HTTPS detrás de proxy de loopback autorizado',async()=>{
 const browser=new Browser();await browser.token();const res=await browser.request('/api/v1/auth/login','POST',{email:'client@example.ec',password},{'X-Forwarded-Proto':'https'});
 expect(res.status).toBe(200);expect(res.headers.get('set-cookie')).toContain('Secure');
});
test('CSRF ausente, manipulado o coincidente pero falsificado no permite login',async()=>{
 const browser=new Browser();expect((await browser.login()).status).toBe(403);
 await browser.token();browser.csrf+='x';expect((await browser.login()).status).toBe(403);
 browser.cookies.set('csrf_token','arbitrario');browser.csrf='arbitrario';expect((await browser.login()).status).toBe(403);
 expect((await pool.query('SELECT * FROM auth_sessions')).rows).toHaveLength(0);
});
test('cuenta inexistente y contraseña incorrecta son indistinguibles',async()=>{
 const browser=new Browser();await browser.token();const a=await browser.login('missing@example.ec');const b=await browser.login('client@example.ec','contraseña incorrecta larga');
 expect(a.status).toBe(401);expect(b.status).toBe(401);expect(await a.json()).toEqual(await b.json());
});
test('valida campos y rechaza rol/cooperativa suministrados en el cuerpo',async()=>{
 const browser=new Browser();await browser.token();
 for(const body of [{},{email:'bad',password},{email:'client@example.ec',password:'short'},{email:'client@example.ec',password,role:'SYSTEM_ADMIN'}]) {
 expect((await browser.request('/api/v1/auth/login','POST',body)).status).toBe(400);
 }
});
test('bloquea sexto intento por cuenta, incluso con contraseña correcta',async()=>{
 const browser=new Browser();await browser.token();for(let i=0;i<5;i++)expect((await browser.login('client@example.ec','contraseña equivocada larga')).status).toBe(401);
 expect((await browser.login()).status).toBe(429);
});
test('bloquea la IP tras 20 fallos distribuidos entre cuentas',async()=>{
 const browser=new Browser();await browser.token();for(let i=0;i<20;i++)expect((await browser.login(`missing${i}@example.ec`)).status).toBe(401);
 expect((await browser.login()).status).toBe(429);
});
module.exports = {Browser};

test('me exige sesión vigente y consulta datos actuales sin exponer hash',async()=>{
 const browser=new Browser();expect((await browser.request('/api/v1/auth/me')).status).toBe(401);
 await browser.token();await browser.login();const res=await browser.request('/api/v1/auth/me');
 expect(res.status).toBe(200);expect(await res.json()).toEqual({user:{id:userId,email:'client@example.ec',role:'CUSTOMER',cooperative_id:null}});
 await pool.query("UPDATE users SET role='SYSTEM_ADMIN' WHERE id=$1",[userId]);
 expect((await browser.request('/api/v1/auth/me')).status).toBe(401);
});
test('me rechaza sesión revocada, vencida y token firmado con otra clave',async()=>{
 const browser=new Browser();await browser.token();await browser.login();
 const saved=browser.cookies.get('access_token');
 await pool.query('UPDATE auth_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE user_id=$1',[userId]);
 expect((await browser.request('/api/v1/auth/me')).status).toBe(401);
 await pool.query("UPDATE auth_sessions SET revoked_at=NULL,expires_at=CURRENT_TIMESTAMP-interval '1 minute' WHERE user_id=$1",[userId]);
 expect((await browser.request('/api/v1/auth/me')).status).toBe(401);
 const claims=jwt.decode(decodeURIComponent(saved));browser.cookies.set('access_token',jwt.sign(claims,'wrong-secret'));
 expect((await browser.request('/api/v1/auth/me')).status).toBe(401);
});

test('logout exige CSRF y revoca solo la sesión actual, incluso si se reutiliza el JWT',async()=>{
 const first=new Browser();const second=new Browser();
 await first.token();await first.login();await second.token();await second.login();
 const oldToken=first.cookies.get('access_token');
 expect((await first.request('/api/v1/auth/logout','POST',{})).status).toBe(403);
 await first.token();expect((await first.request('/api/v1/auth/logout','POST',{})).status).toBe(204);
 expect(first.cookies.get('access_token')).toBe('');
 first.cookies.set('access_token',oldToken);
 expect((await first.request('/api/v1/auth/me')).status).toBe(401);
 expect((await second.request('/api/v1/auth/me')).status).toBe(200);
 const result=await pool.query('SELECT count(*)::int AS count FROM auth_sessions WHERE revoked_at IS NOT NULL');
 expect(result.rows[0].count).toBe(1);
});

test('registro crea CUSTOMER sin cooperativa ni login automático y permite iniciar sesión',async()=>{
 const browser=new Browser();await browser.token();
 const res=await browser.request('/api/v1/auth/register','POST',{email:' NEW@EXAMPLE.EC ',password});
 expect(res.status).toBe(201);expect(await res.text()).toBe('');expect(browser.cookies.has('access_token')).toBe(false);
 const result=await pool.query("SELECT * FROM users WHERE email='new@example.ec'");
 expect(result.rows).toHaveLength(1);expect(result.rows[0].role).toBe('CUSTOMER');expect(result.rows[0].cooperative_id).toBeNull();
 expect(result.rows[0].password_hash).not.toBe(password);expect(result.rows[0].password_hash).toContain('$argon2id$');
 expect((await browser.login('new@example.ec')).status).toBe(200);
});
test('registro rechaza CSRF ausente, escalamiento y duplicados concurrentes',async()=>{
 const browser=new Browser();const body={email:'new@example.ec',password};
 expect((await browser.request('/api/v1/auth/register','POST',body)).status).toBe(403);
 await browser.token();
 expect((await browser.request('/api/v1/auth/register','POST',{...body,role:'SYSTEM_ADMIN'})).status).toBe(400);
 expect((await browser.request('/api/v1/auth/register','POST',{...body,cooperative_id:randomUUID()})).status).toBe(400);
 const results=await Promise.all([browser.request('/api/v1/auth/register','POST',body),browser.request('/api/v1/auth/register','POST',{...body,email:' NEW@EXAMPLE.EC '})]);
 expect(results.map(r=>r.status).sort()).toEqual([201,409]);
 expect((await pool.query("SELECT * FROM users WHERE email='new@example.ec'")).rows).toHaveLength(1);
});

test('solicitud de recuperación exige CSRF y encola solo para una cuenta existente',async()=>{
 const browser=new Browser();
 const body={email:' CLIENT@EXAMPLE.EC '};
 expect((await browser.request('/api/v1/auth/password-reset','POST',body)).status).toBe(403);
 await browser.token();
 const existing=await browser.request('/api/v1/auth/password-reset','POST',body);
 const missing=await browser.request('/api/v1/auth/password-reset','POST',{email:'missing@example.ec'});
 expect(existing.status).toBe(202);expect(missing.status).toBe(202);
 expect(await existing.json()).toEqual(await missing.json());
 const actions=await pool.query('SELECT user_id,state,token_hash FROM auth_email_actions');
 expect(actions.rows).toEqual([{user_id:userId,state:'PENDING',token_hash:null}]);
 const attempts=await pool.query('SELECT email,accepted FROM auth_password_reset_attempts ORDER BY id');
 expect(attempts.rows).toEqual([
  {email:'client@example.ec',accepted:true},
  {email:'missing@example.ec',accepted:true},
 ]);
});

test('enfriamiento y límite por correo no generan nuevos enlaces, también para cuentas inexistentes',async()=>{
 const browser=new Browser();await browser.token();
 for(const email of ['client@example.ec','missing@example.ec']) {
  for(let i=0;i<4;i++) {
   expect((await browser.request('/api/v1/auth/password-reset','POST',{email})).status).toBe(202);
   await pool.query("UPDATE auth_password_reset_attempts SET requested_at=CURRENT_TIMESTAMP-INTERVAL '61 seconds' WHERE email=$1 AND accepted",[email]);
  }
 }
 const accepted=await pool.query('SELECT email,count(*)::int AS count FROM auth_password_reset_attempts WHERE accepted GROUP BY email ORDER BY email');
 expect(accepted.rows).toEqual([
  {email:'client@example.ec',count:3},
  {email:'missing@example.ec',count:3},
 ]);
 const actions=await pool.query('SELECT state,count(*)::int AS count FROM auth_email_actions GROUP BY state ORDER BY state');
 expect(actions.rows).toEqual([{state:'PENDING',count:1},{state:'SUPERSEDED',count:2}]);
});

test('límite por IP responde 429 sin revelar existencia de cuentas',async()=>{
 const browser=new Browser();await browser.token();
 for(let i=0;i<10;i++) {
  const email=i===0?'client@example.ec':`missing${i}@example.ec`;
  expect((await browser.request('/api/v1/auth/password-reset','POST',{email})).status).toBe(202);
 }
 const response=await browser.request('/api/v1/auth/password-reset','POST',{email:'another@example.ec'});
 expect(response.status).toBe(429);
 expect((await response.json()).error.code).toBe('TOO_MANY_ATTEMPTS');
 expect((await pool.query('SELECT count(*)::int AS count FROM auth_password_reset_attempts')).rows[0].count).toBe(10);
});

test('solicitudes concurrentes para un correo dejan una sola acción activa',async()=>{
 const browser=new Browser();await browser.token();
 const body={email:'client@example.ec'};
 const responses=await Promise.all(Array.from({length:3},()=>browser.request('/api/v1/auth/password-reset','POST',body)));
 expect(responses.map(response=>response.status)).toEqual([202,202,202]);
 expect((await pool.query("SELECT count(*)::int AS count FROM auth_email_actions WHERE state='PENDING'")).rows[0].count).toBe(1);
 expect((await pool.query('SELECT count(*)::int AS count FROM auth_password_reset_attempts WHERE accepted')).rows[0].count).toBe(1);
});

async function issueResetToken({forUser=userId,expires="CURRENT_TIMESTAMP+INTERVAL '20 minutes'"}={}) {
 const token=randomBytes(32).toString('base64url');
 const tokenHash=createHash('sha256').update(token).digest('hex');
 await pool.query(
  `INSERT INTO auth_email_actions(user_id,purpose,state,token_hash,token_expires_at)
   VALUES($1,'PASSWORD_RESET','ACCEPTED',$2,${expires})`,
  [forUser,tokenHash],
 );
 return token;
}

test('confirmar recuperación cambia contraseña, consume token y revoca todas las sesiones',async()=>{
 const first=new Browser(),second=new Browser();
 await first.token();await second.token();
 expect((await first.login()).status).toBe(200);
 expect((await second.login()).status).toBe(200);
 await first.token();
 const token=await issueResetToken();
 const newPassword='nueva contraseña muy segura';
 const response=await first.request('/api/v1/auth/password-reset/confirm','POST',{token,password:newPassword});
 expect(response.status).toBe(204);expect(await response.text()).toBe('');
 expect((await first.request('/api/v1/auth/me')).status).toBe(401);
 expect((await second.request('/api/v1/auth/me')).status).toBe(401);
 const actions=await pool.query('SELECT state,used_at,token_hash FROM auth_email_actions');
 expect(actions.rows[0].state).toBe('USED');expect(actions.rows[0].used_at).toBeTruthy();
 expect(actions.rows[0].token_hash).toBeNull();
 const sessions=await pool.query('SELECT revoke_reason FROM auth_sessions');
 expect(sessions.rows).toEqual([{revoke_reason:'password_reset'},{revoke_reason:'password_reset'}]);
 const user=await pool.query('SELECT password_hash FROM users WHERE id=$1',[userId]);
 expect(user.rows[0].password_hash).toContain('$argon2id$');
 const fresh=new Browser();await fresh.token();
 expect((await fresh.login('client@example.ec',newPassword)).status).toBe(200);
 const oldBrowser=new Browser();await oldBrowser.token();
 expect((await oldBrowser.login('client@example.ec',password)).status).toBe(401);
});

test('token vencido, usado o mal formado devuelve el mismo error genérico',async()=>{
 const browser=new Browser();await browser.token();
 const expired=await issueResetToken({expires:"CURRENT_TIMESTAMP-INTERVAL '1 minute'"});
 const newPassword='nueva contraseña muy segura';
 const route='/api/v1/auth/password-reset/confirm';
 const invalid=await browser.request(route,'POST',{token:'x'.repeat(43),password:newPassword});
 const old=await browser.request(route,'POST',{token:expired,password:newPassword});
 const malformed=await browser.request(route,'POST',{token:'no-es-token',password:newPassword});
 expect([invalid.status,old.status,malformed.status]).toEqual([400,400,400]);
 expect(await invalid.json()).toEqual(await old.json());
 expect(await malformed.json()).toEqual({error:{code:'INVALID_RESET_TOKEN',message:'El enlace de recuperación no es válido o ha vencido.'}});
 await pool.query("UPDATE auth_email_actions SET state='SUPERSEDED' WHERE token_expires_at<CURRENT_TIMESTAMP");
 const good=await issueResetToken();
 expect((await browser.request(route,'POST',{token:good,password:newPassword})).status).toBe(204);
 const used=await browser.request(route,'POST',{token:good,password:newPassword});
 expect(used.status).toBe(400);
 expect(await used.json()).toEqual({error:{code:'INVALID_RESET_TOKEN',message:'El enlace de recuperación no es válido o ha vencido.'}});
});

test('confirmación exige CSRF, contraseña válida y solo permite un consumo concurrente',async()=>{
 const browser=new Browser();const token=await issueResetToken();
 const route='/api/v1/auth/password-reset/confirm';
 const body={token,password:'nueva contraseña muy segura'};
 expect((await browser.request(route,'POST',body)).status).toBe(403);
 await browser.token();
 expect((await browser.request(route,'POST',{token,password:'corta'})).status).toBe(400);
 const responses=await Promise.all([browser.request(route,'POST',body),browser.request(route,'POST',body)]);
 expect(responses.map(res=>res.status).sort()).toEqual([204,400]);
});
// VALID-01 (CRF-000011): el registro indica el campo inválido; el login sigue siendo genérico.
test.each([
 [{email:'sin-arroba',password},'email','Introduce un correo electrónico válido.'],
 [{email:'nuevo@example.ec',password:'corta'},'password','La contraseña debe tener entre 15 y 128 caracteres.'],
])('registro rechaza %j indicando %s sin crear la cuenta',async(body,field,message)=>{
 const browser=new Browser();await browser.token();
 const res=await browser.request('/api/v1/auth/register','POST',body);
 expect(res.status).toBe(400);
 expect((await res.json()).error).toEqual({code:'VALIDATION_ERROR',message,field});
 expect((await pool.query("SELECT id FROM users WHERE email IN ('sin-arroba','nuevo@example.ec')")).rows).toHaveLength(0);
});
test('un campo extra en el registro no se atribuye a un campo',async()=>{
 const browser=new Browser();await browser.token();
 const res=await browser.request('/api/v1/auth/register','POST',{email:'nuevo@example.ec',password,role:'SYSTEM_ADMIN'});
 expect((await res.json()).error).toEqual({code:'VALIDATION_ERROR',message:'Datos de acceso inválidos.'});
});
test('el login no indica qué campo falló',async()=>{
 const browser=new Browser();await browser.token();
 const res=await browser.request('/api/v1/auth/login','POST',{email:'client@example.ec',password:'corta'});
 expect((await res.json()).error).toEqual({code:'VALIDATION_ERROR',message:'Datos de acceso inválidos.'});
});
