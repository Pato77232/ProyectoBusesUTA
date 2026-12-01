// C-07: navegador real contra stack y datos QA exclusivos, sin .env.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { createRuntime } = require("../scripts/dev-runtime.cjs");
const { openBrowser } = require("./helpers/browser.cjs");
async function main() {
  const runtime = createRuntime({
    project: `transviaje-frontend-qa-seat-types-${process.pid}`,
    port: "0",
  });
  const output = path.resolve(
    process.env.QA_OUTPUT_DIR || "docs/evidence/CRF-000050",
  );
  const email = `${randomUUID()}@qa.invalid`,
    password = `QA-${randomUUID()}`;
  let browser;
  try {
    runtime.compose(["up", "-d", "--build", "--wait", "--wait-timeout", "120"]);
    const seed = `(async()=>{const {Pool}=require('pg');const {createHasher}=require('./src/modules/auth/infrastructure/password-hasher');const pool=new Pool({connectionString:process.env.DATABASE_URL});try{const {rows:[coop]}=await pool.query("INSERT INTO cooperatives(name,ruc) VALUES('Cooperativa QA C07','1234567890123') RETURNING id");await pool.query("INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,'COOPERATIVE_ADMIN',$3)",[${JSON.stringify(email)},await(await createHasher()).hash(${JSON.stringify(password)}),coop.id]);await pool.query("INSERT INTO bus_groups(cooperative_id,name,category) VALUES($1,'Grupo QA','LONG_ROUTE')",[coop.id]);}finally{await pool.end();}})().catch(()=>{process.stderr.write('Preparación QA fallida');process.exitCode=1;});`;
    runtime.compose(["exec", "-T", "backend", "node", "-e", seed]);
    const origin =
      "http://" + runtime.compose(["port", "frontend", "8080"]).trim();
    browser = await openBrowser(origin);
    async function wait(expression) {
      for (let i = 0; i < 160; i++) {
        if (await browser.evaluate(expression)) return;
        await delay(50);
      }
      throw new Error("Estado QA no alcanzado: " + expression);
    }
    async function navigate(route, ready) {
      await browser.send("Page.navigate", { url: origin + route });
      await wait(ready);
    }
    await browser.evaluate(
      `(async()=>{const {createApiClient}=await import('/src/api/api-client.js');await createApiClient().request('/api/v1/auth/login',{method:'POST',data:{email:${JSON.stringify(email)},password:${JSON.stringify(password)}}});})()`,
    );
    await navigate(
      "/pages/tipos-asiento.html",
      `document.querySelector('#type-fields') && !document.querySelector('#type-fields').disabled && document.querySelectorAll('#type-list article').length===2`,
    );
    await browser.evaluate(
      `(()=>{const f=document.querySelector('#type-form');f.elements.name.value='Ejecutivo QA';f.elements.color.value='#12abef';f.elements.pricingCategory.value='VIP';f.requestSubmit();})()`,
    );
    await wait(
      `document.querySelectorAll('#type-list article').length===3 && !document.querySelector('#type-fields').disabled`,
    );
    assert.equal(
      await browser.evaluate(
        `document.querySelector('#type-list').textContent.includes('Ejecutivo QA')`,
      ),
      true,
    );
    await fs.mkdir(output, { recursive: true });
    for (const width of [360, 1280]) {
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
      const { data } = await browser.send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
      });
      await fs.writeFile(
        path.join(output, `catalogo-${width}.png`),
        Buffer.from(data, "base64"),
      );
    }
    await browser.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "Tab",
      code: "Tab",
      windowsVirtualKeyCode: 9,
    });
    await browser.send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "Tab",
      code: "Tab",
      windowsVirtualKeyCode: 9,
    });
    assert.equal(
      await browser.evaluate("document.activeElement!==document.body"),
      true,
    );
    await navigate(
      "/pages/registrar-bus.html",
      `document.querySelector('#bus-fields') && !document.querySelector('#bus-fields').disabled`,
    );
    await browser.evaluate(
      `(()=>{const f=document.querySelector('#bus-form');f.elements.seatLayoutId.selectedIndex=1;f.elements.seatLayoutId.dispatchEvent(new Event('change'));})()`,
    );
    await wait(
      `document.querySelectorAll('#type-assignments [data-seat-key]').length===42`,
    );
    // Selección por piso, varios pisos y limpieza al cambiar de plantilla.
    await browser.evaluate(
      `(()=>{const f=document.querySelector('#bus-form');f.elements.seatLayoutId.selectedIndex=2;f.elements.seatLayoutId.dispatchEvent(new Event('change'));document.querySelector('#select-deck-2').click();document.querySelector('#select-deck-1').click();})()`,
    );
    assert.equal(
      await browser.evaluate(
        `document.querySelectorAll('.seat-batch-seat[aria-pressed="true"]').length`,
      ),
      60,
    );
    await browser.evaluate(
      `(()=>{const f=document.querySelector('#bus-form');f.elements.seatLayoutId.selectedIndex=1;f.elements.seatLayoutId.dispatchEvent(new Event('change'));document.querySelector('.seat-batch-seat').focus();})()`,
    );
    await browser.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: " ",
      code: "Space",
      windowsVirtualKeyCode: 32,
    });
    await browser.send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: " ",
      code: "Space",
      windowsVirtualKeyCode: 32,
    });
    assert.equal(
      await browser.evaluate(
        `document.querySelector('.seat-batch-seat').getAttribute('aria-pressed')`,
      ),
      "true",
    );
    await browser.evaluate(
      `document.querySelector('#clear-seat-selection').click()`,
    );
    const chosen = await browser.evaluate(
      `(async()=>{const {createApiClient}=await import('/src/api/api-client.js');return (await createApiClient().request('/api/v1/seat-types')).seatTypes.find(t=>t.name==='Ejecutivo QA');})()`,
    );
    await browser.evaluate(
      `(()=>{const seats=document.querySelectorAll('.seat-batch-seat');seats[0].click();seats[1].click();document.querySelector('#batch-seat-type').value=${JSON.stringify(chosen.id)};document.querySelector('#apply-seat-type').click();})()`,
    );
    assert.equal(
      await browser.evaluate(
        `getComputedStyle(document.querySelector('.seat-batch-seat .seat-type-swatch')).backgroundColor`,
      ),
      "rgb(18, 171, 239)",
    );
    assert.equal(
      await browser.evaluate(
        `document.querySelectorAll('.seat-batch-seat[aria-pressed="true"]').length`,
      ),
      2,
    );
    await browser.evaluate(
      `document.querySelector('#clear-seat-selection').click();document.querySelector('.seat-batch-seat').click();document.querySelector('#exclude-selected-seats').click();`,
    );
    assert.equal(
      await browser.evaluate(
        `document.querySelector('.seat-batch-seat').dataset.offered`,
      ),
      "false",
    );
    assert.equal(
      await browser.evaluate(
        `document.querySelectorAll('.seat-batch-seat')[1].dataset.offered`,
      ),
      "true",
    );
    await browser.evaluate(
      `document.querySelector('#mark-selected-accessible').closest('details').open=true;document.querySelector('#mark-selected-accessible').click()`,
    );
    assert.equal(
      await browser.evaluate(
        `document.querySelector('.seat-batch-seat').dataset.accessible`,
      ),
      "true",
    );
    await browser.evaluate(
      `document.querySelector('#apply-seat-type').click()`,
    );
    assert.equal(
      await browser.evaluate(
        `document.querySelector('#seat-batch-feedback').textContent.includes('accesible')`,
      ),
      true,
    );
    await browser.evaluate(
      `document.querySelector('#unmark-selected-accessible').click();document.querySelector('#mark-selected-accessible').closest('details').open=false`,
    );
    await browser.evaluate(
      `document.querySelector('#offer-selected-seats').click();`,
    );
    assert.equal(
      await browser.evaluate(
        `document.querySelector('.seat-batch-seat').dataset.offered`,
      ),
      "true",
    );
    await browser.evaluate(
      `document.querySelector('#exclude-selected-seats').click();document.querySelector('#clear-seat-selection').click();`,
    );
    assert.equal(
      await browser.evaluate(
        `document.querySelector('#apply-seat-type').disabled`,
      ),
      true,
    );
    await browser.evaluate(
      `document.querySelector('#reload-seat-types').click()`,
    );
    await wait(`!document.querySelector('#reload-seat-types').disabled`);
    assert.equal(
      await browser.evaluate(
        `document.querySelector('.seat-batch-seat').dataset.offered`,
      ),
      "false",
    );
    await browser.evaluate(
      `document.querySelectorAll('.seat-batch-seat')[1].click();document.querySelectorAll('.seat-batch-seat')[2].click()`,
    );
    for (const width of [360, 1280]) {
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
      const { data } = await browser.send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
      });
      await fs.writeFile(
        path.join(output, `editor-${width}.png`),
        Buffer.from(data, "base64"),
      );
    }
    await browser.evaluate(
      `(async()=>{const f=document.querySelector('#bus-form');const fields={plate:'QAA-0001',vin:'VIN-C07-QA',unitNumber:'1',bodyworkBrand:'Prueba',color:'Azul'};for(const [name,value]of Object.entries(fields))f.elements[name].value=value;f.elements.busGroupId.selectedIndex=1;const canvas=document.createElement('canvas');canvas.width=4;canvas.height=4;const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));const files=new DataTransfer();files.items.add(new File([blob],'qa.png',{type:'image/png'}));f.elements.photos.files=files.files;f.elements.photos.dispatchEvent(new Event('change'));f.requestSubmit();})()`,
    );
    await wait(
      `document.querySelector('#bus-form-status').textContent.includes('registrado:')`,
    );
    const result = await browser.evaluate(
      `(async()=>{const {createApiClient}=await import('/src/api/api-client.js');const api=createApiClient();const {buses}=await api.request('/api/v1/buses');return (await api.request('/api/v1/buses/'+buses[0].id)).bus;})()`,
    );
    assert.equal(result.seats[0].seatType.name, "Ejecutivo QA");
    assert.equal(result.seats[0].category, "VIP");
    assert.equal(result.seats[0].offered, false);
    assert.equal(result.seats[1].seatType.id, chosen.id);
    assert.equal(result.seats[1].offered, true);
    assert.equal(result.seats[2].category, "NORMAL");
    assert.equal(result.capacity, 41);
    await browser.evaluate(
      `(async()=>{const {createApiClient}=await import('/src/api/api-client.js');const api=createApiClient();await api.request('/api/v1/seat-types/${chosen.id}',{method:'PATCH',data:{name:'Preferencial QA',color:'#abcdef'}});await api.request('/api/v1/seat-types/${chosen.id}/status',{method:'PATCH',data:{status:'INACTIVE'}});})()`,
    );
    const frozen = await browser.evaluate(
      `(async()=>{const {createApiClient}=await import('/src/api/api-client.js');return (await createApiClient().request('/api/v1/buses/${result.id}')).bus.seats[0].seatType;})()`,
    );
    assert.equal(frozen.name, "Ejecutivo QA");
    assert.equal(frozen.color, "#12ABEF");
    await navigate(
      "/pages/reservas.html",
      `document.body.textContent.includes('Elige primero un viaje para reservar.')`,
    );
    assert.deepEqual(
      browser.outside.filter((origin) => origin !== "null"),
      [],
    );
    const report = {
      date: "2026-11-29",
      result: "passed",
      checks: [
        "sesión real y CSRF",
        "Normal/VIP iniciales",
        "creación de tipo VIP personalizado",
        "reflujo 360/1280",
        "foco de teclado",
        "color en configuración por posición",
        "aplicar un tipo a varios asientos",
        "selección por piso y entre pisos",
        "selección por teclado y reinicio de plantilla",
        "selección separada de no ofrecidos",
        "marcar y desmarcar posiciones accesibles",
        "excluir y volver a ofrecer sin cambiar tipo",
        "refrescar catálogo conserva la configuración",
        "capacidad y tipos guardados por la API real",
        "alta real de bus con fotografía",
        "descriptor congelado tras editar/desactivar",
      ],
      limits: [
        "sin zoom nativo 200% ni lector de pantalla",
        "venta e historia de viajes verificadas por pruebas de contratos; este recorrido visual cubre catálogo/editor",
      ],
    };
    await fs.writeFile(
      path.join(output, "browser-report.json"),
      JSON.stringify(report, null, 2) + "\n",
    );
    process.stdout.write(
      "C-07 navegador: catálogo, editor y alta real aprobados; capturas 360/1280 guardadas.\n",
    );
  } finally {
    await browser?.close();
    runtime.compose(["down", "--remove-orphans"]);
    runtime.dispose();
  }
}
main().catch((error) => {
  process.stderr.write(error.message + "\n");
  process.exitCode = 1;
});
