// CRF-000049 (A-05): prueba de humo del reemplazo de bus en la hoja publicada, con Docker real.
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

function effectiveScript(tripId) {
  return `(async()=>{const {Pool}=require('pg');const pool=new Pool({connectionString:process.env.DATABASE_URL});try{
    const row=(await pool.query('SELECT to_bus_id,snapshot FROM route_sheet_trip_bus_replacements WHERE trip_id=$1 ORDER BY sequence DESC LIMIT 1',[${JSON.stringify(tripId)}])).rows[0];
    const logs=(await pool.query("SELECT count(*)::int n FROM route_sheet_modification_logs WHERE action='BUS_REPLACEMENT'")).rows[0].n;
    process.stdout.write(JSON.stringify({toBusId:row?.to_bus_id,seatIds:row?row.snapshot.seats.map(s=>s.seatId):[],logs}));
  }finally{await pool.end();}})().catch(()=>{process.stderr.write('Falló la lectura QA.');process.exitCode=1;});`;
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
    project: `transviaje-frontend-qa-bus-replacement-${process.pid}`,
    port: "0",
  });
  const credentials = {
    email: `${randomUUID()}@qa.invalid`,
    password: `${randomUUID()}-QA`,
  };
  const output =
    process.env.QA_OUTPUT_DIR || path.join(os.tmpdir(), "crf-000049-qa");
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
        `(async()=>{const {createApiClient}=await import('/src/api/api-client.js');try{return {ok:true,data:await createApiClient().request(${JSON.stringify(endpoint)},${JSON.stringify(options)})};}catch(error){return {ok:false,status:error.status,code:error.code};}})()`,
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
    const root = "/api/v1/route-sheets/" + created.data.routeSheet.id;
    const programmed = await api(root + "/programming", {
      method: "PUT",
      data: programmingBody(ids),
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

    qaStage = "formulario de reemplazo";
    await browser.send("Page.navigate", {
      url:
        origin + "/pages/programar-hoja.html?id=" + created.data.routeSheet.id,
    });
    await wait(
      browser,
      `!document.querySelector('#bus-replacement').hidden && document.querySelector('#replacement-to').options.length===4`,
      "formulario visible",
    );
    const fill = (toBusId) =>
      browser.evaluate(`(()=>{const set=(sel,value)=>{const el=document.querySelector(sel);el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));};
        set('#replacement-from',${JSON.stringify(ids.broken)});set('#replacement-to',${JSON.stringify(toBusId)});
        set('#replacement-from-at','${DATE}T00:00');set('#replacement-reason','Falla de motor en Ambato');
        document.querySelector('#bus-replacement-submit').click();return true;})()`);
    const statusIs = (mode) =>
      wait(
        browser,
        `document.querySelector('#bus-replacement-status').dataset.mode===${JSON.stringify(mode)}`,
        "estado " + mode,
      );
    const shoot = async (name) => {
      for (const width of [1280, 375]) {
        await browser.send("Emulation.setDeviceMetricsOverride", {
          width,
          height: 900,
          deviceScaleFactor: 1,
          mobile: width < 768,
        });
        await browser.evaluate(
          `document.querySelector('#bus-replacement').scrollIntoView({behavior:'instant',block:'start'})`,
        );
        await delay(150);
        assert.equal(
          await browser.evaluate(
            `document.documentElement.scrollWidth<=innerWidth`,
          ),
          true,
          `desborde horizontal a ${width}px`,
        );
        await fs.mkdir(output, { recursive: true });
        const shot = await browser.send("Page.captureScreenshot", {
          captureBeyondViewport: false,
        });
        await fs.writeFile(
          path.join(output, `${name}-${width}.png`),
          Buffer.from(shot.data, "base64"),
        );
      }
      await browser.send("Emulation.setDeviceMetricsOverride", {
        width: 1280,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false,
      });
    };

    await fill(ids.small);
    await statusIs("error");
    const rejected = await browser.evaluate(
      `document.querySelector('#bus-replacement-status').textContent`,
    );
    assert.match(rejected, new RegExp(`asientos ocupados ${occupied.label}`));
    await shoot("rechazo-asiento");
    assert.equal(exec(effectiveScript(tripId)).toBusId, undefined);

    await fill(ids.spare);
    await statusIs("success");
    assert.match(
      await browser.evaluate(
        `document.querySelector('#bus-replacement-status').textContent`,
      ),
      /2 salidas pasaron de Unidad 1 · TBM-0910 a Unidad 3 · TBM-0930/,
    );
    await shoot("reemplazo-aplicado");
    const effective = exec(effectiveScript(tripId));
    assert.equal(effective.toBusId, ids.spare);
    assert.equal(effective.seatIds.includes(occupied.seatId), true);
    assert.equal(effective.logs, 2);
    const report = {
      fecha: new Date().toISOString(),
      rechazoAsiento: rejected,
      asientoOcupado: occupied.label,
      busEfectivo: "bus de reemplazo",
      asientoConservado: true,
      registrosAuditoria: effective.logs,
      capturas: ["rechazo-asiento", "reemplazo-aplicado"].flatMap((n) => [
        `${n}-1280.png`,
        `${n}-375.png`,
      ]),
    };
    await fs.writeFile(
      path.join(output, "browser-report.json"),
      JSON.stringify(report, null, 2) + "\n",
    );
    process.stdout.write(
      "ok: rechazo por asiento ocupado, reemplazo aplicado, asiento conservado, auditoría y reflujo a 375 px\n",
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
      "\n" +
      (error.stack || "")
        .split("\n")
        .filter(
          (line) =>
            line.includes("at ") && line.includes("bus-replacement-smoke.cjs"),
        )
        .join("\n") +
      "\nFalló QA del reemplazo; datos sensibles omitidos.\n",
  );
  process.exitCode = 1;
});
