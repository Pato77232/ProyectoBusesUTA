// CRF-000022 (C-22): categorías de asiento al vender, en la venta en línea y en la boletería,
// contra API/PostgreSQL QA reales en un stack exclusivo que se descarta al terminar.
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const { createRuntime } = require("../scripts/dev-runtime.cjs");
const { openBrowser } = require("./helpers/browser.cjs");
const programmingFixture = require("../../backend/tests/helpers/route-programming");

const output = path.resolve(__dirname, "../../docs/evidence/CRF-000022");
const owner = {
  cooperativeId: randomUUID(),
  busGroupId: randomUUID(),
  busId: randomUUID(),
};
const plan = programmingFixture({ ...owner, date: "2030-01-01" });
const VIP = { name: "VIP Plus", color: "#B45309" };
const VIP_KEYS = ["deck-1-0-0", "deck-1-0-1"];
const creds = Object.fromEntries(
  ["admin", "clerk", "customer"].map((name) => [
    name,
    { email: randomUUID() + "@qa.invalid", password: "QA-" + randomUUID() },
  ]),
);
let stage = "arranque";

async function until(browser, expression) {
  for (let i = 0; i < 200; i++) {
    if (await browser.evaluate(expression)) return;
    await delay(50);
  }
  throw new Error("No se alcanzó el estado esperado: " + expression);
}

// Estado visible del mapa: leyenda, asientos con categoría y resumen de la selección.
const READ_MAP = `(()=>{const legend=[...document.querySelectorAll('#seat-category-legend .seat-category-item')].map(i=>i.textContent.trim());
const vip=[...document.querySelectorAll('#seat-list button[data-seat-type]')].filter(b=>b.dataset.seatType===${JSON.stringify(VIP.name)});
return {legendHidden:document.querySelector('#seat-category-legend').hidden,legend,
vipCount:vip.length,vipColor:vip[0]?.style.getPropertyValue('--seat-type-color'),
vipBorder:vip[0]?getComputedStyle(vip[0]).borderTopColor:null,vipLabel:vip[0]?.getAttribute('aria-label'),
overflow:document.documentElement.scrollWidth>innerWidth};})()`;

// Diagnóstico: elementos que sobresalen del ancho de la ventana.
const WIDEST = `JSON.stringify([...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,6).map(e=>e.tagName+'#'+e.id+'.'+[...e.classList].join('.')+':'+Math.round(e.getBoundingClientRect().right)))`;

