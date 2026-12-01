// C-09: identidades, plantillas y mapa de venta contra API/PostgreSQL QA reales.
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const { createRuntime } = require("../scripts/dev-runtime.cjs");
const { openBrowser } = require("./helpers/browser.cjs");
const programmingFixture = require("../../backend/tests/helpers/route-programming");
const output = path.resolve(__dirname, "../../docs/evidence/CRF-000052");
const owner = {
  cooperativeId: randomUUID(),
  busGroupId: randomUUID(),
  busId: randomUUID(),
};
const plan = programmingFixture({ ...owner, date: "2030-01-01" });
const creds = Object.fromEntries(
  ["admin", "other", "clerk"].map((name) => [
    name,
    { email: randomUUID() + "@qa.invalid", password: "QA-" + randomUUID() },
  ]),
);
let stage = "arranque";
async function until(browser, expression) {
  for (let i = 0; i < 160; i++) {
    if (await browser.evaluate(expression)) return;
    await delay(50);
  }
  throw new Error("No se alcanzó el estado esperado: " + expression);
}
async function key(browser, name) {
  for (const type of ["keyDown", "keyUp"])
    await browser.send("Input.dispatchKeyEvent", {
      type,
      key: name,
      code: name,
      windowsVirtualKeyCode: { Enter: 13, Tab: 9 }[name],
      nativeVirtualKeyCode: { Enter: 36, Tab: 48 }[name],
      text: name === "Enter" ? "\r" : undefined,
    });
}
async function main() {
  const runtime = createRuntime({
    project: "transviaje-frontend-qa-c09-" + process.pid,
    port: "0",
  });
  let browser,
    owned = false;
  const checks = [];
  try {
    assert.equal(runtime.exists(), false);
    owned = true;
    process.stdout.write("C-09: preparando stack exclusivo…\n");
    runtime.compose(["up", "-d", "--build", "--wait", "--wait-timeout", "120"]);
    stage = "datos ficticios";
    const seed = `(async()=>{const {Pool}=require('pg');const {randomUUID}=require('node:crypto');const {createHasher}=require('./src/modules/auth/infrastructure/password-hasher');const PgBusRepository=require('./src/modules/fleet/infrastructure/pg-bus.repository');const {createBaseSeatLayouts}=require('./src/modules/fleet/infrastructure/seat-layout-bases');const {createBusSeatConfiguration}=require('./src/modules/fleet/domain/bus-seat-configuration');const pool=new Pool({connectionString:process.env.DATABASE_URL});try{
      const owner=${JSON.stringify(owner)},plan=${JSON.stringify(plan)},creds=${JSON.stringify(creds)};const other=randomUUID();
      await pool.query("INSERT INTO cooperatives(id,name,ruc) VALUES($1,'Cooperativa C09 QA','9711111111111'),($2,'Otra C09 QA','9722222222222')",[owner.cooperativeId,other]);
      await pool.query("INSERT INTO bus_groups(id,cooperative_id,name,category) VALUES($1,$2,'Grupo C09 QA','LONG_ROUTE')",[owner.busGroupId,owner.cooperativeId]);
      const hasher=await createHasher();for(const name of Object.keys(creds))await pool.query('INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,$3,$4)',[creds[name].email,await hasher.hash(creds[name].password),name==='clerk'?'CLERK':'COOPERATIVE_ADMIN',name==='other'?other:owner.cooperativeId]);
      const layout=createBaseSeatLayouts()[0],data={plate:'CQA-0052',vin:'C09-QA-VIN',unitNumber:52,bodyworkBrand:'Marca QA',color:'Blanco',busGroupId:owner.busGroupId,seatLayoutId:layout.id,seatLayoutVersion:layout.version};
      await new PgBusRepository(pool).create({id:owner.busId,cooperativeId:owner.cooperativeId,data,configuration:createBusSeatConfiguration(data,layout),photos:[{fileKey:randomUUID(),contentType:'image/png',size:4}]});
      for(const f of plan.frequencies)await pool.query('INSERT INTO frequencies(id,cooperative_id,origin,destination,departure_time,ant_resolution_number) VALUES($1,$2,$3,$4,$5,$6)',[f.id,owner.cooperativeId,f.origin,f.destination,f.departureTime,f.antResolutionNumber]);
    }finally{await pool.end();}})().catch(()=>{process.stderr.write('Falló preparación de C09 QA');process.exitCode=1;});`;
    try {
      runtime.compose(["exec", "-T", "backend", "node", "-e", seed]);
    } catch {
      throw new Error("No se pudieron preparar datos ficticios C-09.");
    }
    function snapshot() {
      const script = `(async()=>{const {Pool}=require('pg');const p=new Pool({connectionString:process.env.DATABASE_URL});try{const bus=(await p.query('SELECT seat_layout_id,seat_layout_version,seat_layout_snapshot FROM buses WHERE id=$1',[${JSON.stringify(owner.busId)}])).rows;const seats=(await p.query('SELECT * FROM bus_seats WHERE bus_id=$1 ORDER BY label',[${JSON.stringify(owner.busId)}])).rows;process.stdout.write(JSON.stringify({bus,seats}));}finally{await p.end();}})();`;
      return JSON.parse(
        runtime.compose(["exec", "-T", "backend", "node", "-e", script]),
      );
    }
    const before = snapshot();
    const origin =
      "http://" + runtime.compose(["port", "frontend", "8080"]).trim();
    browser = await openBrowser(origin);
    await browser.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `window.c09Writes=0;window.c09Offline=false;window.c09Deny=false;const original=window.fetch.bind(window);window.fetch=async(input,init={})=>{const url=new URL(typeof input==='string'?input:input.url,location.href);if(url.pathname==='/api/v1/auth/me'&&window.c09Offline)throw new TypeError('QA sin conexión');if(url.pathname.startsWith('/api/v1/seat-layouts')&&['POST','PUT'].includes(init.method)){window.c09Writes++;if(window.c09Deny)return new Response(JSON.stringify({error:{code:'FORBIDDEN',message:'No tienes permiso para configurar plantillas.'}}),{status:403,headers:{'Content-Type':'application/json'}});}return original(input,init);};`,
    });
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
    async function navigate(route) {
      await browser.send("Page.navigate", { url: origin + route });
    }
    async function editor() {
      await navigate("/pages/plantillas-asientos.html");
      await until(
        browser,
        "!document.querySelector('#layout-content').hidden && !document.querySelector('#layout-fields').disabled",
      );
    }
    async function draft(name) {
      await browser.evaluate(
        `(()=>{document.querySelector('#layout-list button').click();const name=document.querySelector('#layout-name');name.value=${JSON.stringify(name)};name.dispatchEvent(new Event('input',{bubbles:true}));})()`,
      );
    }
    async function save() {
      await browser.evaluate(
        "document.querySelector('#layout-form').requestSubmit()",
      );
    }
    async function screenshot(name) {
      const { data } = await browser.send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
      });
      await fs.writeFile(path.join(output, name), Buffer.from(data, "base64"));
    }
    await fs.mkdir(output, { recursive: true });
    stage = "publicar viaje real";
    await login("admin");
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
    stage = "administrador desde panel";
    await navigate("/pages/operaciones-cooperativa.html");
    await until(
      browser,
      "!document.querySelector('#operations-content').hidden",
    );
    await browser.evaluate(
      "document.querySelector('a[href=\"/pages/plantillas-asientos.html\"]').focus()",
    );
    await key(browser, "Enter");
    await until(
      browser,
      "document.querySelector('#layout-content') && !document.querySelector('#layout-content').hidden && !document.querySelector('#layout-fields').disabled",
    );
    await draft("Plantilla C09 QA");
    await save();
    await until(
      browser,
      "document.querySelector('#layout-status').textContent.includes('guardada, versión 1')",
    );
    await browser.evaluate(
      "(()=>{const name=document.querySelector('#layout-name');name.value='Plantilla C09 editada';name.dispatchEvent(new Event('input',{bubbles:true}));})()",
    );
    await save();
    await until(
      browser,
      "document.querySelector('#layout-status').textContent.includes('guardada, versión 2')",
    );
    const layout = (await api("/api/v1/seat-layouts")).data.seatLayouts.find(
      (l) => l.name === "Plantilla C09 editada",
    );
    assert.equal(layout.version, 2);
    for (const width of [1280, 360]) {
      await browser.send("Emulation.setDeviceMetricsOverride", {
        width,
        height: 950,
        deviceScaleFactor: 1,
        mobile: false,
      });
      assert.equal(
        await browser.evaluate(
          "document.documentElement.scrollWidth<=innerWidth",
        ),
        true,
      );
      await screenshot("administrador-" + width + ".png");
    }
    checks.push(
      "Administrador: entrada por teclado desde panel, creación y edición v1/v2 con API real, 1280/360 px",
    );
    stage = "borrador recuperable";
    await draft("Borrador recuperable");
    await browser.evaluate("window.c09Offline=true");
    await save();
    await until(
      browser,
      "!document.querySelector('#layout-fields').disabled && document.querySelector('#layout-status').textContent.includes('conexión')",
    );
    assert.equal(
      await browser.evaluate("document.querySelector('#layout-name').value"),
      "Borrador recuperable",
    );
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#layout-content').hidden",
      ),
      false,
    );
    await browser.evaluate("window.c09Offline=false");
    await save();
    await until(
      browser,
      "document.querySelector('#layout-status').textContent.includes('guardada, versión 1')",
    );
    checks.push(
      "Fallo de conexión simulado en auth/me conserva borrador; reintento guarda con API real",
    );
    stage = "cambio de identidad";
    await draft("Borrador privado anterior");
    await browser.evaluate("window.c09Writes=0");
    await login("other");
    await save();
    await until(
      browser,
      "document.querySelector('#layout-content').hidden && document.querySelector('#layout-status').textContent.includes('sesión cambió')",
    );
    assert.equal(
      await browser.evaluate("document.querySelector('#layout-name').value"),
      "",
    );
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#layout-editor').children.length",
      ),
      0,
    );
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#layout-fields').disabled",
      ),
      true,
    );
    assert.equal(await browser.evaluate("window.c09Writes"), 0);
    await browser.evaluate(
      "document.querySelector('#layout-form').dispatchEvent(new Event('submit',{cancelable:true}))",
    );
    assert.equal(await browser.evaluate("window.c09Writes"), 0);
    checks.push(
      "Cambio real a otro administrador de otra cooperativa elimina borrador y evita escritura; finally no reactiva controles",
    );
    stage = "sesión vencida";
    await login("admin");
    await editor();
    await draft("Borrador sesión vencida");
    await browser.evaluate("window.c09Writes=0");
    await api("/api/v1/auth/logout", { method: "POST" });
    await save();
    await until(
      browser,
      "document.querySelector('#layout-content').hidden && !document.querySelector('#layout-login').hidden",
    );
    assert.equal(await browser.evaluate("window.c09Writes"), 0);
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#layout-fields').disabled",
      ),
      true,
    );
    checks.push(
      "Logout real durante edición retira contenido, nombre y permiso de guardado",
    );
    stage = "403 de escritura";
    await login("admin");
    await editor();
    await draft("No autorizada");
    await browser.evaluate("window.c09Deny=true");
    await save();
    await until(
      browser,
      "document.querySelector('#layout-content').hidden && document.querySelector('#layout-status').textContent.includes('permiso')",
    );
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#layout-fields').disabled",
      ),
      true,
    );
    assert.equal(
      await browser.evaluate("document.querySelector('#layout-name').value"),
      "",
    );
    checks.push(
      "403 de escritura simulado revoca interfaz y limpia borrador sin reactivar controles",
    );
    stage = "aislamiento";
    await browser.evaluate("window.c09Deny=false");
    await login("other");
    assert.equal((await api("/api/v1/seat-layouts/" + layout.id)).status, 404);
    assert.equal(
      (
        await api("/api/v1/seat-layouts/" + layout.id, {
          method: "PUT",
          data: { name: "Ajena", decks: layout.decks, expectedVersion: 2 },
        })
      ).status,
      404,
    );
    checks.push(
      "Administrador ajeno recibe 404 al consultar y modificar el diseño",
    );
    stage = "oficinista";
    await login("clerk");
    await navigate("/pages/plantillas-asientos.html");
    await until(browser, "!document.querySelector('#layout-clerk').hidden");
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#layout-content').hidden",
      ),
      true,
    );
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#layout-fields').disabled",
      ),
      true,
    );
    for (const [route, options] of [
      ["/api/v1/seat-layouts", {}],
      ["/api/v1/seat-layouts/" + layout.id, {}],
      [
        "/api/v1/seat-layouts",
        { method: "POST", data: { name: "Prohibida", decks: layout.decks } },
      ],
      [
        "/api/v1/seat-layouts/" + layout.id,
        {
          method: "PUT",
          data: { name: "Prohibida", decks: layout.decks, expectedVersion: 2 },
        },
      ],
    ])
      assert.equal((await api(route, options)).status, 403);
    await screenshot("oficinista-sin-editor.png");
    await browser.evaluate("document.querySelector('#layout-clerk').focus()");
    await key(browser, "Enter");
    await until(
      browser,
      "document.querySelector('#search-section') && !document.querySelector('#search-section').hidden && !document.querySelector('#search-submit').disabled",
    );
    await browser.evaluate(
      "const date=document.querySelector('#day-date');date.value='2030-01-01';date.dispatchEvent(new Event('change',{bubbles:true}));",
    );
    await until(
      browser,
      "document.querySelector('#trip-list button') && document.querySelector('#day-date').value==='2030-01-01'",
    );
    await browser.evaluate(
      "document.querySelector('#trip-list button').click()",
    );
    await until(
      browser,
      "document.querySelectorAll('#seat-list [data-seat-id]').length===42 && !document.querySelector('#seat-list button').disabled",
    );
    await browser.evaluate("document.querySelector('#refresh-seats').focus()");
    await key(browser, "Tab");
    assert.equal(
      await browser.evaluate("Boolean(document.activeElement.dataset.seatId)"),
      true,
    );
    await key(browser, "Enter");
    await until(
      browser,
      "document.querySelector('#seat-list [aria-pressed=true]')",
    );
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#passenger-form').hidden",
      ),
      false,
    );
    await browser.evaluate(
      "document.querySelector('#seat-list button').focus()",
    );
    await key(browser, "Enter");
    await until(
      browser,
      "!document.querySelector('#seat-list [aria-pressed=true]')",
    );
    await browser.evaluate("document.querySelector('#refresh-seats').click()");
    await until(
      browser,
      "!document.querySelector('#refresh-seats').disabled && document.querySelectorAll('#seat-list [data-seat-id]').length===42",
    );
    assert.equal(
      await browser.evaluate(
        "document.querySelectorAll('#layout-form,#layout-editor,[href*=plantillas-asientos]').length",
      ),
      0,
    );
    for (const width of [1280, 360]) {
      await browser.send("Emulation.setDeviceMetricsOverride", {
        width,
        height: 1100,
        deviceScaleFactor: 1,
        mobile: false,
      });
      assert.equal(
        await browser.evaluate(
          "document.documentElement.scrollWidth<=innerWidth",
        ),
        true,
      );
      if (width === 360) {
        await browser.evaluate(
          "Array.from(document.querySelectorAll('#seat-list button')).find(button=>button.style.gridColumnStart==='5').focus()",
        );
        assert.equal(
          await browser.evaluate(
            "document.querySelector('.booking-deck-grid').scrollLeft>0",
          ),
          true,
        );
        await key(browser, "Enter");
        await until(
          browser,
          "document.querySelector('#seat-list [aria-pressed=true]')?.style.gridColumnStart==='5'",
        );
        await browser.evaluate(
          "document.querySelector('#seat-list [aria-pressed=true]').focus()",
        );
        await key(browser, "Enter");
        await until(
          browser,
          "!document.querySelector('#seat-list [aria-pressed=true]')",
        );
      }
      await screenshot("boleteria-" + width + ".png");
    }
    await browser.send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 1100,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await browser.evaluate("document.documentElement.style.zoom='2'");
    assert.equal(
      await browser.evaluate(
        "document.documentElement.scrollWidth<=innerWidth",
      ),
      true,
    );
    await screenshot("boleteria-zoom-200.png");
    checks.push(
      "Oficinista real: GET/POST/PUT de plantillas 403; mapa de 42 asientos, elegir/quitar por teclado y refresco reales; sin configuración; 1280/360 y zoom CSS 200%",
    );
    assert.deepEqual(snapshot(), before);
    checks.push(
      "Edición de plantillas y selección de venta no alteran snapshot ni asientos físicos del bus existente",
    );
    await fs.writeFile(
      path.join(output, "browser-report.json"),
      JSON.stringify(
        {
          result: "passed",
          checks,
          limits: [
            "Sin venta/cobro completo en este recorrido: se verifica el mapa y selección; la suite backend conserva venta en efectivo",
            "Fallo de conexión en auth/me y 403 de escritura simulados expresamente; demás escenarios con API real",
            "Sin lector de pantalla, otros navegadores ni zoom nativo",
            "Mapa/tabla de venta con desplazamiento horizontal interno; asiento de última columna seleccionado por teclado en móvil",
          ],
        },
        null,
        2,
      ) + "\n",
    );
    process.stdout.write("C-09: recorrido completo aprobado.\n");
  } catch (error) {
    throw new Error("C-09 (" + stage + "): " + error.message);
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
