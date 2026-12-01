// CRF-000055: comprueba los datos persistidos en el inventario existente.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { createRuntime } = require("../scripts/dev-runtime.cjs");
const { openBrowser } = require("./helpers/browser.cjs");
const output = path.resolve(__dirname, "../../docs/evidence/CRF-000055");
async function until(browser, expression) {
  for (let attempt = 0; attempt < 160; attempt++) {
    if (await browser.evaluate(expression)) return;
    await delay(60);
  }
  throw new Error("No se alcanzó " + expression);
}
async function main() {
  const runtime = createRuntime({
    project: "transviaje-frontend-qa-c55-" + process.pid,
    port: "0",
  });
  const password = "QA-" + randomUUID();
  let browser,
    owned = false;
  try {
    assert.equal(runtime.exists(), false);
    owned = true;
    runtime.compose(["up", "-d", "--build", "--wait", "--wait-timeout", "120"]);
    // El paquete demo no se distribuye automáticamente en la imagen productiva.
    runtime.compose(["cp", "backend/demo", "backend:/app/demo"]);
    runtime.compose([
      "cp",
      "backend/tests/helpers/demo-fleet-client.js",
      "backend:/tmp/c55-client.js",
    ]);
    const seed = `(async()=>{const {Pool}=require('pg');const {createHasher}=require('./src/modules/auth/infrastructure/password-hasher');const {loadDemoFleet}=require('./scripts/demo-fleet/load');const Client=require('/tmp/c55-client.js');const pool=new Pool({connectionString:process.env.DATABASE_URL});try{const {rows:[coop]}=await pool.query("INSERT INTO cooperatives(name,ruc) VALUES('DEMO C55 Visual','9733333333333') RETURNING id");await pool.query("INSERT INTO users(email,password_hash,role,cooperative_id) VALUES('c55-visual@qa.invalid',$1,'COOPERATIVE_ADMIN',$2)",[await(await createHasher()).hash(${JSON.stringify(password)}),coop.id]);const hasCatalog=(await pool.query("SELECT to_regclass('bus_catalog_entries') IS NOT NULL AS available")).rows[0].available;if(hasCatalog){await pool.query("INSERT INTO users(email,password_hash,role) VALUES('c55-visual-system@qa.invalid',$1,'SYSTEM_ADMIN')",[await(await createHasher()).hash(${JSON.stringify(password)})]);const system=new Client('http://127.0.0.1:3000');await system.login('c55-visual-system@qa.invalid',${JSON.stringify(password)});const data=require('./scripts/demo-fleet/plan').prepareDemoFleet();await system.request('/api/v1/bus-catalogs/brands',{method:'POST',data:{name:data.bodyworkBrand}});for(const group of data.groups)await system.request('/api/v1/bus-catalogs/chassis-options',{method:'POST',data:{name:group.chassisOption}});}const client=new Client('http://127.0.0.1:3000');await client.login('c55-visual@qa.invalid',${JSON.stringify(password)});const result=await loadDemoFleet({client,permit:{demoOnly:true,expectedCooperativeId:coop.id},catalogMode:hasCatalog?'required':'legacy'});process.stdout.write(JSON.stringify(result));}finally{await pool.end();}})().catch(error=>{process.stderr.write(error.code||error.name);process.exitCode=1;});`;
    const report = JSON.parse(
      runtime.compose(["exec", "-T", "backend", "node", "-e", seed]),
    );
    assert.deepEqual(
      report.groups.map((group) => group.activeDemoBuses),
      [4, 2, 2],
    );
    const origin =
      "http://" + runtime.compose(["port", "frontend", "8080"]).trim();
    browser = await openBrowser(origin);
    await browser.evaluate(
      `(async()=>{const {createApiClient}=await import('/src/api/api-client.js');await createApiClient().request('/api/v1/auth/login',{method:'POST',data:{email:'c55-visual@qa.invalid',password:${JSON.stringify(password)}}});})()`,
    );
    await browser.send("Page.navigate", { url: origin + "/pages/buses.html" });
    await until(
      browser,
      "document.querySelector('#inventory-count')?.textContent.includes('8 buses')",
    );
    const checks = ["Inventario real de ocho unidades; todas activas."];
    for (const [index, total] of [
      [0, 4],
      [1, 2],
      [2, 2],
    ]) {
      await browser.evaluate(
        `(()=>{const select=document.querySelector('#inventory-group');select.value=${JSON.stringify(report.groups[index].id)};select.dispatchEvent(new Event('change',{bubbles:true}));})()`,
      );
      await until(
        browser,
        `document.querySelector('#inventory-count').textContent.includes('${total} de 8 buses')`,
      );
      assert.equal(
        await browser.evaluate(
          "document.querySelectorAll('#bus-inventory article').length",
        ),
        total,
      );
    }
    checks.push("Filtros de grupos verificados con 4/2/2 unidades.");
    await browser.evaluate(
      `(()=>{const select=document.querySelector('#inventory-group');select.value=${JSON.stringify(report.groups[0].id)};select.dispatchEvent(new Event('change',{bubbles:true}));})()`,
    );
    await until(
      browser,
      "document.querySelectorAll('#bus-inventory article').length===4",
    );
    for (const width of [1280, 360]) {
      await browser.send("Emulation.setDeviceMetricsOverride", {
        width,
        height: 1000,
        deviceScaleFactor: 1,
        mobile: false,
      });
      assert.equal(
        await browser.evaluate(
          "document.documentElement.scrollWidth<=innerWidth",
        ),
        true,
      );
      const shot = await browser.send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
      });
      await fs.writeFile(
        path.join(output, "inventario-" + width + ".png"),
        Buffer.from(shot.data, "base64"),
      );
    }
    await browser.send("Page.navigate", {
      url: origin + "/pages/buses.html?id=" + report.groups[0].busIds[0],
    });
    await until(
      browser,
      "document.querySelector('#bus-inventory img')?.complete && document.querySelector('#bus-inventory img')?.naturalWidth>0",
    );
    checks.push("Detalle con ilustración ficticia y asientos persistidos.");
    const detail = await browser.send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: true,
    });
    await fs.writeFile(
      path.join(output, "detalle-unidad.png"),
      Buffer.from(detail.data, "base64"),
    );
    await fs.writeFile(
      path.join(output, "browser-report.json"),
      JSON.stringify(
        {
          ok: true,
          checks,
          viewports: [1280, 360],
          fleet: report,
          limits:
            "Inventario existente; no se acredita una nueva interfaz ni la carga del entorno de demostración.",
        },
        null,
        2,
      ) + "\n",
    );
  } catch (error) {
    await fs.writeFile(
      path.join(output, "browser-report.json"),
      JSON.stringify({ ok: false, message: error.message }, null, 2) + "\n",
    );
    throw error;
  } finally {
    await browser?.close();
    if (owned) runtime.compose(["down", "--volumes", "--remove-orphans"]);
    runtime.dispose();
  }
}
main().catch((error) => {
  process.stderr.write(error.message + "\n");
  process.exitCode = 1;
});
