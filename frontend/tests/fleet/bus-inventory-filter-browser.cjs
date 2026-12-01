// C-26: Chrome contra API/PostgreSQL reales y fallos de lectura simulados explícitos.
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const { createRuntime } = require("../../scripts/dev-runtime.cjs");
const { openBrowser } = require("../helpers/browser.cjs");

const output = path.resolve(__dirname, "../../../docs/evidence/CRF-000056");
const credentials = Object.fromEntries(
  ["owner", "empty", "customer"].map((name) => [
    name,
    { email: `${randomUUID()}@qa.invalid`, password: `${randomUUID()}-QA` },
  ]),
);
async function until(browser, expression) {
  for (let attempt = 0; attempt < 150; attempt++) {
    if (await browser.evaluate(expression)) return;
    await delay(50);
  }
  throw new Error(`C-26: no se alcanzó el estado esperado: ${expression}`);
}
async function key(browser, name) {
  for (const type of ["keyDown", "keyUp"])
    await browser.send("Input.dispatchKeyEvent", {
      type,
      key: name,
      code: name === "c" ? "KeyC" : name,
      text: name === "c" ? "c" : undefined,
      windowsVirtualKeyCode: { c: 67, Enter: 13, Tab: 9 }[name],
    });
}
async function main() {
  const runtime = createRuntime({
    project: `transviaje-frontend-qa-c26-${process.pid}`,
    port: "0",
  });
  const checks = [];
  let browser;
  let owned = false;
  try {
    assert.equal(runtime.exists(), false);
    owned = true;
    process.stdout.write("Preparando stack QA exclusivo…\n");
    runtime.compose(["up", "-d", "--build", "--wait", "--wait-timeout", "120"]);
    const seed = `(async()=>{
      const {Pool}=require('pg');const {randomUUID}=require('node:crypto');
      const {createHasher}=require('./src/modules/auth/infrastructure/password-hasher');
      const PgBusRepository=require('./src/modules/fleet/infrastructure/pg-bus.repository');
      const {createBaseSeatLayouts}=require('./src/modules/fleet/infrastructure/seat-layout-bases');
      const {createBusSeatConfiguration}=require('./src/modules/fleet/domain/bus-seat-configuration');
      const pool=new Pool({connectionString:process.env.DATABASE_URL});
      try {
        const coops=(await pool.query("INSERT INTO cooperatives(name,ruc) VALUES('Flota QA propia','9711111111111'),('Flota QA ajena','9722222222222'),('Flota QA vacía','9733333333333') RETURNING id")).rows;
        const groups=[];for(const [i,name] of ['Interprovincial','Cantonal','Interprovincial'].entries()) groups.push((await pool.query("INSERT INTO bus_groups(cooperative_id,name,category) VALUES($1,$2,'LONG_ROUTE') RETURNING id",[coops[i===2?1:0].id,name])).rows[0].id);
        const creds=${JSON.stringify(credentials)};const hasher=await createHasher();
        for(const [name,c,role] of [['owner',0,'COOPERATIVE_ADMIN'],['empty',2,'COOPERATIVE_ADMIN'],['customer',null,'CUSTOMER']]) await pool.query('INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,$3,$4)',[creds[name].email,await hasher.hash(creds[name].password),role,c===null?null:coops[c].id]);
        const layout=createBaseSeatLayouts()[0];const buses=[];
        for(let i=0;i<4;i++) {
          const g=i===1?1:i===3?2:0,c=i===3?1:0;
          const data={plate:'QAQ-005'+i,vin:'C26-VIN-'+i,unitNumber:i+1,bodyworkBrand:'QA ficticia',color:'Blanco',busGroupId:groups[g],seatLayoutId:layout.id,seatLayoutVersion:layout.version};
          buses.push((await new PgBusRepository(pool).create({id:randomUUID(),cooperativeId:coops[c].id,data,configuration:createBusSeatConfiguration(data,layout),photos:[{fileKey:randomUUID(),contentType:'image/png',size:4}]})).id);
        }
        await pool.query("UPDATE buses SET status='INACTIVE' WHERE id=$1",[buses[2]]);
        process.stdout.write(JSON.stringify({groups,buses}));
      } finally { await pool.end(); }
    })().catch(()=>{process.stderr.write('Falló preparación de datos QA C-26');process.exitCode=1;});`;
    const ids = JSON.parse(
      runtime.compose(["exec", "-T", "backend", "node", "-e", seed]),
    );
    const origin =
      "http://" + runtime.compose(["port", "frontend", "8080"]).trim();
    browser = await openBrowser(origin);
    const api = (endpoint, options = {}) =>
      browser.evaluate(`(async()=>{
      const {createApiClient}=await import('/src/api/api-client.js');
      try{return {ok:true,data:await createApiClient().request(${JSON.stringify(endpoint)},${JSON.stringify(options)})};}
      catch(error){return {ok:false,status:error.status,code:error.code};}
    })()`);
    async function login(name) {
      await api("/api/v1/auth/logout", { method: "POST" });
      assert.equal(
        (
          await api("/api/v1/auth/login", {
            method: "POST",
            data: credentials[name],
          })
        ).ok,
        true,
      );
    }
    const navigate = () =>
      browser.send("Page.navigate", { url: origin + "/pages/buses.html" });
    const count = () =>
      browser.evaluate(
        "document.querySelectorAll('#bus-inventory article').length",
      );
    const filter = async (id) => {
      await browser.evaluate(
        `(()=>{const select=document.querySelector('#inventory-group');select.value=${JSON.stringify(id)};select.dispatchEvent(new Event('change',{bubbles:true}));})()`,
      );
    };
    const screenshot = async (name) => {
      const { data } = await browser.send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
      });
      await fs.writeFile(path.join(output, name), Buffer.from(data, "base64"));
    };
    await fs.mkdir(output, { recursive: true });
    await browser.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `
      window.c26Reads=0;window.c26RefreshReply=null;
      const original=window.fetch.bind(window);
      window.fetch=async(input,init)=>{
        const url=new URL(typeof input==='string'?input:input.url,location.href);
        if(url.pathname==='/api/v1/buses') {
          window.c26Reads++;
          if(window.c26RefreshReply) return new Response(JSON.stringify(window.c26RefreshReply),{headers:{'Content-Type':'application/json'}});
        }
        return original(input,init);
      };
    `,
    });
    await login("owner");
    await browser.send("Page.navigate", {
      url: origin + "/pages/operaciones-cooperativa.html",
    });
    await until(
      browser,
      "!document.querySelector('#operations-content').hidden",
    );
    await browser.evaluate(
      "document.querySelector('a[href=\"/pages/buses.html\"]').focus()",
    );
    await key(browser, "Enter");
    await until(
      browser,
      "document.querySelectorAll('#bus-inventory article').length===3",
    );
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#inventory-group').value",
      ),
      "",
    );
    assert.deepEqual(
      await browser.evaluate(
        "Array.from(document.querySelector('#inventory-group').options,o=>o.textContent)",
      ),
      ["Todos", "Cantonal", "Interprovincial"],
    );
    assert.equal((await api("/api/v1/buses/" + ids.buses[3])).status, 404);
    checks.push(
      "API real: tres buses propios, grupos reales y ocultamiento de unidad ajena",
    );
    await browser.evaluate(
      "window.c26Reads=0;document.querySelector('#inventory-group').focus();",
    );
    // Selección nativa por letra inicial; no se simula el evento change.
    await key(browser, "c");
    await until(
      browser,
      `document.querySelector('#inventory-group').value===${JSON.stringify(ids.groups[1])}`,
    );
    assert.equal(await count(), 1);
    await filter(ids.groups[0]);
    assert.equal(await count(), 2);
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#inventory-count').textContent",
      ),
      "2 de 3 buses · Grupo: Interprovincial",
    );
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#bus-inventory').textContent.includes('Inactivo')",
      ),
      true,
    );
    await filter("");
    assert.equal(await count(), 3);
    assert.equal(await browser.evaluate("window.c26Reads"), 0);
    checks.push(
      "Teclado, filtro por grupo, inclusión de inactivos, conteo y Todos sin nuevas lecturas",
    );
    await filter(ids.groups[0]);
    for (const width of [1280, 360]) {
      await browser.send("Emulation.setDeviceMetricsOverride", {
        width,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false,
      });
      assert.equal(
        await browser.evaluate(
          "document.documentElement.scrollWidth<=innerWidth",
        ),
        true,
      );
      await screenshot(`filtro-${width}.png`);
    }
    await browser.send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await browser.evaluate(
      "document.documentElement.style.zoom='2';document.querySelector('#inventory-group').focus();",
    );
    assert.equal(
      await browser.evaluate(
        "document.documentElement.scrollWidth<=innerWidth",
      ),
      true,
    );
    await key(browser, "Tab");
    assert.equal(
      await browser.evaluate(
        "document.activeElement.textContent==='Ver detalle del bus'",
      ),
      true,
    );
    await screenshot("filtro-zoom-200.png");
    await browser.evaluate(
      "document.documentElement.style.zoom='';document.querySelector('#bus-inventory button').click();document.querySelector('.bus-status-confirm .btn-dark').click();",
    );
    await until(
      browser,
      "document.querySelector('#inventory-status').textContent.includes('quedó inactiva')",
    );
    assert.equal(await count(), 2);
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#inventory-group').value",
      ),
      ids.groups[0],
    );
    checks.push(
      "PATCH real: inactivar conserva grupo y actualiza tarjetas; reflujo 360/1280 y zoom 200%",
    );
    await browser.evaluate(
      "document.querySelector('#bus-inventory a').focus()",
    );
    await key(browser, "Enter");
    await until(
      browser,
      "document.querySelector('#inventory-title').textContent.includes('Detalle del bus')",
    );
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#inventory-filters').hidden",
      ),
      true,
    );
    checks.push("Detalle real por teclado conserva navegación y oculta filtro");
    await navigate();
    await until(
      browser,
      "document.querySelectorAll('#bus-inventory article').length===3",
    );
    await filter(ids.groups[0]);
    // Simular solo la lectura de refresco: desaparecen las unidades del grupo seleccionado.
    await browser.evaluate(
      `window.c26RefreshReply={buses:[${JSON.stringify((await api("/api/v1/buses")).data.buses.find((b) => b.id === ids.buses[1]))}]};document.querySelector('#bus-inventory button').click();document.querySelector('.bus-status-confirm .btn-dark').click();`,
    );
    await until(
      browser,
      "document.querySelector('#inventory-status').textContent.includes('quedó activa')",
    );
    assert.equal(await count(), 0);
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#inventory-status').textContent.includes('Elige «Todos»')",
      ),
      true,
    );
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#inventory-group').value",
      ),
      ids.groups[0],
    );
    await filter("");
    assert.equal(await count(), 1);
    checks.push(
      "Refresco simulado: grupo seleccionado sin resultados y recuperación con Todos",
    );
    const injected = await browser.send(
      "Page.addScriptToEvaluateOnNewDocument",
      {
        source:
          "window.fetch=(original=>async(input,init)=>String(input).endsWith('/api/v1/buses')?new Response('{}',{status:503,headers:{'Content-Type':'application/json'}}):original(input,init))(window.fetch.bind(window));",
      },
    );
    await navigate();
    await until(browser, "!document.querySelector('#inventory-retry').hidden");
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#inventory-filters').hidden",
      ),
      true,
    );
    assert.equal(await count(), 0);
    await browser.send("Page.removeScriptToEvaluateOnNewDocument", {
      identifier: injected.identifier,
    });
    await browser.evaluate(
      "document.querySelector('#inventory-retry').click()",
    );
    await until(
      browser,
      "document.querySelectorAll('#bus-inventory article').length===3",
    );
    checks.push(
      "503 simulado: error sin controles/datos y reintento contra API real",
    );
    await login("empty");
    await navigate();
    await until(
      browser,
      "document.querySelector('#inventory-status').textContent.includes('Todavía no hay buses')",
    );
    assert.equal(await count(), 0);
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#inventory-group').disabled",
      ),
      true,
    );
    await screenshot("flota-vacia.png");
    checks.push(
      "Cooperativa vacía real: mensaje específico y selector deshabilitado",
    );
    await login("customer");
    assert.equal((await api("/api/v1/buses")).status, 403);
    await navigate();
    await until(
      browser,
      "document.querySelector('#inventory-status').textContent.includes('Necesitas una sesión')",
    );
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#inventory-filters').hidden",
      ),
      true,
    );
    assert.equal(await count(), 0);
    await api("/api/v1/auth/logout", { method: "POST" });
    await navigate();
    await until(
      browser,
      "document.querySelector('#bus-inventory a')?.textContent==='Iniciar sesión'",
    );
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#inventory-filters').hidden",
      ),
      true,
    );
    checks.push("Rol cliente y sesión cerrada reales: sin filtro ni tarjetas");
    assert.deepEqual(
      browser.outside.filter((source) => source !== "null"),
      [],
    );
    await fs.writeFile(
      path.join(output, "browser-report.json"),
      JSON.stringify(
        {
          result: "passed",
          checks,
          limits: [
            "Sin certificación de lector de pantalla ni otros navegadores",
            "Fotografías ficticias no verificadas visualmente; se comprueba listado y detalle textual",
            "Desaparición de unidades y error 503 usan respuestas simuladas, como se indica",
          ],
        },
        null,
        2,
      ) + "\n",
    );
    process.stdout.write("C-26: recorrido Chrome aprobado.\n");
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
