// CRF-000049 (A-05): evidencia «antes» del simulacro (spec §7.1), con Docker real.
// Se copia a frontend/tests/ de la versión a probar (main v0.2.1, sin el hotfix) y se ejecuta con
// `node tests/qa-antes.cjs`. Publica una hoja, ocupa un asiento e intenta cambiar el bus:
// main responde 409 ROUTE_PROGRAMMING_NOT_EDITABLE y no ofrece ninguna vía de sustitución.
// Los datos de preparación son los de tests/bus-replacement-smoke.cjs (evidencia «después»).
// No lee .env ni imprime credenciales; las cuentas y datos son efímeros.
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const { setTimeout: delay } = require("node:timers/promises");
const { createRuntime } = require("../scripts/dev-runtime.cjs");
const { openBrowser } = require("./helpers/browser.cjs");

const DATE = "2030-01-01";
let qaStage = "arranque";

async function wait(browser, expression, label) {
  for (let attempt = 0; attempt < 200; attempt++) {
    if (await browser.evaluate(expression)) return;
    await delay(50);
  }
  throw new Error("No se alcanzó el estado esperado: " + label);
}

function seedScript(credentials) {
  return `(async()=>{const {Pool}=require('pg');const {randomUUID}=require('node:crypto');const {createHasher}=require('./src/modules/auth/infrastructure/password-hasher');const PgBusRepository=require('./src/modules/fleet/infrastructure/pg-bus.repository');const PgFrequencyRepository=require('./src/modules/frequencies/infrastructure/pg-frequency.repository');const {createBaseSeatLayouts}=require('./src/modules/fleet/infrastructure/seat-layout-bases');const {createBusSeatConfiguration}=require('./src/modules/fleet/domain/bus-seat-configuration');const pool=new Pool({connectionString:process.env.DATABASE_URL});try{
    const creds=${JSON.stringify(credentials)};const hasher=await createHasher();
    const coop=(await pool.query("INSERT INTO cooperatives(name,ruc) VALUES('Reemplazo QA','9733333333333') RETURNING id")).rows[0].id;
    const group=async(name)=>(await pool.query("INSERT INTO bus_groups(cooperative_id,name,category) VALUES($1,$2,'LONG_ROUTE') RETURNING id",[coop,name])).rows[0].id;
    const main=await group('Rutas largas QA'),reserve=await group('Reserva QA');
    await pool.query("INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,'COOPERATIVE_ADMIN',$3)",[creds.email,await hasher.hash(creds.password),coop]);
    const [single,double]=createBaseSeatLayouts();
    const bus=async(n,groupId,layout)=>{const data={plate:'TBM-09'+n+'0',vin:'VIN09'+n+'0',unitNumber:String(n),bodyworkBrand:'Marca QA',color:'Azul',busGroupId:groupId,seatLayoutId:layout.id,seatLayoutVersion:layout.version};return (await new PgBusRepository(pool).create({id:randomUUID(),cooperativeId:coop,data,configuration:createBusSeatConfiguration(data,layout),photos:[{fileKey:randomUUID(),contentType:'image/jpeg',size:100}]})).id;};
    const broken=await bus(1,main,double),small=await bus(2,main,single),spare=await bus(3,reserve,double);
    const frequency=await new PgFrequencyRepository(pool).create(coop,{origin:'Ambato',destination:'Quito',departure_time:'07:00',status:'ACTIVE',stops:[],segment_prices:[4.5],ant_resolution_number:'ANT-QA-REEMPLAZO'});
    const back=await new PgFrequencyRepository(pool).create(coop,{origin:'Quito',destination:'Ambato',departure_time:'13:00',status:'ACTIVE',stops:[],segment_prices:[4.5],ant_resolution_number:'ANT-QA-REEMPLAZO'});
    process.stdout.write(JSON.stringify({coop,group:main,broken,small,spare,frequency:frequency.id,back:back.id}));
  }finally{await pool.end();}})().catch(()=>{process.stderr.write('Falló la preparación QA.');process.exitCode=1;});`;
}

