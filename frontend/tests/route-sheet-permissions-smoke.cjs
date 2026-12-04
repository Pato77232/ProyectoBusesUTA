// CRF-44: interfaz real con API simulada; la API real se verifica con PostgreSQL.
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { setTimeout: delay } = require('node:timers/promises');
const { openBrowser } = require('./helpers/browser.cjs');

async function main() {
  const root = path.resolve(__dirname, '..');
  const { context, ids } = await import(pathToFileURL(path.join(__dirname, 'route-sheets/editor-fixture.js')));
  let role = 'CLERK';
  const snapshot = context();
  const mutations = [];
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    res.setHeader('Content-Type', 'application/json');
    if (url.pathname.startsWith('/api/')) {
      if (url.pathname.endsWith('/me')) return res.end(JSON.stringify({ user: { id: ids.user, cooperative_id: ids.coop, role } }));
      if (url.pathname.endsWith('/csrf')) return res.end(JSON.stringify({ csrfToken: 'qa-ficticio' }));
      if (url.pathname.endsWith('/editor')) return res.end(JSON.stringify(snapshot));
      if (url.pathname.endsWith('/versions')) return res.end(JSON.stringify({ versions: [] }));
      if (url.pathname.endsWith('/publish')) {
        mutations.push('publish');
        snapshot.sheet.status = 'PUBLISHED';
        snapshot.sheet.publishedBy = ids.user;
        snapshot.sheet.publishedAt = '2030-01-01T15:00:00.000Z';
        return res.end(JSON.stringify({ routeSheet: snapshot.sheet }));
      }
      res.statusCode = 403;
      return res.end(JSON.stringify({ error: { code: 'FORBIDDEN' } }));
    }
    const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(root + path.sep)) { res.statusCode = 404; return res.end(); }
    try {
      const content = await fs.readFile(file);
      res.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : file.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      res.end(content);
    } catch { res.statusCode = 404; res.end(); }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  let browser;
  async function wait(expression) {
    for (let i = 0; i < 100; i++) {
      if (await browser.evaluate(expression)) return;
      await delay(50);
    }
    throw new Error('No se alcanzó el estado de interfaz esperado.');
  }
  const output = process.env.QA_OUTPUT_DIR || path.join(root, '../docs/evidence/CRF-000044');
  await fs.mkdir(output, { recursive: true });
  try {
    browser = await openBrowser(origin);
    await browser.send('Page.navigate', { url: origin + `/pages/programar-hoja.html?id=${ids.sheet}` });
    // CRF-000071: el oficinista abre el borrador en solo lectura (sin publicar).
    await wait("document.querySelector('#editor-content')?.hidden === false && document.querySelector('#sheet-publish').hidden");
    for (const width of [360, 1280]) {
      await browser.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
      assert.equal(await browser.evaluate("document.documentElement.scrollWidth <= innerWidth"), true);
      const screenshot = await browser.send('Page.captureScreenshot', { format: 'png' });
      await fs.writeFile(path.join(output, `oficinista-${width}.png`), Buffer.from(screenshot.data, 'base64'));
    }
    await browser.evaluate("document.documentElement.style.fontSize = '200%'");
    assert.equal(await browser.evaluate("document.documentElement.scrollWidth <= innerWidth"), true);
    await browser.evaluate("document.documentElement.style.fontSize = ''");
    await browser.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    await browser.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    assert.equal(await browser.evaluate("document.activeElement !== document.body"), true);
    snapshot.sheet.status = 'PUBLISHED';
    snapshot.sheet.publishedBy = ids.user;
    snapshot.sheet.publishedAt = '2030-01-01T15:00:00.000Z';
    await browser.send('Page.reload');
    await wait(`document.querySelector('#sheet-validation')?.textContent.includes('${ids.user}')`);
    assert.equal(await browser.evaluate("document.querySelector('#sheet-renew').hidden"), true);
    assert.equal(await browser.evaluate("document.querySelector('#sheet-publish').hidden"), true);
    assert.equal(await browser.evaluate("document.querySelector('#sheet-validation').textContent.includes('10:00')"), true);
    await browser.evaluate("document.querySelector('#sheet-validation').scrollIntoView({block: 'center'})");
    await delay(100);
    const validationY = await browser.evaluate("document.querySelector('#sheet-validation').getBoundingClientRect().top + scrollY");
    const validationShot = await browser.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: Math.max(0, validationY - 80), width: 1280, height: 400, scale: 1 } });
    await fs.writeFile(path.join(output, 'validacion-oficinista.png'), Buffer.from(validationShot.data, 'base64'));
    for (const forbidden of ['CUSTOMER', 'SYSTEM_ADMIN']) {
      role = forbidden;
      await browser.send('Page.reload');
      await wait("document.querySelector('#editor-status')?.textContent.includes('Necesitas una sesión')");
      assert.equal(await browser.evaluate("document.querySelector('#sheet-publish').disabled"), true);
    }
    assert.deepEqual(mutations, []);
    process.stdout.write('Chrome: CLERK abre borrador; 360/1280 sin desbordamiento; Tab y texto al 200 %; validación con actor/fecha; renovación oculta; CUSTOMER/SYSTEM_ADMIN bloqueados. API simulada.\n');
  } finally {
    await browser?.close();
    await new Promise((resolve) => server.close(resolve));
  }
}
main().catch((error) => { process.stderr.write(error.message + '\n'); process.exitCode = 1; });
