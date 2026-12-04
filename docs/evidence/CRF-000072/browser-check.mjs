// Ejecutar con Node 24 y Chrome headless con depuración local en 50968.
// Servir frontend en http://127.0.0.1:50964. Solo datos ficticios y API simulada.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const tabs = await (await fetch('http://127.0.0.1:50968/json/list')).json();
const ws = new WebSocket(tabs.find((tab) => tab.type === 'page').webSocketDebuggerUrl);
await new Promise((resolve) => { ws.onopen = resolve; });
let sequence = 0;
const pending = new Map();
ws.onmessage = (event) => { const message = JSON.parse(event.data); if (message.id) { pending.get(message.id)?.(message.result); pending.delete(message.id); } };
const call = (method, params = {}) => new Promise((resolve) => { pending.set(++sequence, resolve); ws.send(JSON.stringify({ id: sequence, method, params })); });
const evaluate = async (expression) => (await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;
await call('Page.enable');
await call('Page.addScriptToEvaluateOnNewDocument', { source: `
window.fetch = async (path) => {
 const page = location.pathname;
 const role = page.includes('chofer') ? 'DRIVER' : 'CLERK';
 const alternate = location.search.includes('toPosition=2');
 const profile = {name: alternate ? 'Cooperativa B' : 'Cooperativa A',primaryColor:alternate?'#ffee00':'#003388',secondaryColor:alternate?'#000033':'#ffee00'};
 const body = path.includes('/branding') ? {branding:profile} : path==='/api/v1/auth/me' ? {user:{role,email:'demo@example.invalid',id:'11111111-1111-4111-8111-111111111111',cooperative_id:'22222222-2222-4222-8222-222222222222'}} : path==='/api/v1/cooperatives/me' ? {profile} : {items:[],trips:[],truncated:false};
 return new Response(JSON.stringify(body),{status:200,headers:{'Content-Type':'application/json'}});
};` });
const results = [];
for (const width of [360, 1280]) {
 await call('Emulation.setDeviceMetricsOverride', { width, height:900, deviceScaleFactor:1,mobile:false });
 for (const page of ['boleteria','viajes-chofer','reservas']) {
  const query = page==='reservas'?'?tripId=11111111-1111-4111-8111-111111111111&fromPosition=0&toPosition=1':'';
  await call('Page.navigate',{url:`http://127.0.0.1:50964/pages/${page}.html${query}`});
  for (let attempts=0;attempts<100;attempts++) {
   if(await evaluate(`location.pathname.endsWith('${page}.html') && document.body?.classList.contains('coop-branded')`))break;
   await new Promise((resolve)=>setTimeout(resolve,30));
  }
  assert.equal(await evaluate(`getComputedStyle(document.body).getPropertyValue('--coop-primary')`),'#003388');
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true);
  const menu=await evaluate('!!document.querySelector("details.compact-menu")');
  if(menu && width===360) {
   assert.equal(await evaluate('document.querySelector("details.compact-menu").open'),false);
   await evaluate('document.querySelector("details.compact-menu summary").click();document.querySelector("details.compact-menu summary").focus()');
   assert.equal(await evaluate('document.querySelector("details.compact-menu").open'),true);
   await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
   assert.equal(await evaluate('document.querySelector("details.compact-menu").open'),false);
  }
  results.push({page,width,theme:true,noOverflow:true,menu});
 }
}
await call('Page.navigate',{url:'http://127.0.0.1:50964/pages/reservas.html?tripId=11111111-1111-4111-8111-111111111111&fromPosition=0&toPosition=2'});
for(let attempts=0;attempts<100;attempts++){
 if(await evaluate(`getComputedStyle(document.body).getPropertyValue('--coop-primary')==='#ffee00'`))break;
 await new Promise((resolve)=>setTimeout(resolve,30));
}
assert.equal(await evaluate(`getComputedStyle(document.body).getPropertyValue('--coop-primary')`),'#ffee00');
assert.equal(await evaluate(`getComputedStyle(document.body).getPropertyValue('--coop-on-primary')`),'#000000');
await evaluate('document.body.style.zoom="2"');
assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true);
results.push({secondCooperative:true,blackTextOnYellow:true,zoom200:true});
fs.writeFileSync(new URL('browser-results.json',import.meta.url),JSON.stringify(results,null,2));
ws.close();
console.log('Verificaciones de tema, cambio de cooperativa, menú, Escape y reflujo aprobadas.');