async function main() {
  const runtime = createRuntime({
    project: "transviaje-frontend-qa-c22-" + process.pid,
    port: "0",
  });
  let browser;
  let owned = false;
  const checks = [];
  try {
    assert.equal(runtime.exists(), false);
    owned = true;
    process.stdout.write("C-22: preparando stack exclusivo…\n");
    runtime.compose(["up", "-d", "--build", "--wait", "--wait-timeout", "120"]);
    stage = "datos ficticios";
    const seed = `(async()=>{const {Pool}=require('pg');const {randomUUID}=require('node:crypto');const {createHasher}=require('./src/modules/auth/infrastructure/password-hasher');const PgBusRepository=require('./src/modules/fleet/infrastructure/pg-bus.repository');const {createBaseSeatLayouts}=require('./src/modules/fleet/infrastructure/seat-layout-bases');const {createBusSeatConfiguration}=require('./src/modules/fleet/domain/bus-seat-configuration');const pool=new Pool({connectionString:process.env.DATABASE_URL});try{
      const owner=${JSON.stringify(owner)},plan=${JSON.stringify(plan)},creds=${JSON.stringify(creds)};
      await pool.query("INSERT INTO cooperatives(id,name,ruc) VALUES($1,'Cooperativa C22 QA','1791000013001')",[owner.cooperativeId]);
      await pool.query("INSERT INTO bus_groups(id,cooperative_id,name,category) VALUES($1,$2,'Grupo C22 QA','LONG_ROUTE')",[owner.busGroupId,owner.cooperativeId]);
      const hasher=await createHasher();const roles={admin:'COOPERATIVE_ADMIN',clerk:'CLERK',customer:'CUSTOMER'};
      for(const name of Object.keys(creds))await pool.query('INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,$3,$4)',[creds[name].email,await hasher.hash(creds[name].password),roles[name],name==='customer'?null:owner.cooperativeId]);
      for(const f of plan.frequencies)await pool.query('INSERT INTO frequencies(id,cooperative_id,origin,destination,departure_time,ant_resolution_number) VALUES($1,$2,$3,$4,$5,$6)',[f.id,owner.cooperativeId,f.origin,f.destination,f.departureTime,f.antResolutionNumber]);
    }finally{await pool.end();}})().catch(()=>{process.stderr.write('Falló preparación de C22 QA');process.exitCode=1;});`;
    try {
      runtime.compose(["exec", "-T", "backend", "node", "-e", seed]);
    } catch {
      throw new Error("No se pudieron preparar datos ficticios C-22.");
    }
    const origin =
      "http://" + runtime.compose(["port", "frontend", "8080"]).trim();
    browser = await openBrowser(origin);
    const api = (endpoint, options = {}) =>
      browser.evaluate(
        `(async()=>{const {createApiClient}=await import('/src/api/api-client.js');try{return {ok:true,data:await createApiClient().request(${JSON.stringify(endpoint)},${JSON.stringify(options)})};}catch(e){return {ok:false,status:e.status,code:e.code};}})()`,
      );
    async function login(name) {
      await api("/api/v1/auth/logout", { method: "POST" });
      assert.equal(
        (await api("/api/v1/auth/login", { method: "POST", data: creds[name] }))
          .ok,
        true,
      );
    }
    const navigate = (route) =>
      browser.send("Page.navigate", { url: origin + route });
    async function screenshot(name) {
      const { data } = await browser.send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
      });
      await fs.writeFile(path.join(output, name), Buffer.from(data, "base64"));
    }
    async function width(value) {
      await browser.send("Emulation.setDeviceMetricsOverride", {
        width: value,
        height: 1100,
        deviceScaleFactor: 1,
        mobile: false,
      });
    }
    await fs.mkdir(output, { recursive: true });
    await navigate("/pages/login.html");
    await until(browser, "document.readyState==='complete'");

    stage = "tipo VIP personalizado y viaje publicado";
    await login("admin");
    const types = await api("/api/v1/seat-types");
    assert.equal(types.ok, true);
    const vipType = types.data.seatTypes.find(
      (t) => t.pricingCategory === "VIP",
    );
    assert.equal(
      (
        await api("/api/v1/seat-types/" + vipType.id, {
          method: "PATCH",
          data: VIP,
        })
      ).ok,
      true,
    );
    // C-07: el bus conserva el nombre y el color del tipo vigentes al registrarlo.
    const busSeed = `(async()=>{const {Pool}=require('pg');const {randomUUID}=require('node:crypto');const PgBusRepository=require('./src/modules/fleet/infrastructure/pg-bus.repository');const {createBaseSeatLayouts}=require('./src/modules/fleet/infrastructure/seat-layout-bases');const {createBusSeatConfiguration}=require('./src/modules/fleet/domain/bus-seat-configuration');const pool=new Pool({connectionString:process.env.DATABASE_URL});try{
      const owner=${JSON.stringify(owner)};
      const layout=createBaseSeatLayouts()[0],data={plate:'CQA-0022',vin:'C22-QA-VIN',unitNumber:22,bodyworkBrand:'Marca QA',color:'Blanco',busGroupId:owner.busGroupId,seatLayoutId:layout.id,seatLayoutVersion:layout.version,vipSeatKeys:${JSON.stringify(VIP_KEYS)}};
      await new PgBusRepository(pool).create({id:owner.busId,cooperativeId:owner.cooperativeId,data,configuration:createBusSeatConfiguration(data,layout),photos:[{fileKey:randomUUID(),contentType:'image/png',size:4}]});
    }finally{await pool.end();}})().catch(()=>{process.stderr.write('Falló el alta del bus C22 QA');process.exitCode=1;});`;
    runtime.compose(["exec", "-T", "backend", "node", "-e", busSeed]);
    const created = await api("/api/v1/route-sheets", {
      method: "POST",
      data: { busGroupId: owner.busGroupId, routeDate: "2030-01-01" },
    });
    assert.equal(created.ok, true);
    const endpoint = "/api/v1/route-sheets/" + created.data.routeSheet.id;
    assert.equal(
      (await api(endpoint + "/programming", { method: "PUT", data: plan.body }))
        .ok,
      true,
    );
    assert.equal(
      (
        await api(endpoint + "/tariff", {
          method: "PUT",
          data: {
            expectedRevision: 0,
            policy: {
              vipSurchargeBps: 2500,
              minorDiscountBps: 5000,
              seniorDiscountBps: 5000,
              disabilityDiscountBps: 5000,
            },
            frequencies: plan.frequencies.map((f) => ({
              frequencyId: f.id,
              prices: [{ fromPosition: 0, toPosition: 1, amountCents: 450 }],
            })),
          },
        })
      ).ok,
      true,
    );
    assert.equal(
      (await api(endpoint + "/publish", { method: "POST", data: {} })).ok,
      true,
    );

    stage = "boletería";
    await login("clerk");
    await navigate("/pages/boleteria.html");
    await until(
      browser,
      "document.querySelector('#search-section') && !document.querySelector('#search-section').hidden && !document.querySelector('#search-submit').disabled",
    );
    await browser.evaluate(
      "const date=document.querySelector('#day-date');date.value='2030-01-01';date.dispatchEvent(new Event('change',{bubbles:true}));",
    );
    await until(browser, "document.querySelector('#trip-list button')");
    await browser.evaluate(
      "document.querySelector('#trip-list button').click()",
    );
    await until(
      browser,
      "document.querySelectorAll('#seat-list [data-seat-id]').length>0 && !document.querySelector('#seat-list button').disabled",
    );
    const counter = await browser.evaluate(READ_MAP);
    assert.equal(counter.legendHidden, false, JSON.stringify(counter));
    assert.ok(
      counter.legend.includes("VIP Plus (tarifa VIP)"),
      counter.legend.join("|"),
    );
    assert.ok(counter.legend.some((item) => item.startsWith("Normal")));
    assert.equal(counter.vipCount, VIP_KEYS.length);
    assert.equal(counter.vipColor, VIP.color);
    assert.equal(counter.vipBorder, "rgb(180, 83, 9)");
    assert.match(counter.vipLabel, /tipo VIP Plus/);
    await browser.evaluate(
      `document.querySelector('#seat-list button[data-seat-type=${JSON.stringify(VIP.name)}]').click()`,
    );
    await until(
      browser,
      "document.querySelector('#seat-selection').textContent.includes('VIP Plus')",
    );
    const counterSelection = await browser.evaluate(
      "({summary:document.querySelector('#seat-selection').textContent,passenger:document.querySelector('#passenger-list legend')?.textContent})",
    );
    assert.match(
      counterSelection.summary,
      /^Elegidos: Asiento \d+ · VIP Plus\.$/,
    );
    assert.match(counterSelection.passenger, /· VIP Plus$/);
    for (const value of [1280, 375]) {
      await width(value);
      assert.equal(
        (await browser.evaluate(READ_MAP)).overflow,
        false,
        "desplazamiento horizontal a " +
          value +
          " px: " +
          (await browser.evaluate(WIDEST)),
      );
      await screenshot("boleteria-" + value + ".png");
    }
    await width(1280);
    checks.push(
      "Boletería: leyenda con VIP Plus (tarifa VIP) y Normal, franja del color del tipo en los asientos VIP, nombre del tipo en el asiento y su etiqueta accesible, categoría del asiento elegido en el resumen y en el pasajero, sin desplazamiento a 375 px",
    );

    stage = "venta en línea";
    // El mismo viaje y tramo que la boletería consultó, sin depender de la búsqueda.
    const query = new URLSearchParams(
      new URL(
        await browser.evaluate(
          "performance.getEntriesByType('resource').map(e=>e.name).find(n=>n.includes('/api/v1/counter/seat-map?'))",
        ),
      ).search,
    );
    await login("customer");
    await navigate("/pages/reservas.html?" + query);
    await until(
      browser,
      "document.querySelectorAll('#seat-list [data-seat-id]').length>0",
    );
    const online = await browser.evaluate(READ_MAP);
    assert.equal(online.legendHidden, false, JSON.stringify(online));
    assert.ok(
      online.legend.includes("VIP Plus (tarifa VIP)"),
      online.legend.join("|"),
    );
    assert.equal(online.vipCount, VIP_KEYS.length);
    assert.equal(online.vipBorder, "rgb(180, 83, 9)");
    await browser.evaluate(
      `document.querySelector('#seat-list button[data-seat-type=${JSON.stringify(VIP.name)}]').click()`,
    );
    await until(
      browser,
      "document.querySelector('#selection-count').textContent.includes('VIP Plus')",
    );
    const onlineSelection = await browser.evaluate(
      "({summary:document.querySelector('#selection-count').textContent,passenger:document.querySelector('#passenger-fields legend')?.textContent})",
    );
    assert.match(
      onlineSelection.summary,
      /^Elegidos: Asiento \d+ · VIP Plus\.$/,
    );
    assert.match(onlineSelection.passenger, /· VIP Plus$/);
    for (const value of [1280, 375]) {
      await width(value);
      assert.equal(
        (await browser.evaluate(READ_MAP)).overflow,
        false,
        "desplazamiento horizontal a " +
          value +
          " px: " +
          (await browser.evaluate(WIDEST)),
      );
      await screenshot("venta-en-linea-" + value + ".png");
    }
    checks.push(
      "Venta en línea: leyenda con VIP Plus (tarifa VIP), franja del color del tipo en los asientos VIP, categoría del asiento elegido en el resumen y en el pasajero, sin desplazamiento a 375 px",
    );
    await fs.writeFile(
      path.join(output, "browser-report.json"),
      JSON.stringify(
        {
          result: "passed",
          checks,
          limits: [
            "Selección y presentación del mapa; la venta y el cobro completos los cubren las suites existentes",
            "Sin lector de pantalla ni otros navegadores",
          ],
        },
        null,
        2,
      ) + "\n",
    );
    process.stdout.write("C-22: recorrido completo aprobado.\n");
  } catch (error) {
    throw new Error("C-22 (" + stage + "): " + error.message);
  } finally {
    await browser?.close();
    if (owned) runtime.compose(["down", "--volumes", "--remove-orphans"]);
    runtime.dispose();
  }
}
main().catch((error) => {
  process.stderr.write(error.stack + "\n");
  process.exitCode = 1;
});
