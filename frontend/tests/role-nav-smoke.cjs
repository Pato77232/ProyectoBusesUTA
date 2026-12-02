// CRF-000025 (C-25): navegación por rol en un navegador real.
// Pila completa de docker-compose.yml con credenciales efímeras y datos ficticios.
// Criterios: 1) cada rol ve solo sus opciones; 2) sus tareas frecuentes están a un clic
// desde su panel; 3) Administración General agrupa sus opciones por tema.
// No lee .env, no imprime credenciales y nunca usa la base de demostración.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { randomBytes, randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { openBrowser } = require('./helpers/browser.cjs');

const PORT = process.env.ROLE_NAV_PORT || '18080';
const OUTPUT = process.env.QA_OUTPUT_DIR || path.join(os.tmpdir(), 'crf-000025-qa');
let stage = 'arranque';
const report = { fecha: new Date().toISOString(), roles: {}, desbordes: [] };

// Pila del README (build, db, migraciones, backend y frontend). Solo cambia los puertos publicados.
function createStack(project) {
  const root = path.resolve(__dirname, '../..');
  const dir = fsSync.mkdtempSync(path.join(os.tmpdir(), 'crf25-compose-'));
  const empty = path.join(dir, 'empty');
  fsSync.writeFileSync(empty, '', { mode: 0o600 });
  const ports = path.join(dir, 'ports.yml');
  fsSync.writeFileSync(
    ports,
    [
      'services:',
      '  frontend:',
      '    ports: !override',
      `      - "127.0.0.1:${PORT}:8080"`,
      '  backend:',
      '    ports: !reset []',
      '',
    ].join('\n'),
  );
  const password = randomBytes(24).toString('hex');
  const env = {
    ...process.env,
    POSTGRES_PASSWORD: password,
    DATABASE_URL: `postgres://pasajes:${password}@db:5432/pasajes`,
    JWT_SECRET: randomBytes(48).toString('hex'),
  };
  const compose = (args) =>
    execFileSync(
      'docker',
      [
        'compose',
        '--env-file',
        empty,
        '-p',
        project,
        '-f',
        'docker-compose.yml',
        '-f',
        ports,
        ...args,
      ],
      { cwd: root, env, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] },
    );
  return {
    compose,
    exists: () =>
      execFileSync(
        'docker',
        ['ps', '-aq', '--filter', `label=com.docker.compose.project=${project}`],
        { encoding: 'utf8' },
      ).trim() !== '',
    start: () => {
      compose(['build']);
      compose(['up', '-d', '--wait', 'db']);
      compose(['run', '--rm', '--no-deps', 'backend', 'npm', 'run', 'migrate']);
      compose(['up', '-d', 'backend', 'frontend']);
    },
    dispose: () => fsSync.rmSync(dir, { recursive: true, force: true }),
  };
}

function seedScript(accounts) {
  return `(async()=>{const {Pool}=require('pg');const {createHasher}=require('./src/modules/auth/infrastructure/password-hasher');const pool=new Pool({connectionString:process.env.DATABASE_URL});try{
    const a=${JSON.stringify(accounts)};const hasher=await createHasher();
    const coop=(await pool.query("INSERT INTO cooperatives(name,ruc) VALUES('Cooperativa Navegación QA','9755555555551') RETURNING id")).rows[0].id;
    const user=async(x,role,c)=>pool.query("INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,$3,$4)",[x.email,await hasher.hash(x.password),role,c]);
    await user(a.SYSTEM_ADMIN,'SYSTEM_ADMIN',null);await user(a.COOPERATIVE_ADMIN,'COOPERATIVE_ADMIN',coop);
    await user(a.CLERK,'CLERK',coop);await user(a.CUSTOMER,'CUSTOMER',null);
    process.stdout.write(JSON.stringify({ok:true}));
  }finally{await pool.end();}})().catch((e)=>{process.stderr.write('Falló la preparación QA: '+(e.code||'')+' '+e.message);process.exitCode=1;});`;
}

// Páginas que se visitan por rol. «programar-hoja» exige una hoja concreta (?id=);
// su pertenencia a «Hojas de ruta» la cubre la prueba unitaria.
const SKIP = new Set(['/pages/programar-hoja.html']);
// Página pública: no lleva menú de rol; su enlace de sesión devuelve al panel.
const PUBLIC = '/pages/buscar-viajes.html';

