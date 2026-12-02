// CRF-000053: recorrido real con identidades y datos ficticios en stack efímero.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const { randomUUID } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { createRuntime } = require("../scripts/dev-runtime.cjs");
const { openBrowser } = require("./helpers/browser.cjs");
const output = path.resolve(__dirname, "../../docs/evidence/CRF-000053");
async function until(browser, expression) {
  for (let i = 0; i < 180; i++) {
    if (await browser.evaluate(expression)) return;
    await delay(60);
  }
  throw new Error("No se alcanzó: " + expression);
}
async function enter(browser) {
  for (const type of ["keyDown", "keyUp"])
    await browser.send("Input.dispatchKeyEvent", {
      type,
      key: "Enter",
      code: "Enter",
      windowsVirtualKeyCode: 13,
      nativeVirtualKeyCode: 36,
      text: "\r",
    });
}
async function main() {
  const runtime = createRuntime({
    project: "transviaje-frontend-qa-c53-" + process.pid,
    port: "0",
  });
  const password = "QA-" + randomUUID();
  let admin,
    coop,
    temp,
    owned = false,
    stage = "arranque";
  const checks = [];
  try {
    assert.equal(runtime.exists(), false);
    owned = true;
    process.stdout.write("Preparando stack QA de C-15…\n");
    runtime.compose(["up", "-d", "--build", "--wait", "--wait-timeout", "120"]);
    stage = "datos ficticios";
    const seed = `(async()=>{const {Pool}=require('pg');const {createHasher}=require('./src/modules/auth/infrastructure/password-hasher');const pool=new Pool({connectionString:process.env.DATABASE_URL});try{const hash=await(await createHasher()).hash(${JSON.stringify(password)});const {rows:[c]}=await pool.query("INSERT INTO cooperatives(name,ruc) VALUES('Cooperativa C15 QA','9711111111111') RETURNING id");await pool.query("INSERT INTO bus_groups(cooperative_id,name,category) VALUES($1,'Grupo C15 QA','LONG_ROUTE')",[c.id]);await pool.query("INSERT INTO users(email,password_hash,role,cooperative_id) VALUES('admin@c15.invalid',$1,'SYSTEM_ADMIN',null),('coop@c15.invalid',$1,'COOPERATIVE_ADMIN',$2)",[hash,c.id]);}finally{await pool.end();}})().catch(e=>{process.stderr.write(e.code||e.name);process.exitCode=1;});`;
    runtime.compose(["exec", "-T", "backend", "node", "-e", seed]);
    const origin =
      "http://" + runtime.compose(["port", "frontend", "8080"]).trim();
    admin = await openBrowser(origin);
    coop = await openBrowser(origin);
    const api = (browser, route, options = {}) =>
      browser.evaluate(
        `(async()=>{const {createApiClient}=await import('/src/api/api-client.js');try{return {ok:true,data:await createApiClient().request(${JSON.stringify(route)},${JSON.stringify(options)})};}catch(e){return {ok:false,status:e.status,code:e.code};}})()`,
      );
    assert.equal(
      (
        await api(admin, "/api/v1/auth/login", {
          method: "POST",
          data: { email: "admin@c15.invalid", password },
        })
      ).ok,
      true,
    );
    await admin.send("Page.navigate", {
      url: origin + "/pages/catalogos-buses.html",
    });
    await until(
      admin,
      "document.querySelector('#catalog-form') && !document.querySelector('#catalog-form').hidden && !document.querySelector('fieldset').disabled",
    );
    stage = "crear editar y desactivar";
    await admin.evaluate(
      "document.querySelector('#catalog-name').value='Marca QA';document.querySelector('#catalog-name').focus()",
    );
    await enter(admin);
    await until(
      admin,
      "document.querySelector('#catalog-list').textContent.includes('Marca QA') && !document.querySelector('fieldset').disabled",
    );
    await admin.evaluate(
      "[...document.querySelectorAll('#catalog-list button')].find(b=>b.textContent==='Editar').click();document.querySelector('#catalog-name').value='Marca C15 QA';document.querySelector('#catalog-name').focus()",
    );
    await enter(admin);
    await until(
      admin,
      "document.querySelector('#catalog-list').textContent.includes('Marca C15 QA') && !document.querySelector('fieldset').disabled",
    );
    await admin.evaluate(
      "[...document.querySelectorAll('#catalog-list button')].find(b=>b.textContent==='Desactivar').click()",
    );
    await until(
      admin,
      "document.querySelector('#catalog-list').textContent.includes('Inactiva') && !document.querySelector('fieldset').disabled",
    );
    await admin.evaluate(
      "[...document.querySelectorAll('#catalog-list button')].find(b=>b.textContent==='Reactivar').click()",
    );
    await until(
      admin,
      "document.querySelector('#catalog-list').textContent.includes('Activa') && !document.querySelector('fieldset').disabled",
    );
    await admin.evaluate(
      "document.querySelector('#catalog-kind').value='chassis-options';document.querySelector('#catalog-kind').dispatchEvent(new Event('change',{bubbles:true}))",
    );
    await until(
      admin,
      "!document.querySelector('fieldset').disabled && document.querySelector('#catalog-list').textContent.includes('Todavía')",
    );
    await admin.evaluate(
      "document.querySelector('#catalog-name').value='Modelo C15 QA';document.querySelector('#catalog-name').focus()",
    );
    await enter(admin);
    await until(
      admin,
      "document.querySelector('#catalog-list').textContent.includes('Modelo C15 QA') && !document.querySelector('fieldset').disabled",
    );
    checks.push(
      "Creación por Enter, edición, desactivación y reactivación en Administración General.",
    );
    await fs.mkdir(output, { recursive: true });
    for (const width of [1280, 360]) {
      await admin.send("Emulation.setDeviceMetricsOverride", {
        width,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false,
      });
      assert.equal(
        await admin.evaluate(
          "document.documentElement.scrollWidth<=innerWidth",
        ),
        true,
      );
      const shot = await admin.send("Page.captureScreenshot", {
        format: "png",
      });
      await fs.writeFile(
        path.join(output, "admin-" + width + ".png"),
        Buffer.from(shot.data, "base64"),
      );
    }
    // Comprueba recuperación ante duplicado sin borrar lo escrito.
    await admin.evaluate(
      "document.querySelector('#catalog-name').value='Modelo C15 QA';document.querySelector('#catalog-name').focus()",
    );
    await enter(admin);
    await until(
      admin,
      "document.querySelector('#catalog-status').textContent.includes('Ya existe') && !document.querySelector('fieldset').disabled",
    );
    assert.equal(
      await admin.evaluate("document.querySelector('#catalog-name').value"),
      "Modelo C15 QA",
    );
    await admin.evaluate("document.querySelector('#catalog-kind').focus()");
    await admin.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "Tab",
      code: "Tab",
      windowsVirtualKeyCode: 9,
    });
    await admin.send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "Tab",
      code: "Tab",
      windowsVirtualKeyCode: 9,
    });
    assert.equal(
      await admin.evaluate("document.activeElement.id"),
      "catalog-name",
    );
    checks.push(
      "Error de duplicado conserva el nombre; navegación de catálogo a nombre por Tab.",
    );
    stage = "alta con selectores";
    assert.equal(
      (
        await api(coop, "/api/v1/auth/login", {
          method: "POST",
          data: { email: "coop@c15.invalid", password },
        })
      ).ok,
      true,
    );
    await coop.send("Page.navigate", {
      url: origin + "/pages/registrar-bus.html",
    });
    await until(
      coop,
      "document.querySelector('#bus-fields') && !document.querySelector('#bus-fields').disabled",
    );
    assert.deepEqual(
      await coop.evaluate(
        "[document.querySelector('#bodyworkBrand').tagName,document.querySelector('#chassisOptionId').tagName]",
      ),
      ["SELECT", "SELECT"],
    );
    const fill = async (plate) => {
      await coop.evaluate(
        `(()=>{const f=document.querySelector('#bus-form');for(const [name,value] of Object.entries({plate:${JSON.stringify(plate)},vin:${JSON.stringify("VIN-" + plate)},unitNumber:${JSON.stringify(plate === "ABC-1234" ? "1" : "2")},color:'Blanco'}))f.elements[name].value=value;for(const name of ['bodyworkBrand','chassisOptionId','busGroupId','seatLayoutId']){f.elements[name].selectedIndex=1;f.elements[name].dispatchEvent(new Event('change',{bubbles:true}));}})()`,
      );
      const { root } = await coop.send("DOM.getDocument");
      const { nodeId } = await coop.send("DOM.querySelector", {
        nodeId: root.nodeId,
        selector: "input[name=photos]",
      });
      await coop.send("DOM.setFileInputFiles", {
        nodeId,
        files: [path.join(temp, "qa.png")],
      });
    };
    temp = await fs.mkdtemp(path.join(os.tmpdir(), "c15-photo-"));
    const png = runtime.compose([
      "exec",
      "-T",
      "backend",
      "node",
      "-e",
      "require('sharp')({create:{width:8,height:8,channels:3,background:'#6647f0'}}).png().toBuffer().then(p=>process.stdout.write(p.toString('base64')))",
    ]);
    await fs.writeFile(path.join(temp, "qa.png"), Buffer.from(png, "base64"));
    await fill("ABC-1234");
    await coop.evaluate(
      "document.querySelector('button[type=submit]').focus()",
    );
    await enter(coop);
    await until(
      coop,
      "document.querySelector('#bus-form-status').textContent.includes('registrado:')",
    );
    const buses = await api(coop, "/api/v1/buses");
    assert.equal(buses.ok, true);
    const busId = buses.data.buses[0].id;
    let details = await api(coop, "/api/v1/buses/" + busId);
    assert.equal(details.data.bus.chassisOption, "Modelo C15 QA");
    checks.push(
      "Alta real con marca/modelo seleccionados, VIN independiente, foto y asientos.",
    );
    stage = "rechazo de selección desactivada";
    await coop.send("Page.navigate", {
      url: origin + "/pages/registrar-bus.html",
    });
    await until(
      coop,
      "document.querySelector('#bus-fields') && !document.querySelector('#bus-fields').disabled",
    );
    await fill("XYZ-1234");
    const chassis = (await api(admin, "/api/v1/bus-catalogs/chassis-options"))
      .data.entries[0];
    assert.equal(
      (
        await api(admin, "/api/v1/bus-catalogs/chassis-options/" + chassis.id, {
          method: "PATCH",
          data: { name: "Modelo renombrado", status: "INACTIVE" },
        })
      ).ok,
      true,
    );
    await coop.evaluate(
      "document.querySelector('button[type=submit]').focus()",
    );
    await enter(coop);
    await until(
      coop,
      "document.querySelector('#bus-form-status').textContent.includes('ya no está activo')",
    );
    assert.equal(
      await coop.evaluate(
        "document.querySelector('#vin').value==='VIN-XYZ-1234' && document.querySelector('#photos').files.length===1",
      ),
      true,
    );
    await coop.evaluate(
      "document.querySelector('#reload-bus-catalogs').click()",
    );
    await until(
      coop,
      "document.querySelector('#chassisOptionId').options.length===1",
    );
    assert.equal(
      await coop.evaluate(
        "document.querySelector('#vin').value==='VIN-XYZ-1234' && document.querySelector('#photos').files.length===1",
      ),
      true,
    );
    details = await api(coop, "/api/v1/buses/" + busId);
    assert.equal(details.data.bus.chassisOption, "Modelo C15 QA");
    assert.equal((await api(coop, "/api/v1/buses")).data.buses.length, 1);
    checks.push(
      "API rechaza selección desactivada sin nuevo bus; actualizar conserva VIN/foto; bus anterior mantiene modelo histórico.",
    );
    for (const width of [1280, 360]) {
      await coop.send("Emulation.setDeviceMetricsOverride", {
        width,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false,
      });
      assert.equal(
        await coop.evaluate("document.documentElement.scrollWidth<=innerWidth"),
        true,
      );
      const shot = await coop.send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
      });
      await fs.writeFile(
        path.join(output, "form-" + width + ".png"),
        Buffer.from(shot.data, "base64"),
      );
    }
    await coop.evaluate("document.body.style.zoom='200%'");
    assert.equal(
      await coop.evaluate(
        "!!document.querySelector('#reload-bus-catalogs') && getComputedStyle(document.querySelector('#reload-bus-catalogs')).display!=='none'",
      ),
      true,
    );
    await fs.writeFile(
      path.join(output, "browser-report.json"),
      JSON.stringify(
        {
          ok: true,
          checks,
          viewports: [1280, 360],
          zoom: "CSS 200%",
          limits: "Sin lector de pantalla ni zoom nativo; Chrome headless.",
        },
        null,
        2,
      ) + "\n",
    );
    process.stdout.write("Recorrido C-15 aprobado.\n");
  } catch (error) {
    await fs.mkdir(output, { recursive: true });
    await fs.writeFile(
      path.join(output, "browser-report.json"),
      JSON.stringify(
        { ok: false, stage, message: error.message, checks },
        null,
        2,
      ) + "\n",
    );
    throw error;
  } finally {
    await admin?.close();
    await coop?.close();
    if (temp) await fs.rm(temp, { recursive: true, force: true });
    if (owned) runtime.compose(["down", "--volumes", "--remove-orphans"]);
    runtime.dispose();
  }
}
main().catch((error) => {
  process.stderr.write(error.message + "\n");
  process.exitCode = 1;
});
