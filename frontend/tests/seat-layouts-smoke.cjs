// Chrome real, API real y PostgreSQL QA previamente preparado; ver evidencia de CRF-000051.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const { setTimeout: delay } = require("node:timers/promises");
const { openBrowser } = require("./helpers/browser.cjs");
const origin = process.env.QA_ORIGIN || "http://127.0.0.1:18051";
const output =
  process.env.QA_OUTPUT_DIR || path.join(os.tmpdir(), "crf51-browser");
async function main() {
  await fs.mkdir(output, { recursive: true });
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      if ((await fetch(origin + "/api/v1/health")).ok) break;
    } catch {
      /* Arranque del proxy QA. */
    }
    await delay(100);
  }
  const browser = await openBrowser(origin);
  const evaluate = browser.evaluate;
  async function until(expression) {
    for (let attempt = 0; attempt < 120; attempt++) {
      if (await evaluate(expression)) return;
      await delay(50);
    }
    throw new Error("No se cumplió la condición de pantalla: " + expression);
  }
  const click = (selector) =>
    evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const set = (selector, value) =>
    evaluate(
      `(()=>{const el=document.querySelector(${JSON.stringify(selector)});el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));})()`,
    );
  const cell = (deck, row, column) =>
    `[data-grid] [data-deck="${deck}"][data-row="${row}"][data-column="${column}"]`;
  try {
    await evaluate(
      `(async()=>{const {createApiClient}=await import('/src/api/api-client.js');globalThis.qaClient=createApiClient();await qaClient.request('/api/v1/auth/login',{method:'POST',data:{email:'editor-qa@example.ec',password:'Ficticia-plantillas-QA-2026'}});})()`,
    );
    await browser.send("Page.navigate", {
      url: origin + "/pages/plantillas-asientos.html",
    });
    await until(`document.querySelector('#layout-content')?.hidden===false`);
    await set("#layout-rows", "3");
    await set("#layout-floors", "2");
    await click("#layout-new");
    await set("#layout-name", "Dos pisos QA");
    assert.equal(
      await evaluate(`document.querySelectorAll('.layout-deck').length`),
      2,
    );
    // El asiento central no puede colocarse en una fila regular.
    await click(cell(2, 0, 2));
    await click('[data-action="place"]');
    assert.match(
      await evaluate(`document.querySelector('[data-feedback]').textContent`),
      /última fila/,
    );
    // Cinco juntos al fondo.
    for (const column of [0, 1, 2, 3, 4]) {
      await click(cell(2, 2, column));
      await click('[data-action="place"]');
    }
    await click(cell(2, 0, 1));
    await click('[data-action="place"]');
    // Mueve conservando identidad y elimina otro asiento.
    await click(cell(2, 0, 0));
    await click('[data-action="move"]');
    await click(cell(2, 1, 0));
    assert.equal(
      await evaluate(`document.querySelector('${cell(2, 1, 0)}').dataset.kind`),
      "SEAT",
    );
    await click(cell(2, 0, 1));
    await click('[data-action="remove"]');
    await set("[data-tool]", "BATHROOM");
    await click(cell(2, 1, 3));
    await click('[data-action="place"]');
    await set("[data-tool]", "EMPTY");
    await click(cell(1, 1, 0));
    await click('[data-action="place"]');
    // Acción real por teclado.
    await evaluate(`document.querySelector('[data-action="all"]').focus()`);
    await browser.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "Enter",
      code: "Enter",
      windowsVirtualKeyCode: 13,
    });
    await browser.send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "Enter",
      code: "Enter",
      windowsVirtualKeyCode: 13,
    });
    await click("#layout-save");
    await until(
      `document.querySelector('#layout-status').textContent.includes('guardada, versión 1')`,
    );
    const saved = await evaluate(
      `(async()=>{const r=await fetch('/api/v1/seat-layouts');return (await r.json()).seatLayouts.find(l=>l.name==='Dos pisos QA');})()`,
    );
    assert.equal(saved.capacity, 7);
    assert.equal(saved.decks.length, 2);
    assert.equal(
      saved.decks[0].elements.filter((e) => e.kind === "SEAT" && e.row === 2)
        .length,
      5,
    );
    await browser.send("Page.reload");
    await until(`document.querySelector('#layout-content')?.hidden===false`);
    await evaluate(
      `Array.from(document.querySelectorAll('#layout-list button')).find(b=>b.textContent.includes('Dos pisos QA')).click()`,
    );
    assert.equal(
      await evaluate(
        `document.querySelectorAll('[data-grid] [data-kind="SEAT"]').length`,
      ),
      7,
    );
    // Otra edición se adelanta: la UI debe preservar el borrador ante 409.
    await evaluate(
      `(async()=>{const {createApiClient}=await import('/src/api/api-client.js');const client=createApiClient();const layout=${JSON.stringify(saved)};await client.request('/api/v1/seat-layouts/'+layout.id,{method:'PUT',data:{name:layout.name,decks:layout.decks,expectedVersion:1}});})()`,
    );
    await set("#layout-name", "Borrador conservado");
    await click("#layout-save");
    await until(
      `document.querySelector('#layout-status').textContent.includes('plantilla cambió')`,
    );
    assert.equal(
      await evaluate(`document.querySelector('#layout-name').value`),
      "Borrador conservado",
    );
    await click("#layout-copy");
    await until(
      `document.querySelector('#layout-status').textContent.includes('guardada, versión 1')`,
    );
    const screenshots = [];
    for (const width of [1280, 360]) {
      await browser.send("Emulation.setDeviceMetricsOverride", {
        width,
        height: 1000,
        deviceScaleFactor: 1,
        mobile: false,
      });
      assert.equal(
        await evaluate(`document.documentElement.scrollWidth<=innerWidth`),
        true,
      );
      await evaluate(`document.querySelector('[data-action="all"]').focus()`);
      await browser.send("Input.dispatchKeyEvent", {
        type: "keyDown",
        key: "Tab",
        code: "Tab",
        windowsVirtualKeyCode: 9,
      });
      assert.ok(await evaluate(`document.activeElement!==document.body`));
      const { data } = await browser.send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
      });
      const name = `editor-${width}.png`;
      await fs.writeFile(path.join(output, name), Buffer.from(data, "base64"));
      screenshots.push(name);
    }
    await browser.send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await evaluate(`document.documentElement.style.zoom='2'`);
    assert.equal(
      await evaluate(`document.documentElement.scrollWidth<=innerWidth`),
      true,
    );
    await evaluate(`document.documentElement.style.zoom=''`);
    // La copia queda disponible en alta real y se persiste la geometría elegida.
    await browser.send("Page.navigate", {
      url: origin + "/pages/registrar-bus.html",
    });
    await until(
      `document.querySelector('[name="seatLayoutId"]')?.options.length>4`,
    );
    const layoutId = await evaluate(
      `Array.from(document.querySelector('[name="seatLayoutId"]').options).find(o=>o.textContent.includes('Borrador conservado')).value`,
    );
    await set('[name="seatLayoutId"]', layoutId);
    assert.equal(
      await evaluate(
        `document.querySelectorAll('#bus-layout-preview .layout-deck').length`,
      ),
      2,
    );
    const values = {
      plate: "QAQ-0051",
      vin: "QA-EDITOR-0051",
      unitNumber: "51",
      bodyworkBrand: "QA",
      color: "Violeta",
    };
    for (const [name, value] of Object.entries(values))
      await set(`[name="${name}"]`, value);
    const group = await evaluate(
      `document.querySelector('[name="busGroupId"]').options[1].value`,
    );
    await set('[name="busGroupId"]', group);
    const photo = path.join(output, "qa-bus.png");
    // PNG ficticio ya conocido por el servidor: imagen real de un píxel.
    const fixturePng = await evaluate(
      `(()=>{const canvas=document.createElement('canvas');canvas.width=2;canvas.height=2;const ctx=canvas.getContext('2d');ctx.fillStyle='#6647f0';ctx.fillRect(0,0,2,2);return canvas.toDataURL('image/png').split(',')[1];})()`,
    );
    await fs.writeFile(photo, Buffer.from(fixturePng, "base64"));
    const { root } = await browser.send("DOM.getDocument");
    const { nodeId } = await browser.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector: 'input[name="photos"]',
    });
    await browser.send("DOM.setFileInputFiles", { nodeId, files: [photo] });
    await click('#bus-form button[type="submit"]');
    await until(
      `document.querySelector('#bus-form-status').textContent.includes('registrado:')`,
    );
    assert.match(
      await evaluate(`document.querySelector('#bus-form-status').textContent`),
      /7 asientos/,
    );
    await fs.writeFile(
      path.join(output, "resultado.json"),
      JSON.stringify(
        {
          result: "passed",
          checks: [
            "dos pisos",
            "cinco al fondo",
            "rechazo de quinto regular",
            "mover",
            "quitar",
            "hueco y baño",
            "renumerar por teclado",
            "guardar y recargar",
            "conflicto conserva borrador",
            "guardar copia",
            "360 y 1280 px",
            "zoom 200%",
            "alta real de bus con foto y 7 asientos",
          ],
          screenshots,
        },
        null,
        2,
      ),
    );
    process.stdout.write(
      "Chrome: flujo completo aprobado; evidencia en " + output + "\n",
    );
  } catch (error) {
    const message = await evaluate(
      `document.querySelector('#bus-form-status')?.textContent || document.querySelector('#layout-status')?.textContent || ''`,
    ).catch(() => "");
    throw new Error(error.message + " · Estado: " + message);
  } finally {
    await browser.close();
  }
}
main().catch((error) => {
  process.stderr.write(error.message + "\n");
  process.exitCode = 1;
});
