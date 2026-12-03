// CRF-000024 (C-24): verificación de la venta de boletos para la demostración.
// Navegador real + pila completa de docker-compose.yml con credenciales efímeras y datos ficticios.
// Criterios: venta de principio a fin, la compra exige sesión, menor con adulto responsable
// y validación del comprobante. No lee .env, no imprime credenciales y nunca usa la base de demo.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { randomBytes, randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { openBrowser } = require('./helpers/browser.cjs');

const DATE = '2030-01-01';
const PORT = process.env.SALE_DEMO_PORT || '18080';
const OUTPUT = process.env.QA_OUTPUT_DIR || path.join(os.tmpdir(), 'crf-000024-qa');
let stage = 'arranque';
const report = { fecha: new Date().toISOString(), criterios: {}, pasos: [] };

// Pila del README (build, db, migraciones, backend y frontend). Solo cambia los puertos publicados.
function createStack(project) {
  const root = path.resolve(__dirname, '../..');
  const dir = fsSync.mkdtempSync(path.join(os.tmpdir(), 'crf24-compose-'));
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
  return `(async()=>{const {Pool}=require('pg');const {randomUUID}=require('node:crypto');const {createHasher}=require('./src/modules/auth/infrastructure/password-hasher');const PgBusRepository=require('./src/modules/fleet/infrastructure/pg-bus.repository');const PgFrequencyRepository=require('./src/modules/frequencies/infrastructure/pg-frequency.repository');const {createBaseSeatLayouts}=require('./src/modules/fleet/infrastructure/seat-layout-bases');const {createBusSeatConfiguration}=require('./src/modules/fleet/domain/bus-seat-configuration');const pool=new Pool({connectionString:process.env.DATABASE_URL});try{
    const a=${JSON.stringify(accounts)};const hasher=await createHasher();
    const coop=(await pool.query("INSERT INTO cooperatives(name,ruc) VALUES('Cooperativa Demostración QA','9755555555555') RETURNING id")).rows[0].id;
    const group=(await pool.query("INSERT INTO bus_groups(cooperative_id,name,category) VALUES($1,'Rutas QA','LONG_ROUTE') RETURNING id",[coop])).rows[0].id;
    const user=async(x,role,c)=>pool.query("INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,$3,$4)",[x.email,await hasher.hash(x.password),role,c]);
    await user(a.admin,'COOPERATIVE_ADMIN',coop);await user(a.clerk,'CLERK',coop);await user(a.customer,'CUSTOMER',null);
    const [single]=createBaseSeatLayouts();
    const data={plate:'TBD-0240',vin:'VIN0240',unitNumber:'24',bodyworkBrand:'Marca QA',color:'Azul',busGroupId:group,seatLayoutId:single.id,seatLayoutVersion:single.version};
    const bus=(await new PgBusRepository(pool).create({id:randomUUID(),cooperativeId:coop,data,configuration:createBusSeatConfiguration(data,single),photos:[{fileKey:randomUUID(),contentType:'image/jpeg',size:100}]})).id;
    const f=(o,d,t)=>new PgFrequencyRepository(pool).create(coop,{bus_group_id:group,origin:o,destination:d,departure_time:t,status:'ACTIVE',stops:[],segment_prices:[4.5],ant_resolution_number:'ANT-QA-DEMO'});
    const go=await f('Ambato','Quito','07:00'),back=await f('Quito','Ambato','13:00');
    process.stdout.write(JSON.stringify({group,bus,frequency:go.id,back:back.id}));
  }finally{await pool.end();}})().catch((e)=>{process.stderr.write('Falló la preparación QA: '+(e.code||'')+' '+e.message);process.exitCode=1;});`;
}

