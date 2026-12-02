// CRF-000068 (A-06): QA de navegador con Docker real. Se copia a frontend/tests/ de la
// versión a probar. QA_MODE=defecto espera el 503 del buscador; QA_MODE=hotfix compra
// un boleto desde el buscador hasta el QR. No lee .env ni imprime credenciales.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { execFileSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const os = require('node:os');
const fsSync = require('node:fs');

// Pila completa de docker-compose.yml (la del README), con credenciales efímeras generadas aquí.
function createStack(project) {
  const root = path.resolve(__dirname, '../..');
  const dir = fsSync.mkdtempSync(path.join(os.tmpdir(), 'crf68-compose-'));
  const empty = path.join(dir, 'empty');
  fsSync.writeFileSync(empty, '', { mode: 0o600 });
  // Solo cambia los puertos publicados: 8080 puede estar ocupado en el equipo de QA.
  const ports = path.join(dir, 'ports.yml');
  fsSync.writeFileSync(
    ports,
    [
      'services:',
      '  frontend:',
      '    ports: !override',
      '      - "127.0.0.1:18080:8080"',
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
    execFileSync('docker', ['compose', '--env-file', empty, '-p', project, '-f', 'docker-compose.yml', '-f', ports, ...args], {
      cwd: root,
      env,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
  return {
    compose,
    exists: () =>
      execFileSync('docker', ['ps', '-aq', '--filter', `label=com.docker.compose.project=${project}`], { encoding: 'utf8' }).trim() !== '',
    start: () => {
      compose(['build']);
      compose(['up', '-d', '--wait', 'db']);
      compose(['run', '--rm', '--no-deps', 'backend', 'npm', 'run', 'migrate']);
      compose(['up', '-d', 'backend', 'frontend']);
    },
    dispose: () => fsSync.rmSync(dir, { recursive: true, force: true }),
  };
}
const { openBrowser } = require('./helpers/browser.cjs');

const MODE = process.env.QA_MODE === 'defecto' ? 'defecto' : 'hotfix';
const OUTPUT = process.env.QA_OUTPUT_DIR;
const DATE = '2030-01-01';
let stage = 'arranque';
const report = { modo: MODE, fecha: new Date().toISOString(), pasos: [] };

function seedScript(admin, customer, clerk) {
  return `(async()=>{const {Pool}=require('pg');const {randomUUID}=require('node:crypto');const {createHasher}=require('./src/modules/auth/infrastructure/password-hasher');const PgBusRepository=require('./src/modules/fleet/infrastructure/pg-bus.repository');const PgFrequencyRepository=require('./src/modules/frequencies/infrastructure/pg-frequency.repository');const {createBaseSeatLayouts}=require('./src/modules/fleet/infrastructure/seat-layout-bases');const {createBusSeatConfiguration}=require('./src/modules/fleet/domain/bus-seat-configuration');const pool=new Pool({connectionString:process.env.DATABASE_URL});try{
    const hasher=await createHasher();
    const coop=(await pool.query("INSERT INTO cooperatives(name,ruc) VALUES('Cooperativa QA Buscador','9744444444444') RETURNING id")).rows[0].id;
    const group=(await pool.query("INSERT INTO bus_groups(cooperative_id,name,category) VALUES($1,'Rutas QA','LONG_ROUTE') RETURNING id",[coop])).rows[0].id;
    await pool.query("INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,'COOPERATIVE_ADMIN',$3)",[${JSON.stringify(admin.email)},await hasher.hash(${JSON.stringify(admin.password)}),coop]);
    await pool.query("INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,'CLERK',$3)",[${JSON.stringify(clerk.email)},await hasher.hash(${JSON.stringify(clerk.password)}),coop]);
    await pool.query("INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,'CUSTOMER',NULL)",[${JSON.stringify(customer.email)},await hasher.hash(${JSON.stringify(customer.password)})]);
    const [single]=createBaseSeatLayouts();
    const data={plate:'TBQ-0680',vin:'VIN0680',unitNumber:'68',bodyworkBrand:'Marca QA',color:'Azul',busGroupId:group,seatLayoutId:single.id,seatLayoutVersion:single.version};
    const bus=(await new PgBusRepository(pool).create({id:randomUUID(),cooperativeId:coop,data,configuration:createBusSeatConfiguration(data,single),photos:[{fileKey:randomUUID(),contentType:'image/jpeg',size:100}]})).id;
    const frequency=await new PgFrequencyRepository(pool).create(coop,{origin:'Ambato',destination:'Quito',departure_time:'07:00',status:'ACTIVE',stops:[],segment_prices:[4.5],ant_resolution_number:'ANT-QA-BUSCADOR'});
    const back=await new PgFrequencyRepository(pool).create(coop,{origin:'Quito',destination:'Ambato',departure_time:'13:00',status:'ACTIVE',stops:[],segment_prices:[4.5],ant_resolution_number:'ANT-QA-BUSCADOR'});
    process.stdout.write(JSON.stringify({group,bus,frequency:frequency.id,back:back.id}));
  }finally{await pool.end();}})().catch(()=>{process.stderr.write('Falló la preparación QA.');process.exitCode=1;});`;
}

function bookingStateScript(bookingId) {
  return `(async()=>{const {Pool}=require('pg');const pool=new Pool({connectionString:process.env.DATABASE_URL});try{
    const b=(await pool.query('SELECT status FROM bookings WHERE id=$1',[${JSON.stringify(bookingId)}])).rows[0];
    const s=(await pool.query('SELECT status FROM booking_seat_allocations WHERE booking_id=$1',[${JSON.stringify(bookingId)}])).rows.map(r=>r.status);
    process.stdout.write(JSON.stringify({booking:b?.status,seats:s}));
  }finally{await pool.end();}})().catch(()=>{process.stderr.write('Falló la lectura QA.');process.exitCode=1;});`;
}

function programmingBody(ids) {
  const services = [
    [ids.frequency, '07:00', '10:00'],
    [ids.back, '13:00', '16:00'],
  ].map(([frequencyId, from, to]) => {
    const departureAt = `${DATE}T${from}:00-05:00`;
    const arrivalAt = `${DATE}T${to}:00-05:00`;
    return {
      id: randomUUID(),
      kind: 'SERVICE',
      frequencyId,
      requiredServiceId: randomUUID(),
      departureAt,
      arrivalAt,
      preparationMinutes: 15,
      points: [
        { position: 0, departureAt },
        { position: 1, arrivalAt },
      ],
    };
  });
  return {
    expectedRevision: 0,
    programming: {
      cycleStartDate: DATE,
      cycleLengthDays: 1,
      requiredServices: services.map((s) => ({
        id: s.requiredServiceId,
        frequencyId: s.frequencyId,
        departureAt: s.departureAt,
      })),
      agendas: [
        {
          busId: ids.bus,
          initialAvailability: { availableAt: `${DATE}T00:00:00-05:00`, locationKey: 'Ambato' },
          activities: services,
          blocks: [],
        },
      ],
    },
  };
}

async function main() {
  assert.ok(OUTPUT, 'Falta QA_OUTPUT_DIR');
  await fs.mkdir(OUTPUT, { recursive: true });
  const runtime = createStack(`crf68-qa-${process.pid}`);
  const admin = { email: `${randomUUID()}@qa.invalid`, password: `${randomUUID()}-QA` };
  const customer = { email: `${randomUUID()}@qa.invalid`, password: `${randomUUID()}-QA` };
  const clerk = { email: `${randomUUID()}@qa.invalid`, password: `${randomUUID()}-QA` };
  let browser;
  let owned = false;
  try {
    assert.equal(runtime.exists(), false);
    owned = true;
    runtime.start();
    stage = 'preparación de datos';
    const exec = (script) =>
      JSON.parse(runtime.compose(['exec', '-T', 'backend', 'node', '-e', script]));
    const ids = exec(seedScript(admin, customer, clerk));
    const origin = 'http://127.0.0.1:18080';
    for (let i = 0; i < 120; i++) {
      try {
        if ((await fetch(origin + '/api/v1/health')).ok) break;
      } catch {}
      await delay(500);
    }
    browser = await openBrowser(origin);
    const wait = async (expression, label) => {
      for (let i = 0; i < 300; i++) {
        if (await browser.evaluate(`(()=>{try{return !!(${expression});}catch{return false;}})()`)) return;
        await delay(50);
      }
      throw new Error('No se alcanzó: ' + label);
    };
    const navigate = async (url, ready) => {
      await browser.send('Page.navigate', { url: origin + url });
      await wait(`document.readyState==='complete' && ${ready}`, url);
    };
    const api = (endpoint, options = {}) =>
      browser.evaluate(
        `(async()=>{const {createApiClient}=await import('/src/api/api-client.js');try{return {ok:true,data:await createApiClient().request(${JSON.stringify(endpoint)},${JSON.stringify(options)})};}catch(error){return {ok:false,status:error.status,code:error.code};}})()`,
      );
    const login = async (account) =>
      assert.equal(
        (await api('/api/v1/auth/login', { method: 'POST', data: account })).ok,
        true,
        'login',
      );
    const logout = () => api('/api/v1/auth/logout', { method: 'POST' });
    const shoot = async (name, selector) => {
      for (const width of [1280, 375]) {
        await browser.send('Emulation.setDeviceMetricsOverride', {
          width,
          height: 900,
          deviceScaleFactor: 1,
          mobile: width < 768,
        });
        if (selector)
          await browser.evaluate(
            `document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({behavior:'instant',block:'start'})`,
          );
        await delay(200);
        const shot = await browser.send('Page.captureScreenshot', { format: 'png' });
        await fs.writeFile(path.join(OUTPUT, `${name}-${width}.png`), Buffer.from(shot.data, 'base64'));
      }
      await browser.send('Emulation.setDeviceMetricsOverride', {
        width: 1280,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false,
      });
    };
    const step = (text) => {
      report.pasos.push(text);
      process.stdout.write('· ' + text + '\n');
    };

    stage = 'publicación de la hoja (cooperativa)';
    await navigate('/pages/buscar-viajes.html', '!!document.querySelector("#search-form")');
    await login(admin);
    const created = await api('/api/v1/route-sheets', {
      method: 'POST',
      data: { busGroupId: ids.group, routeDate: DATE },
    });
    assert.equal(created.ok, true);
    const sheet = '/api/v1/route-sheets/' + created.data.routeSheet.id;
    const programmed = await api(sheet + '/programming', { method: 'PUT', data: programmingBody(ids) });
    assert.equal(programmed.ok, true, 'programación: ' + programmed.code);
    assert.equal(
      (
        await api(sheet + '/tariff', {
          method: 'PUT',
          data: {
            expectedRevision: 0,
            policy: { vipSurchargeBps: 2500, minorDiscountBps: 5000, seniorDiscountBps: 5000, disabilityDiscountBps: 5000 },
            frequencies: [ids.frequency, ids.back].map((frequencyId) => ({ frequencyId, prices: [{ fromPosition: 0, toPosition: 1, amountCents: 450 }] })),
          },
        })
      ).ok,
      true,
    );
    const published = await api(sheet + '/publish', { method: 'POST', data: {} });
    assert.equal(published.ok, true, 'publicación: ' + published.code);
    const tripId = published.data.routeSheet.commercial.tripIds[0];
    await logout();
    step('Hoja de ruta Ambato → Quito publicada para el ' + DATE);

    stage = 'búsqueda pública';
    await navigate('/pages/buscar-viajes.html', '!!document.querySelector("#search-form")');
    await browser.evaluate(
      `document.querySelector('#origin').value='Ambato';document.querySelector('#destination').value='Quito';document.querySelector('#date').value='${DATE}';document.querySelector('#search-form').requestSubmit()`,
    );
    await wait(`['ready','error','empty'].includes(document.querySelector('#search-status').dataset.mode)`, 'resultado de búsqueda');
    const search = await browser.evaluate(
      `(async()=>{const entry=performance.getEntriesByType('resource').map(e=>e.name).filter(n=>n.includes('/api/v1/trips')).pop();const r=await fetch(entry);let body={};try{body=await r.json();}catch{}return {mode:document.querySelector('#search-status').dataset.mode,message:document.querySelector('#search-status').textContent.trim(),results:document.querySelectorAll('#search-results a').length,href:document.querySelector('#search-results a')?.getAttribute('href')??null,path:new URL(entry).pathname,status:r.status,code:body.error?.code??null};})()`,
    );
    report.busqueda = search;
    await shoot(MODE === 'defecto' ? 'busqueda-con-defecto' : 'busqueda-con-hotfix', '#search-form');
    await browser.evaluate(`document.querySelector('#show-upcoming')?.click()`);
    await wait(`['ready','error','empty'].includes(document.querySelector('#upcoming-status')?.dataset.mode)`, 'próximas salidas');
    report.proximasSalidas = await browser.evaluate(
      `(async()=>{const r=await fetch('/api/v1/trips/upcoming');return {mode:document.querySelector('#upcoming-status').dataset.mode,message:document.querySelector('#upcoming-status').textContent.trim(),status:r.status};})()`,
    );
    await shoot(MODE === 'defecto' ? 'proximas-con-defecto' : 'proximas-con-hotfix', '#upcoming-section');

    if (MODE === 'defecto') {
      assert.equal(search.status, 503);
      assert.equal(search.mode, 'error');
      assert.equal(search.results, 0);
      assert.equal(report.proximasSalidas.status, 503);
      step(`Buscador con defecto: ${search.path} → HTTP ${search.status}, sin resultados; próximas salidas → HTTP ${report.proximasSalidas.status}`);
    } else {
      assert.equal(search.status, 200);
      assert.equal(search.mode, 'ready');
      assert.equal(search.results, 1);
      assert.equal(report.proximasSalidas.status, 200);
      step(`Buscador con hotfix: ${search.path} → HTTP 200 con ${search.results} viaje; próximas salidas → HTTP 200`);

      stage = 'reserva del cliente: sesión';
      await login(customer);
      stage = 'reserva del cliente: enlace';
      const href = search.href;
      assert.match(href, new RegExp(tripId));
      await navigate(href, `document.querySelectorAll('.booking-seat[data-status="AVAILABLE"]').length>0 && !document.getElementById('booking-login').open`);
      stage = 'reserva del cliente: asiento';
      const seatId = await browser.evaluate(
        `(()=>{const b=document.querySelector('.booking-seat[data-status="AVAILABLE"]');b.click();return b.dataset.seatId;})()`,
      );
      await wait(`!document.getElementById('passenger-form').hidden`, 'formulario de pasajero');
      await browser.evaluate(`(()=>{const v={fullName:'Pasajera de Prueba',identificationNumber:'0100000009',birthDate:'1990-01-01',deliveryEmail:'pasajera@qa.invalid'};
        for(const [f,x] of Object.entries(v)){const i=document.querySelector('[data-field="'+f+'"]');i.value=x;i.dispatchEvent(new Event('input',{bubbles:true}));}
        document.getElementById('review-button').click();})()`);
      stage = 'reserva del cliente: resumen';
      await wait(`!document.getElementById('summary-panel').hidden`, 'resumen');
      await browser.evaluate(`(()=>{const c=document.getElementById('accept-summary');c.click();})()`);
      await wait(`!document.getElementById('confirm-booking').disabled`, 'confirmación habilitada');
      await browser.evaluate(`document.getElementById('confirm-booking').click()`);
      stage = 'reserva del cliente: confirmación';
      await wait(`!document.getElementById('receipt-panel').hidden`, 'reserva creada');
      const bookingId = await browser.evaluate(`document.getElementById('booking-reference').textContent.trim()`);
      report.reserva = { asiento: seatId, estadoTrasReservar: exec(bookingStateScript(bookingId)) };
      step('Reserva creada desde el enlace del buscador, asiento ' + seatId);

      stage = 'comprobante';
      const proofPath = path.join(OUTPUT, 'busqueda-con-hotfix-375.png');
      const { root } = await browser.send('DOM.getDocument', {});
      const { nodeId } = await browser.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#proof-file' });
      await browser.send('DOM.setFileInputFiles', { nodeId, files: [proofPath] });
      await browser.evaluate(`document.getElementById('proof-form').requestSubmit()`);
      await wait(`document.getElementById('proof-status').textContent.includes('Comprobante recibido')`, 'comprobante recibido').catch(async (error) => {
        const info = await browser.evaluate(`({status:document.getElementById('proof-status').textContent,files:document.getElementById('proof-file').files.length,type:document.getElementById('proof-file').files[0]?.type,size:document.getElementById('proof-file').files[0]?.size,notice:document.getElementById('booking-notice').textContent.trim()})`);
        throw new Error(error.message + ' · ' + JSON.stringify(info));
      });
      await shoot('reserva-y-comprobante', '#receipt-panel');
      step('Comprobante subido dentro del plazo');

      stage = 'aprobación de la cooperativa';
      await logout();
      await login(clerk);
      await navigate('/pages/comprobantes.html', `document.querySelectorAll('.payment-proof').length===1`).catch(async (error) => {
        const info = await browser.evaluate(`(async()=>{const me=await fetch('/api/v1/auth/me');const l=await fetch('/api/v1/payment-proofs');return {mode:document.querySelector('#status-panel')?.dataset.mode,status:document.querySelector('#status')?.textContent.trim(),count:document.querySelectorAll('.payment-proof').length,me:me.status,list:l.status,body:(await l.text()).slice(0,300)};})()`);
        throw new Error(error.message + ' · ' + JSON.stringify(info));
      });
      await browser.evaluate(`(()=>{const c=document.querySelector('[data-role=reviewed]');c.click();document.querySelector('[data-action=approve]').click();})()`);
      await wait(`document.querySelector('.payment-decision-status')?.textContent.trim().length>0 || document.querySelectorAll('.payment-proof').length===0`, 'decisión');
      await shoot('comprobante-aprobado', '#proofs');
      report.reserva.estadoTrasAprobar = exec(bookingStateScript(bookingId));
      assert.equal(report.reserva.estadoTrasAprobar.seats[0], 'SOLD');
      step('Comprobante aprobado por el oficinista de la cooperativa; asiento vendido');

      stage = 'boleto';
      await logout();
      await login(customer);
      await navigate(`/pages/boletos.html?reserva=${bookingId}`, `!!document.querySelector('#tickets-sheet img.ticket-qr')`);
      report.boleto = await browser.evaluate(
        `({qr:document.querySelectorAll('#tickets-sheet img.ticket-qr').length,referencia:document.querySelector('.ticket-reference')?.textContent.trim()})`,
      );
      await shoot('boleto-qr', '#tickets-sheet');
      assert.ok(report.boleto.qr >= 1);
      step('Boleto con QR visible en «Mis boletos»');
    }
    await fs.writeFile(path.join(OUTPUT, `informe-${MODE}.json`), JSON.stringify(report, null, 2) + '\n');
    process.stdout.write(`ok (${MODE})\n`);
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
  process.stderr.write(`${error.name} (etapa: ${stage}): ${error.message}\nFalló QA CRF-000068; datos sensibles omitidos.\n`);
  process.exitCode = 1;
});
