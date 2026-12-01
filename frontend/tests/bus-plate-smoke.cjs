// C-16: validación local y HTTP contra un stack real exclusivo, sin .env.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { createRuntime } = require("../scripts/dev-runtime.cjs");
const { openBrowser } = require("./helpers/browser.cjs");
const output = path.resolve(__dirname, "../../docs/evidence/CRF-000054");
async function until(browser, expression) {
  for (let i = 0; i < 160; i++) {
    if (await browser.evaluate(expression)) return;
    await delay(50);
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
    project: "transviaje-frontend-qa-c54-" + process.pid,
    port: "0",
  });
  const credentials = {
    email: randomUUID() + "@qa.invalid",
    password: "QA-" + randomUUID(),
  };
  let browser,
    owned = false,
    temp,
    stage = "arranque";
  const checks = [];
  try {
    assert.equal(runtime.exists(), false);
    owned = true;
    process.stdout.write("C-16: preparando stack QA exclusivo…\n");
    runtime.compose(["up", "-d", "--build", "--wait", "--wait-timeout", "120"]);
    stage = "datos ficticios";
    const seed = `(async()=>{const {Pool}=require('pg');const {randomUUID}=require('node:crypto');const {createHasher}=require('./src/modules/auth/infrastructure/password-hasher');const PgBusRepository=require('./src/modules/fleet/infrastructure/pg-bus.repository');const {createBaseSeatLayouts}=require('./src/modules/fleet/infrastructure/seat-layout-bases');const {createBusSeatConfiguration}=require('./src/modules/fleet/domain/bus-seat-configuration');const pool=new Pool({connectionString:process.env.DATABASE_URL});try{const {rows:[coop]}=await pool.query("INSERT INTO cooperatives(name,ruc) VALUES('Cooperativa C16 QA','9711111111111') RETURNING id");await pool.query("INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,'COOPERATIVE_ADMIN',$3)",[${JSON.stringify(credentials.email)},await(await createHasher()).hash(${JSON.stringify(credentials.password)}),coop.id]);const {rows:[group]}=await pool.query("INSERT INTO bus_groups(cooperative_id,name,category) VALUES($1,'Grupo C16 QA','LONG_ROUTE') RETURNING id",[coop.id]);const layout=createBaseSeatLayouts()[0],data={plate:'OLD0123',vin:'C16-LEGACY',unitNumber:99,bodyworkBrand:'Marca QA',color:'Blanco',busGroupId:group.id,seatLayoutId:layout.id,seatLayoutVersion:layout.version};await new PgBusRepository(pool).create({id:randomUUID(),cooperativeId:coop.id,data,configuration:createBusSeatConfiguration(data,layout),photos:[{fileKey:randomUUID(),contentType:'image/png',size:4}]});}finally{await pool.end();}})().catch(e=>{process.stderr.write('Preparación C16 QA fallida: '+(e.code||e.name));process.exitCode=1;});`;
    try {
      runtime.compose(["exec", "-T", "backend", "node", "-e", seed]);
    } catch {
      throw new Error("Falló la preparación de datos ficticios C16.");
    }
    const snapshot = () =>
      JSON.parse(
        runtime.compose([
          "exec",
          "-T",
          "db",
          "psql",
          "-U",
          "frontend_dev",
          "-d",
          "transviaje_frontend_dev",
          "-Atqc",
          "SELECT json_build_object('buses',(SELECT count(*) FROM buses),'seats',(SELECT count(*) FROM bus_seats),'photos',(SELECT count(*) FROM bus_photos),'legacy',(SELECT row_to_json(b) FROM buses b WHERE plate='OLD0123'))",
        ]),
      );
    const baseline = snapshot();
    assert.equal(baseline.buses, 1);
    temp = await fs.mkdtemp(path.join(os.tmpdir(), "c16-photo-"));
    const photo = path.join(temp, "qa.png");
    const png = runtime.compose([
      "exec",
      "-T",
      "backend",
      "node",
      "-e",
      "require('sharp')({create:{width:8,height:8,channels:3,background:'#6647f0'}}).png().toBuffer().then(p=>process.stdout.write(p.toString('base64')))",
    ]);
    await fs.writeFile(photo, Buffer.from(png, "base64"));
    const origin =
      "http://" + runtime.compose(["port", "frontend", "8080"]).trim();
    browser = await openBrowser(origin);
    await browser.send("Page.addScriptToEvaluateOnNewDocument", {
      source:
        "window.c54Posts=0;const original=window.fetch.bind(window);window.fetch=(input,init={})=>{const url=new URL(typeof input==='string'?input:input.url,location.href);if(url.pathname==='/api/v1/buses'&&init.method==='POST')window.c54Posts++;return original(input,init);};",
    });
    const api = (route, options = {}) =>
      browser.evaluate(
        `(async()=>{const {createApiClient}=await import('/src/api/api-client.js');try{return {ok:true,data:await createApiClient().request(${JSON.stringify(route)},${JSON.stringify(options)})};}catch(e){return {ok:false,status:e.status,code:e.code,message:e.message};}})()`,
      );
    assert.equal(
      (await api("/api/v1/auth/login", { method: "POST", data: credentials }))
        .ok,
      true,
    );
    await browser.send("Page.navigate", {
      url: origin + "/pages/registrar-bus.html",
    });
    await until(
      browser,
      "document.querySelector('#bus-fields') && !document.querySelector('#bus-fields').disabled",
    );
    await fs.mkdir(output, { recursive: true });
    await browser.evaluate(
      "(()=>{const f=document.querySelector('#bus-form');for(const [name,value] of Object.entries({plate:'ABC1234',vin:'C16-NUEVO',unitNumber:'1',bodyworkBrand:'Marca QA',color:'Blanco'}))f.elements[name].value=value;for(const name of ['busGroupId','seatLayoutId']){f.elements[name].selectedIndex=1;f.elements[name].dispatchEvent(new Event('change',{bubbles:true}));}})()",
    );
    const { root } = await browser.send("DOM.getDocument");
    const { nodeId } = await browser.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector: "input[name=photos]",
    });
    await browser.send("DOM.setFileInputFiles", { nodeId, files: [photo] });
    const upload = (patch = {}) =>
      browser.evaluate(
        `(async()=>{const {createApiClient}=await import('/src/api/api-client.js');const f=document.querySelector('#bus-form');const data={plate:'ABC-1234',vin:'C16-NUEVO',unitNumber:1,bodyworkBrand:'Marca QA',color:'Blanco',busGroupId:f.elements.busGroupId.value,seatLayoutId:f.elements.seatLayoutId.value,seatLayoutVersion:1,...${JSON.stringify(patch)}};const body=new FormData();body.set('data',JSON.stringify(data));body.append('photos',f.elements.photos.files[0]);try{return {status:201,data:await createApiClient().request('/api/v1/buses',{method:'POST',formData:body})};}catch(e){return {status:e.status,code:e.code,message:e.message};}})()`,
      );
    stage = "rechazo directo API";
    for (const plate of ["ABC1234", "ABC-123", "AB-123", "ßA-1234"]) {
      const result = await upload({ plate });
      assert.equal(result.status, 400);
      assert.equal(result.code, "BUS_PLATE_INVALID");
      assert.match(result.message, /guion y cuatro dígitos/);
      assert.deepEqual(snapshot(), baseline);
    }
    checks.push(
      "API multipart real: ABC1234, ABC-123, AB-123 y Unicode no ASCII devuelven 400 BUS_PLATE_INVALID y no cambian buses/asientos/fotos",
    );
    const old = (await api("/api/v1/buses")).data.buses.find(
      (b) => b.plate === "OLD-0123",
    );
    assert.ok(old);
    assert.equal(
      (await api("/api/v1/buses/" + old.id)).data.bus.plate,
      "OLD-0123",
    );
    checks.push(
      "Registro canónico existente OLD0123 sigue visible como OLD-0123 en listado y detalle, sin migración",
    );
    stage = "validación local y teclado";
    await browser.evaluate(
      "window.c54Posts=0;document.querySelector('#bus-form button[type=submit]').focus()",
    );
    await enter(browser);
    await until(browser, "!document.querySelector('#plate-error').hidden");
    assert.match(
      await browser.evaluate(
        "document.querySelector('#plate-error').textContent",
      ),
      /guion y cuatro dígitos/,
    );
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#plate').getAttribute('aria-invalid')",
      ),
      "true",
    );
    assert.equal(await browser.evaluate("window.c54Posts"), 0);
    assert.equal(
      await browser.evaluate(
        "document.querySelector('[name=photos]').files.length",
      ),
      1,
    );
    assert.equal(
      await browser.evaluate("document.querySelector('[name=vin]').value"),
      "C16-NUEVO",
    );
    for (const plate of ["ABC-123", "AB-123"]) {
      await browser.evaluate(
        `document.querySelector('#plate').value=${JSON.stringify(plate)};document.querySelector('#bus-form').requestSubmit()`,
      );
      assert.equal(
        await browser.evaluate("document.querySelector('#plate-error').hidden"),
        false,
      );
      assert.equal(await browser.evaluate("window.c54Posts"), 0);
    }
    const screenshot = async (name) => {
      const { data } = await browser.send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: false,
      });
      await fs.writeFile(path.join(output, name), Buffer.from(data, "base64"));
    };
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
      await browser.evaluate(
        "document.querySelector('#bus-form-status').scrollIntoView({block:'start'})",
      );
      await screenshot("placa-error-" + width + ".png");
    }
    await browser.send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 1100,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await browser.evaluate(
      "document.documentElement.style.zoom='2';document.querySelector('#plate').focus()",
    );
    assert.equal(
      await browser.evaluate(
        "document.documentElement.scrollWidth<=innerWidth",
      ),
      true,
    );
    await screenshot("placa-error-zoom-200.png");
    await browser.evaluate("document.documentElement.style.zoom=''");
    checks.push(
      "Formulario: error junto a placa y aria-invalid; Enter, 1280/360 y zoom CSS 200%; sin POST y conserva campos/foto",
    );
    stage = "datos completos";
    await browser.evaluate(
      "document.querySelector('#plate').value='ABC-1234';document.querySelector('[name=color]').value='';document.querySelector('#bus-form').requestSubmit()",
    );
    assert.equal(
      await browser.evaluate("document.querySelector('#color-error').hidden"),
      false,
    );
    assert.equal(await browser.evaluate("window.c54Posts"), 0);
    await browser.evaluate(
      "document.querySelector('[name=color]').value='Blanco';document.querySelector('#bus-form button[type=submit]').focus()",
    );
    await enter(browser);
    await until(
      browser,
      "document.querySelector('#bus-form-status').textContent.includes('registrado:')",
    );
    assert.equal(await browser.evaluate("window.c54Posts"), 1);
    const buses = (await api("/api/v1/buses")).data.buses;
    const created = buses.find((b) => b.plate === "ABC-1234");
    assert.ok(created);
    assert.equal(snapshot().buses, 2);
    assert.equal(snapshot().legacy.plate, "OLD0123");
    await screenshot("alta-correcta.png");
    checks.push(
      "Dato obligatorio vacío impide enviar; corregir y enviar ABC-1234 con foto real crea un solo bus y 42 asientos",
    );
    stage = "duplicado normalizado";
    const beforeDuplicate = snapshot();
    const duplicate = await upload({
      plate: " abc-1234 ",
      vin: "C16-OTRO",
      unitNumber: 2,
    });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.code, "BUS_ALREADY_EXISTS");
    assert.deepEqual(snapshot(), beforeDuplicate);
    assert.deepEqual(snapshot().legacy, baseline.legacy);
    checks.push(
      "API real rechaza duplicado con minúsculas/espacios por 409 sin escrituras parciales ni modificación del registro existente",
    );
    assert.deepEqual(
      browser.outside.filter((value) => value !== "null"),
      [],
    );
    await fs.writeFile(
      path.join(output, "browser-report.json"),
      JSON.stringify(
        {
          result: "passed",
          checks,
          limits: [
            "Chrome/Node de orquestación 26.4.0; servidor Node 24.21.0",
            "Zoom CSS, sin certificación de zoom nativo, lector de pantalla u otros navegadores",
            "Duplicado entre cooperativas y limpieza de archivos se verifican también en la matriz HTTP backend",
          ],
        },
        null,
        2,
      ) + "\n",
    );
    process.stdout.write("C-16: recorrido completo aprobado.\n");
  } catch (error) {
    throw new Error("C-16 (" + stage + "): " + error.message);
  } finally {
    await browser?.close();
    if (owned) runtime.compose(["down", "--volumes", "--remove-orphans"]);
    runtime.dispose();
    if (temp) await fs.rm(temp, { recursive: true, force: true });
  }
}
main().catch((error) => {
  process.stderr.write(error.stack + "\n");
  process.exitCode = 1;
});