async function main() {
  await fs.mkdir(OUTPUT, { recursive: true });
  const runtime = createStack(`crf25-qa-${process.pid}`);
  const account = () => ({ email: `${randomUUID()}@qa.invalid`, password: `${randomUUID()}-QA` });
  const accounts = {
    SYSTEM_ADMIN: account(),
    COOPERATIVE_ADMIN: account(),
    CLERK: account(),
    CUSTOMER: account(),
  };
  let browser;
  let owned = false;
  try {
    assert.equal(runtime.exists(), false);
    owned = true;
    runtime.start();
    stage = 'preparación de datos';
    try {
      runtime.compose(['exec', '-T', 'backend', 'node', '-e', seedScript(accounts)]);
    } catch (error) {
      const lines = String(error.stderr || 'falló un script QA')
        .trim()
        .split(/\r?\n/);
      throw new Error(lines[lines.length - 1]);
    }
    const origin = `http://127.0.0.1:${PORT}`;
    for (let i = 0; i < 120; i++) {
      try {
        if ((await fetch(origin + '/api/v1/health')).ok) break;
      } catch {
        // El proxy todavía no responde.
      }
      await delay(500);
    }
    browser = await openBrowser(origin);
    const wait = async (expression, label) => {
      for (let i = 0; i < 300; i++) {
        if (await browser.evaluate(`(()=>{try{return !!(${expression});}catch{return false;}})()`))
          return;
        await delay(50);
      }
      throw new Error('No se alcanzó: ' + label);
    };
    const navigate = async (url, ready = 'true') => {
      await browser.send('Page.navigate', { url: origin + url });
      await wait(`document.readyState==='complete' && ${ready}`, url);
    };
    const api = (endpoint, options = {}) =>
      browser.evaluate(
        `(async()=>{const {createApiClient}=await import('/src/api/api-client.js');try{return {ok:true,data:await createApiClient().request(${JSON.stringify(endpoint)},${JSON.stringify(options)})};}catch(error){return {ok:false,status:error.status,code:error.code};}})()`,
      );
    const shoot = async (name) => {
      for (const width of [1280, 375]) {
        await browser.send('Emulation.setDeviceMetricsOverride', {
          width,
          height: 900,
          deviceScaleFactor: 1,
          mobile: width < 768,
        });
        await browser.evaluate('scrollTo(0,0)');
        await delay(200);
        const fits = await browser.evaluate('document.documentElement.scrollWidth<=innerWidth+1');
        if (!fits) report.desbordes.push(`${name}-${width}`);
        const shot = await browser.send('Page.captureScreenshot', { format: 'png' });
        await fs.writeFile(
          path.join(OUTPUT, `${name}-${width}.png`),
          Buffer.from(shot.data, 'base64'),
        );
      }
      await browser.send('Emulation.setDeviceMetricsOverride', {
        width: 1280,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false,
      });
    };
    const menus = await (async () => {
      await navigate('/pages/login.html');
      return browser.evaluate(
        `(async()=>{const {ROLE_MENUS}=await import('/src/shell/role-nav.js');return JSON.parse(JSON.stringify(ROLE_MENUS));})()`,
      );
    })();
    const navLinks = () =>
      browser.evaluate(
        `[...document.querySelectorAll('[data-role-nav] a')].map((a)=>({href:a.getAttribute('href'),label:a.textContent,current:a.getAttribute('aria-current')==='page'}))`,
      );
    const navVisible = `document.querySelector('[data-role-nav]') && !document.querySelector('[data-role-nav]').hidden`;

    for (const [index, role] of Object.keys(accounts).entries()) {
      stage = `rol ${role}`;
      const menu = menus[role];
      const own = new Set(
        menu.sections.flatMap((s) => [...s.items.map((i) => i.href), ...(s.alsoOn || [])]),
      );
      own.add(menu.panel.href);
      await navigate('/pages/login.html');
      assert.equal(
        (await api('/api/v1/auth/login', { method: 'POST', data: accounts[role] })).ok,
        true,
      );
      const result = { panel: menu.panel.href, paginas: {} };

      // Criterio 2: todas las opciones del rol están a un clic desde su panel.
      await navigate(menu.panel.href, `document.querySelectorAll('a[href]').length>0`);
      await delay(400);
      const panelHrefs = await browser.evaluate(
        `[...document.querySelectorAll('a[href]')].map((a)=>a.getAttribute('href'))`,
      );
      const reachable = [...own]
        .filter((href) => !SKIP.has(href) && href !== menu.panel.href)
        .map((href) => [
          href,
          panelHrefs.some((h) => h === href || h.endsWith(href.replace('/pages/', ''))),
        ]);
      result.aUnClic = Object.fromEntries(reachable);
      for (const [href, ok] of reachable)
        assert.ok(ok, `${role}: ${href} no está a un clic del panel`);
      await shoot(`${String(index * 2 + 1).padStart(2, '0')}-${role.toLowerCase()}-panel`);

      // Criterio 3: Administración General agrupa por tema.
      if (role === 'SYSTEM_ADMIN') {
        result.temas = await browser.evaluate(
          `[...document.querySelectorAll('nav[aria-label="Opciones por tema"] section')].map((s)=>({tema:s.querySelector('h2').textContent.trim(),enlaces:[...s.querySelectorAll('a')].map((a)=>a.textContent.trim())}))`,
        );
        assert.deepEqual(
          result.temas.map((t) => t.tema),
          ['Cooperativas', 'Usuarios', 'Catálogos'],
        );
      }

      // Criterio 1: en cada página interna el menú solo muestra opciones del rol.
      const pages = [...own].filter((href) => !SKIP.has(href) && href !== menu.panel.href);
      if (role === 'CLERK') pages.push(menu.panel.href);
      let first = true;
      for (const href of pages) {
        if (href === PUBLIC) {
          const back = `a[data-session-link][href="${menu.panel.href}"]`;
          await navigate(href, `!!document.querySelector('${back}')`);
          result.paginas[href] = [
            'Enlace de sesión: ' +
              (await browser.evaluate(`document.querySelector('${back}').textContent`)),
          ];
          continue;
        }
        await navigate(href, navVisible);
        const links = await navLinks();
        assert.ok(links.length > 0, `${role}: menú vacío en ${href}`);
        for (const link of links)
          assert.ok(own.has(link.href), `${role}: ${link.href} es ajeno en ${href}`);
        assert.ok(
          links.some((l) => l.href === menu.panel.href),
          `${role}: falta el panel en ${href}`,
        );
        assert.deepEqual(
          links.filter((l) => l.current).map((l) => l.href),
          links.some((l) => l.href === href) ? [href] : [],
        );
        result.paginas[href] = links.map((l) => l.label + (l.current ? ' (actual)' : ''));
        if (first) {
          await shoot(`${String(index * 2 + 2).padStart(2, '0')}-${role.toLowerCase()}-interna`);
          first = false;
        }
      }

      // Página de otro rol: solo se ofrece volver al propio panel.
      const foreign = role === 'CUSTOMER' ? '/pages/buses.html' : '/pages/boletos.html';
      await navigate(foreign, navVisible);
      const foreignLinks = await navLinks();
      assert.deepEqual(
        foreignLinks.map((l) => l.href),
        [menu.panel.href],
      );
      result.paginaAjena = { [foreign]: foreignLinks.map((l) => l.label) };
      report.roles[role] = result;
      await api('/api/v1/auth/logout', { method: 'POST' });
      process.stdout.write(
        `· ${role}: ${pages.length} páginas con menú propio y panel a un clic\n`,
      );
    }

    stage = 'sin sesión';
    await navigate(
      '/pages/boletos.html',
      `document.querySelector('#tickets-login') && !document.querySelector('#tickets-login').hidden`,
    );
    await delay(300);
    report.sinSesion = {
      menuOculto: await browser.evaluate(`document.querySelector('[data-role-nav]').hidden`),
      accesoLogin: await browser.evaluate(`!document.querySelector('#tickets-login').hidden`),
    };
    assert.deepEqual(report.sinSesion, { menuOculto: true, accesoLogin: true });

    report.resultado = 'aprobado';
    await fs.writeFile(path.join(OUTPUT, 'informe.json'), JSON.stringify(report, null, 2) + '\n');
    process.stdout.write(`ok: los tres criterios de CRF-000025 se cumplen. Capturas: ${OUTPUT}\n`);
  } finally {
    try {
      await browser?.close();
    } finally {
      try {
        if (owned) runtime.compose(['down', '--remove-orphans', '--volumes']);
      } finally {
        runtime.dispose();
      }
    }
  }
}

main().catch((error) => {
  process.stderr.write(
    `${error.name} (etapa: ${stage}): ${error.message}\nFalló QA CRF-000025; datos sensibles omitidos.\n`,
  );
  process.exitCode = 1;
});