// Ocupa un asiento que solo existe en el bus de dos pisos (número mayor que 42).
function occupyScript(ids, tripId) {
  return `(async()=>{const {Pool}=require('pg');const {randomUUID}=require('node:crypto');const pool=new Pool({connectionString:process.env.DATABASE_URL});try{
    const coop=${JSON.stringify(ids.coop)},trip=${JSON.stringify(tripId)};
    const snapshot=(await pool.query('SELECT i.snapshot FROM route_sheet_trips t JOIN route_sheet_commercial_inventories i ON i.id=t.inventory_snapshot_id WHERE t.id=$1',[trip])).rows[0].snapshot;
    const seat=snapshot.seats.filter(s=>s.label>42).sort((a,b)=>a.label-b.label)[0];
    const booking=randomUUID(),now=new Date();
    await pool.query('INSERT INTO booking_trip_locks VALUES($1,$2) ON CONFLICT DO NOTHING',[coop,trip]);
    await pool.query("INSERT INTO bookings(id,cooperative_id,trip_id,owner_id,from_position,to_position,status,summary,base_price_cents,discount_cents,total_price_cents,created_at,expires_at,proof_window_started_at,proof_window_seconds,proof_reception_state,accepted_proof_id,proof_received_at) VALUES($1,$2,$3,'owner-qa',0,1,'PENDING_PAYMENT',$4,450,0,450,$5,$6,$5,300,'RECEIVED','proof-qa',$5)",[booking,coop,trip,{passengers:[{seatId:seat.seatId}],totalPriceCents:450},now,new Date(now.getTime()+300000)]);
    await pool.query("INSERT INTO booking_seat_allocations(booking_id,cooperative_id,trip_id,seat_id,from_position,to_position,status,active) VALUES($1,$2,$3,$4,0,1,'RESERVED',true)",[booking,coop,trip,seat.seatId]);
    process.stdout.write(JSON.stringify({seatId:seat.seatId,label:seat.label}));
  }finally{await pool.end();}})().catch(()=>{process.stderr.write('Falló la ocupación QA.');process.exitCode=1;});`;
}

