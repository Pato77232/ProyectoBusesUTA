// CRF-000071: el oficinista consulta la hoja en solo lectura y el administrador la edita.
// Interfaz real con API simulada; la API real se verifica con PostgreSQL.
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { setTimeout: delay } = require("node:timers/promises");
const { openBrowser } = require("./helpers/browser.cjs");

async function main() {
  const root = path.resolve(__dirname, "..");
  const { context, ids } = await import(
    pathToFileURL(path.join(__dirname, "route-sheets/editor-fixture.js"))
  );
  let role = "CLERK";
  const snapshot = context();
  const mutations = [];
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    res.setHeader("Content-Type", "application/json");
    if (url.pathname.startsWith("/api/")) {
      if (url.pathname.endsWith("/me"))
        return res.end(
          JSON.stringify({
            user: { id: ids.user, cooperative_id: ids.coop, role },
          }),
        );
      if (url.pathname.endsWith("/csrf"))
        return res.end(JSON.stringify({ csrfToken: "qa-ficticio" }));
      if (url.pathname.endsWith("/editor"))
        return res.end(JSON.stringify(snapshot));
      if (url.pathname.endsWith("/versions"))
        return res.end(JSON.stringify({ versions: [] }));
      if (url.pathname.endsWith("/publish")) {
        mutations.push("publish");
        snapshot.sheet.status = "PUBLISHED";
        snapshot.sheet.publishedBy = ids.user;
        snapshot.sheet.publishedAt = "2030-01-01T15:00:00.000Z";
        return res.end(JSON.stringify({ routeSheet: snapshot.sheet }));
      }
      res.statusCode = 403;
      return res.end(JSON.stringify({ error: { code: "FORBIDDEN" } }));
    }
    const file = path.resolve(
      root,
      "." + (url.pathname === "/" ? "/index.html" : url.pathname),
    );
    if (!file.startsWith(root + path.sep)) {
      res.statusCode = 404;
      return res.end();
    }
    try {
      const content = await fs.readFile(file);
      res.setHeader(
        "Content-Type",
        file.endsWith(".js")
          ? "text/javascript"
          : file.endsWith(".css")
            ? "text/css"
            : file.endsWith(".html")
              ? "text/html"
              : "application/octet-stream",
      );
      res.end(content);
    } catch {
      res.statusCode = 404;
      res.end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  let browser;
  async function wait(expression) {
    for (let i = 0; i < 100; i++) {
      if (await browser.evaluate(expression)) return;
      await delay(50);
    }
    throw new Error("No se alcanzó el estado de interfaz esperado.");
  }
  const output =
    process.env.QA_OUTPUT_DIR || path.join(root, "../docs/evidence/CRF-000071");
  await fs.mkdir(output, { recursive: true });
  const visible = (selector) =>
    browser.evaluate(`!document.querySelector('${selector}').hidden`);
  try {
    browser = await openBrowser(origin);
    await browser.send("Page.navigate", {
      url: origin + `/pages/programar-hoja.html?id=${ids.sheet}`,
    });
    await wait(
      "document.querySelector('#editor-content')?.hidden === false && document.querySelector('#sheet-publish').hidden",
    );
    assert.equal(await visible("[data-sheet-read-only]"), true);
    // CRF-000071: la tabla por bus es la vista principal; la lista queda plegada.
    assert.equal(await browser.evaluate("document.querySelectorAll('#bus-table-host table tbody tr').length > 0"), true);
    assert.equal(await browser.evaluate("document.querySelector('#bus-table-host tfoot') !== null"), true);
    assert.equal(await browser.evaluate("document.querySelector('#program-list-details').open"), false);
    for (const selector of [
      "#daily-generate",
      "#program-review",
      "#tariff-review",
      "#sheet-publish",
      "#sheet-renew",
    ])
      assert.equal(await visible(selector), false, selector);
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#program-fields').disabled",
      ),
      true,
    );
    assert.equal(
      await browser.evaluate(
        "document.querySelector('#tariff-fields').disabled",
      ),
      true,
    );
    assert.equal(
      await browser.evaluate(
        "document.querySelectorAll('#program-calendar-content select').length",
      ),
      0,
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
          "document.documentElement.scrollWidth <= innerWidth",
        ),
        true,
      );
      const screenshot = await browser.send("Page.captureScreenshot", {
        format: "png",
      });
      await fs.writeFile(
        path.join(output, `oficinista-solo-consulta-${width}.png`),
        Buffer.from(screenshot.data, "base64"),
      );
    }
    role = "COOPERATIVE_ADMIN";
    await browser.send("Page.reload");
    await wait("document.querySelector('#sheet-publish')?.disabled === false");
    assert.equal(await visible("[data-sheet-read-only]"), false);
    for (const selector of [
      "#daily-generate",
      "#program-review",
      "#tariff-review",
      "#sheet-publish",
    ])
      assert.equal(await visible(selector), true, selector);
    const admin = await browser.send("Page.captureScreenshot", {
      format: "png",
    });
    await fs.writeFile(
      path.join(output, "administrador-edita-1280.png"),
      Buffer.from(admin.data, "base64"),
    );
    assert.deepEqual(mutations, []);
    process.stdout.write(
      "Chrome: CLERK abre el borrador en solo lectura (sin generar, guardar, tarifar ni publicar; calendario sin selectores; 360/1280 sin desbordamiento); COOPERATIVE_ADMIN conserva los controles. API simulada.\n",
    );
  } finally {
    await browser?.close();
    await new Promise((resolve) => server.close(resolve));
  }
}
main().catch((error) => {
  process.stderr.write(error.message + "\n");
  process.exitCode = 1;
});