function bookingsScript() {
  return `(async()=>{const {Pool}=require('pg');const pool=new Pool({connectionString:process.env.DATABASE_URL});try{
    const rows=(await pool.query("SELECT b.id,b.status,b.total_price_cents total,array_agg(a.status ORDER BY a.status) seats FROM bookings b LEFT JOIN booking_seat_allocations a ON a.booking_id=b.id GROUP BY b.id ORDER BY b.created_at")).rows;
    process.stdout.write(JSON.stringify(rows));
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
          initialAvailability: {
            availableAt: `${DATE}T00:00:00-05:00`,
            locationKey: 'Ambato',
          },
          activities: services,
          blocks: [],
        },
      ],
    },
  };
}

async function main() {
  await fs.mkdir(OUTPUT, { recursive: true });
  const runtime = createStack(`crf24-qa-${process.pid}`);
  const account = () => ({
    email: `${randomUUID()}@qa.invalid`,
    password: `${randomUUID()}-QA`,
  });
  const accounts = { admin: account(), clerk: account(), customer: account() };
  let browser;
  let owned = false;
  try {
    assert.equal(runtime.exists(), false);
    owned = true;
    runtime.start();
    stage = 'preparación de datos';
    // El script lleva credenciales efímeras: si falla, solo se informa su salida de error.
    const exec = (script) => {
      try {
        return JSON.parse(runtime.compose(['exec', '-T', 'backend', 'node', '-e', script]));
      } catch (error) {
        const lines = String(error.stderr || 'falló un script QA')
          .trim()
          .split(/\r?\n/);
        throw new Error(lines[lines.length - 1]);
      }
    };
    const ids = exec(seedScript(accounts));
    const bookings = () => exec(bookingsScript());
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
    const navigate = async (url, ready) => {
      await browser.send('Page.navigate', { url: origin + url });
      await wait(`document.readyState==='complete' && ${ready}`, url);
    };
    const api = (endpoint, options = {}) =>
      browser.evaluate(
        `(async()=>{const {createApiClient}=await import('/src/api/api-client.js');try{return {ok:true,data:await createApiClient().request(${JSON.stringify(endpoint)},${JSON.stringify(options)})};}catch(error){return {ok:false,status:error.status,code:error.code};}})()`,
      );
    const login = async (who) =>
      assert.equal(
        (await api('/api/v1/auth/login', { method: 'POST', data: who })).ok,
        true,
        'inicio de sesión',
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
        assert.equal(
          await browser.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),
          true,
          `desborde horizontal en ${name} a ${width}px`,
        );
        const shot = await browser.send('Page.captureScreenshot', {
          format: 'png',
        });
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
    const step = (text) => {
      report.pasos.push(text);
      process.stdout.write('· ' + text + '\n');
    };

    stage = 'publicación de la hoja';
    await navigate('/pages/buscar-viajes.html', '!!document.querySelector("#search-form")');
    await login(accounts.admin);
    const created = await api('/api/v1/route-sheets', {
      method: 'POST',
      data: { busGroupId: ids.group, routeDate: DATE },
    });
    assert.equal(created.ok, true, 'hoja: ' + created.code);
    const sheet = '/api/v1/route-sheets/' + created.data.routeSheet.id;
    const programmed = await api(sheet + '/programming', {
      method: 'PUT',
      data: programmingBody(ids),
    });
    assert.equal(programmed.ok, true, 'programación: ' + programmed.code);
    const tariff = await api(sheet + '/tariff', {
      method: 'PUT',
      data: {
        expectedRevision: 0,
        policy: {
          vipSurchargeBps: 2500,
          minorDiscountBps: 5000,
          seniorDiscountBps: 5000,
          disabilityDiscountBps: 5000,
        },
        frequencies: [ids.frequency, ids.back].map((frequencyId) => ({
          frequencyId,
          prices: [{ fromPosition: 0, toPosition: 1, amountCents: 450 }],
        })),
      },
    });
    assert.equal(tariff.ok, true, 'tarifa: ' + tariff.code);
    const published = await api(sheet + '/publish', {
      method: 'POST',
      data: {},
    });
    assert.equal(published.ok, true, 'publicación: ' + published.code);
    await logout();
    step(
      `Hoja Ambato → Quito publicada para el ${DATE}: tarifa USD 4,50 y descuento de menor 50 %`,
    );

    stage = 'criterio 2: la compra exige sesión';
    await navigate('/pages/buscar-viajes.html', '!!document.querySelector("#search-form")');
    await browser.evaluate(
      `document.querySelector('#origin').value='Ambato';document.querySelector('#destination').value='Quito';document.querySelector('#date').value='${DATE}';document.querySelector('#search-form').requestSubmit()`,
    );
    await wait(`document.querySelector('#search-status').dataset.mode==='ready'`, 'resultados');
    const href = await browser.evaluate(
      `document.querySelector('#search-results a').getAttribute('href')`,
    );
    await shoot('01-busqueda', '#search-form');
    await navigate(href, `document.getElementById('booking-login')?.open===true`);
    const anonymous = await api('/api/v1/bookings', {
      method: 'POST',
      data: { tripId: 'x', fromPosition: 0, toPosition: 1, passengers: [] },
    });
    assert.equal(anonymous.ok, false);
    assert.equal(anonymous.status, 401);
    assert.equal(bookings().length, 0);
    await shoot('02-sin-sesion-pide-login', '#booking-login');
    report.criterios.compraExigeSesion = {
      dialogoInicioSesion: true,
      apiSinSesion: { status: anonymous.status, code: anonymous.code },
    };
    step(
      `Sin sesión: «Ver asientos» abre el inicio de sesión y POST /api/v1/bookings → ${anonymous.status} ${anonymous.code}`,
    );

    stage = 'criterio 3: menor de edad';
    await login(accounts.customer);
    await navigate(
      href,
      `document.querySelectorAll('.booking-seat[data-status="AVAILABLE"]').length>0 && !document.getElementById('booking-login').open`,
    );
    const pickSeat = () =>
      browser.evaluate(
        `(()=>{const b=document.querySelector('.booking-seat[data-status="AVAILABLE"][aria-pressed="false"]');b.click();return b.dataset.seatId;})()`,
      );
    const fill = (values) =>
      browser.evaluate(`(()=>{const v=${JSON.stringify(values)};
        for(const [f,x] of Object.entries(v)){const i=document.querySelector('[data-field="'+f+'"]');i.value=x;i.dispatchEvent(new Event('input',{bubbles:true}));}})()`);
    const review = async () => {
      await browser.evaluate(
        `document.getElementById('booking-notice').textContent='';document.getElementById('review-button').click()`,
      );
      await wait(
        `!document.getElementById('summary-panel').hidden || document.querySelector('[aria-invalid="true"]') || document.getElementById('booking-notice').textContent.trim()`,
        'respuesta del resumen',
      );
      await delay(300);
      return browser.evaluate(
        `({summary:!document.getElementById('summary-panel').hidden,invalid:[...document.querySelectorAll('[aria-invalid="true"]')].map(e=>e.dataset.field),notice:document.getElementById('booking-notice').textContent.trim()})`,
      );
    };
    await pickSeat();
    await wait(`!document.getElementById('passenger-form').hidden`, 'formulario de pasajero');
    await fill({
      fullName: 'Niña de Prueba',
      identificationNumber: '0100000009',
      birthDate: '2018-05-10',
      deliveryEmail: 'responsable@qa.invalid',
    });
    const withoutGuardian = await review();
    assert.equal(withoutGuardian.summary, false);
    assert.ok(
      withoutGuardian.invalid.includes('guardianFullName'),
      JSON.stringify(withoutGuardian),
    );
    await shoot('03-menor-sin-responsable', '#passenger-form');
    step('Menor sin responsable: no hay resumen y se marca el responsable adulto');

    await fill({
      guardianFullName: 'Hermano Menor de Prueba',
      guardianBirthDate: '2015-02-01',
    });
    const minorGuardian = await review();
    assert.equal(minorGuardian.summary, false);
    assert.ok(minorGuardian.invalid.includes('guardianBirthDate'), JSON.stringify(minorGuardian));
    await shoot('04-menor-con-responsable-menor', '#passenger-form');
    step('Menor con responsable menor de 18: rechazado por la fecha de nacimiento del responsable');

    await fill({
      guardianFullName: 'Madre Responsable de Prueba',
      guardianBirthDate: '1985-03-15',
    });
    const adultGuardian = await review();
    assert.equal(adultGuardian.summary, true, JSON.stringify(adultGuardian));
    const summaryText = await browser.evaluate(
      `document.getElementById('summary-content').textContent.replace(/\\s+/g,' ').trim()`,
    );
    assert.match(summaryText, /Madre Responsable de Prueba/);
    await shoot('05-menor-con-responsable-adulto-resumen', '#summary-panel');
    assert.equal(bookings().length, 0, 'el resumen no crea reservas');
    const confirm = async () => {
      await browser.evaluate(`document.getElementById('accept-summary').click()`);
      await wait(`!document.getElementById('confirm-booking').disabled`, 'confirmación habilitada');
      await browser.evaluate(`document.getElementById('confirm-booking').click()`);
      await wait(`!document.getElementById('receipt-panel').hidden`, 'reserva creada');
      return browser.evaluate(`document.getElementById('booking-reference').textContent.trim()`);
    };
    const proofFile = path.join(OUTPUT, '01-busqueda-375.png');
    const uploadProof = async () => {
      const { root } = await browser.send('DOM.getDocument', {});
      const { nodeId } = await browser.send('DOM.querySelector', {
        nodeId: root.nodeId,
        selector: '#proof-file',
      });
      await browser.send('DOM.setFileInputFiles', {
        nodeId,
        files: [proofFile],
      });
      await browser.evaluate(`document.getElementById('proof-form').requestSubmit()`);
      await wait(
        `document.getElementById('proof-status').textContent.includes('Comprobante recibido')`,
        'comprobante recibido',
      );
    };
    const minorBooking = await confirm();
    await uploadProof();
    await shoot('06-menor-reserva-y-comprobante', '#receipt-panel');
    step('Menor con responsable adulto: reserva creada y comprobante subido');

    stage = 'criterio 1: venta de un adulto';
    await browser.evaluate(`document.getElementById('finish-booking')?.click()`);
    await delay(300);
    await navigate(
      href,
      `document.querySelectorAll('.booking-seat[data-status="AVAILABLE"]').length>0 && !document.getElementById('booking-login').open && document.getElementById('receipt-panel').hidden`,
    );
    await pickSeat();
    await wait(
      `!document.getElementById('passenger-form').hidden`,
      'formulario de pasajero adulto',
    );
    await fill({
      fullName: 'Pasajero Adulto de Prueba',
      identificationNumber: '0100000009',
      birthDate: '1990-01-01',
      deliveryEmail: 'pasajero@qa.invalid',
    });
    assert.equal((await review()).summary, true);
    const adultBooking = await confirm();
    await uploadProof();
    await shoot('07-adulto-reserva-y-comprobante', '#receipt-panel');
    const afterBooking = bookings();
    const minorRow = afterBooking.find((b) => b.id === minorBooking);
    const adultRow = afterBooking.find((b) => b.id === adultBooking);
    assert.equal(minorRow.status, 'PENDING_PAYMENT');
    assert.equal(adultRow.status, 'PENDING_PAYMENT');
    assert.ok(minorRow.total < adultRow.total, 'el menor recibe el descuento');
    report.criterios.menor = {
      sinResponsable: withoutGuardian,
      responsableMenorDeEdad: minorGuardian,
      responsableAdulto: { resumen: true, totalCentavos: minorRow.total },
      adultoTotalCentavos: adultRow.total,
    };
    step(
      `Adulto: reserva creada y comprobante subido. Totales: menor ${minorRow.total} ¢, adulto ${adultRow.total} ¢`,
    );

    stage = 'criterio 4: validación del comprobante';
    await logout();
    await login(accounts.clerk);
    await navigate(
      '/pages/comprobantes.html',
      `document.querySelectorAll('.payment-proof').length===2`,
    );
    const card = (total) =>
      `[...document.querySelectorAll('.payment-proof')].find(c=>c.textContent.includes(${JSON.stringify(total)}))`;
    const adultCard = card('4,50');
    const minorCard = card('2,25');
    assert.equal(
      await browser.evaluate(`!!${adultCard} && !!${minorCard}`),
      true,
      'tarjetas por total',
    );
    const statusOf = (selector) =>
      browser.evaluate(`${selector}.querySelector('.payment-decision-status').textContent.trim()`);
    await browser.evaluate(`${adultCard}.querySelector('[data-action=approve]').click()`);
    await wait(
      `${adultCard}.querySelector('.payment-decision-status').textContent.trim()`,
      'aviso sin revisión',
    );
    const approveWithoutReview = await statusOf(adultCard);
    await browser.evaluate(
      `(()=>{const c=${adultCard};c.querySelector('details').open=true;c.querySelector('[data-action=reject]').click();})()`,
    );
    await wait(
      `${adultCard}.querySelector('.payment-decision-status').textContent.includes('motivo')`,
      'aviso de motivo obligatorio',
    );
    const rejectWithoutReason = await statusOf(adultCard);
    await shoot('08-oficinista-exige-revision-y-motivo', '.payment-proof');
    assert.deepEqual(
      bookings().map((b) => b.status),
      ['PENDING_PAYMENT', 'PENDING_PAYMENT'],
      'sin revisión ni motivo no cambia nada',
    );
    step(
      `Oficinista: aprobar sin revisar → «${approveWithoutReview}»; rechazar sin motivo → «${rejectWithoutReason}»; nada cambia`,
    );

    for (const selector of [adultCard, minorCard]) {
      await browser.evaluate(
        `(()=>{const c=${selector};c.querySelector('[data-role=reviewed]').click();c.querySelector('[data-action=approve]').click();})()`,
      );
      await wait(
        `!${selector} || ${selector}.querySelector('.payment-decision-status').textContent.includes('aprob')`,
        'aprobación',
      );
    }
    await shoot('09-oficinista-aprobo', '#proofs');
    const sold = bookings();
    for (const row of sold) {
      assert.equal(row.status, 'SOLD');
      assert.deepEqual(row.seats, ['SOLD']);
    }
    report.criterios.comprobante = {
      aprobarSinRevisar: approveWithoutReview,
      rechazarSinMotivo: rejectWithoutReason,
      trasAprobar: sold.map((b) => ({ reserva: b.status, asientos: b.seats })),
    };
    step('Oficinista aprueba los dos comprobantes tras revisarlos: reservas y asientos SOLD');

    stage = 'boletos';
    await logout();
    await login(accounts.customer);
    report.criterios.boletos = {};
    for (const [name, id] of [
      ['10-boleto-adulto', adultBooking],
      ['11-boleto-menor', minorBooking],
    ]) {
      await navigate(
        `/pages/boletos.html?reserva=${id}`,
        `!!document.querySelector('#tickets-sheet img.ticket-qr')`,
      );
      const ticket = await browser.evaluate(
        `({qr:document.querySelectorAll('#tickets-sheet img.ticket-qr').length,texto:document.querySelector('#tickets-sheet').textContent.replace(/\\s+/g,' ').trim().slice(0,400)})`,
      );
      assert.ok(ticket.qr >= 1);
      report.criterios.boletos[name] = ticket;
      await shoot(name, '#tickets-sheet');
    }
    step('Boletos con QR en «Mis boletos» para el adulto y para la menor');

    report.resultado = 'aprobado';
    await fs.writeFile(path.join(OUTPUT, 'informe.json'), JSON.stringify(report, null, 2) + '\n');
    process.stdout.write(
      `ok: los cuatro criterios de CRF-000024 se cumplen. Capturas: ${OUTPUT}\n`,
    );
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
    `${error.name} (etapa: ${stage}): ${error.message}\nFalló QA CRF-000024; datos sensibles omitidos.\n`,
  );
  process.exitCode = 1;
});