function programmingBody(ids) {
  const services = [
    [ids.frequency, "07:00", "10:00"],
    [ids.back, "13:00", "16:00"],
  ].map(([frequencyId, from, to]) => {
    const departureAt = `${DATE}T${from}:00-05:00`;
    const arrivalAt = `${DATE}T${to}:00-05:00`;
    return {
      id: randomUUID(),
      kind: "SERVICE",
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
      requiredServices: services.map((service) => ({
        id: service.requiredServiceId,
        frequencyId: service.frequencyId,
        departureAt: service.departureAt,
      })),
      agendas: [
        {
          busId: ids.broken,
          initialAvailability: {
            availableAt: `${DATE}T00:00:00-05:00`,
            locationKey: "Ambato",
          },
          activities: services,
          blocks: [],
        },
      ],
    },
  };
}

async function main() {
  const runtime = createRuntime({
    project: `transviaje-frontend-qa-crf49-antes-${process.pid}`,
    port: "0",
  });
  const credentials = {
    email: `${randomUUID()}@qa.invalid`,
    password: `${randomUUID()}-QA`,
  };
  const output =
    process.env.QA_OUTPUT_DIR || path.join(os.tmpdir(), "crf-000049-antes");
  let browser,
    owned = false;
  try {
    assert.equal(runtime.exists(), false);
    owned = true;
    runtime.compose(["up", "-d", "--build", "--wait", "--wait-timeout", "120"]);
    qaStage = "preparación de datos";
    const exec = (script) =>
      JSON.parse(
        runtime.compose(["exec", "-T", "backend", "node", "-e", script]),
      );
    const ids = exec(seedScript(credentials));
    const origin =
      "http://" + runtime.compose(["port", "frontend", "8080"]).trim();
    browser = await openBrowser(origin);
    const api = (endpoint, options = {}) =>
      browser.evaluate(
        `(async()=>{const {createApiClient}=await import('/src/api/api-client.js');try{return {ok:true,data:await createApiClient().request(${JSON.stringify(endpoint)},${JSON.stringify(options)})};}catch(error){return {ok:false,status:error.status,code:error.code,message:error.message};}})()`,
      );
    await browser.send("Page.navigate", {
      url: origin + "/pages/hojas-ruta.html",
    });
    await wait(
      browser,
      `document.querySelector('#status-panel')?.dataset.mode==='signed-out'`,
      "listado sin sesión",
    );
    assert.equal(
      (await api("/api/v1/auth/login", { method: "POST", data: credentials }))
        .ok,
      true,
    );

    qaStage = "publicación de la hoja";
    const created = await api("/api/v1/route-sheets", {
      method: "POST",
      data: { busGroupId: ids.group, routeDate: DATE },
    });
    assert.equal(created.ok, true);
    const sheetId = created.data.routeSheet.id;
    const root = "/api/v1/route-sheets/" + sheetId;
    const body = programmingBody(ids);
    const programmed = await api(root + "/programming", {
      method: "PUT",
      data: body,
    });
    assert.equal(programmed.ok, true, `programación: ${programmed.code}`);
    assert.equal(
      (
        await api(root + "/tariff", {
          method: "PUT",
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
        })
      ).ok,
      true,
    );
    const published = await api(root + "/publish", {
      method: "POST",
      data: {},
    });
    assert.equal(published.ok, true);
    const [tripId] = published.data.routeSheet.commercial.tripIds;
    const occupied = exec(occupyScript(ids, tripId));

    qaStage = "intento de sustitución";
    // Única vía de main para cambiar la unidad: reprogramar con el bus de reserva.
    body.expectedRevision = 1;
    body.programming.agendas[0].busId = ids.spare;
    const reprogram = await api(root + "/programming", {
      method: "PUT",
      data: body,
    });
    assert.equal(reprogram.ok, false);
    assert.equal(reprogram.status, 409);
    assert.equal(reprogram.code, "ROUTE_PROGRAMMING_NOT_EDITABLE");
    // El endpoint del hotfix no existe todavía.
    const replacement = await api(root + "/bus-replacements", {
      method: "POST",
      data: {
        fromBusId: ids.broken,
        toBusId: ids.spare,
        effectiveFrom: `${DATE}T00:00:00-05:00`,
        reason: "Falla de motor en Ambato",
      },
    });
    assert.equal(replacement.ok, false);
    assert.equal(replacement.status, 404);

    qaStage = "hoja publicada en el navegador";
    await browser.send("Page.navigate", {
      url: origin + "/pages/programar-hoja.html?id=" + sheetId,
    });
    await wait(
      browser,
      `!document.querySelector('#editor-content').hidden && document.querySelector('#editor-content').getAttribute('aria-busy')!=='true'`,
      "hoja cargada",
    );
    const page = await browser.evaluate(`(()=>({
      estado: document.querySelector('#editor-state')?.textContent.trim(),
      publicacion: document.querySelector('#lifecycle-help')?.textContent.trim(),
      programacionBloqueada: document.querySelector('#program-fields')?.disabled === true,
      formularioReemplazo: !!document.querySelector('#bus-replacement'),
    }))()`);
    assert.equal(page.formularioReemplazo, false);
    assert.equal(page.programacionBloqueada, true);
    await fs.mkdir(output, { recursive: true });
    for (const width of [1280, 375]) {
      await browser.send("Emulation.setDeviceMetricsOverride", {
        width,
        height: 900,
        deviceScaleFactor: 1,
        mobile: width < 768,
      });
      await browser.evaluate(
        `document.querySelector('#editor-content').scrollIntoView({behavior:'instant',block:'start'})`,
      );
      await delay(150);
      const shot = await browser.send("Page.captureScreenshot", {
        captureBeyondViewport: false,
      });
      await fs.writeFile(
        path.join(output, `hoja-publicada-sin-reemplazo-${width}.png`),
        Buffer.from(shot.data, "base64"),
      );
    }
    const report = {
      modo: "antes",
      version: "main v0.2.1 (12b5f05), sin el hotfix",
      fecha: new Date().toISOString(),
      pasos: [
        `Hoja de ruta Ambato → Quito publicada para el ${DATE} con el bus 1 (dos pisos)`,
        `Asiento ${occupied.label} reservado en la primera salida`,
        "Se declara averiado el bus 1 y se intenta asignar el bus 3 de reserva",
      ],
      reprogramacion: {
        path: "PUT /api/v1/route-sheets/:id/programming",
        status: reprogram.status,
        code: reprogram.code,
        message: reprogram.message,
      },
      endpointSustitucion: {
        path: "POST /api/v1/route-sheets/:id/bus-replacements",
        status: replacement.status,
        code: replacement.code || null,
      },
      pantalla: page,
      capturas: [
        "hoja-publicada-sin-reemplazo-1280.png",
        "hoja-publicada-sin-reemplazo-375.png",
      ],
    };
    await fs.writeFile(
      path.join(output, "informe-antes.json"),
      JSON.stringify(report, null, 2) + "\n",
    );
    process.stdout.write(
      "ok: main rechaza el cambio de bus (409 ROUTE_PROGRAMMING_NOT_EDITABLE) y no ofrece sustitución\n",
    );
  } finally {
    try {
      await browser?.close();
    } finally {
      try {
        if (owned) runtime.compose(["down", "--remove-orphans"]);
      } finally {
        runtime.dispose();
      }
    }
  }
}

main().catch((error) => {
  process.stderr.write(
    error.name +
      " (etapa: " +
      qaStage +
      "): " +
      error.message +
      "\nFalló QA «antes» de CRF-000049; datos sensibles omitidos.\n",
  );
  process.exitCode = 1;
});
