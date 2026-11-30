// C-12: aceptación contra la rama exacta y un stack QA exclusivo.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { createRuntime } = require("../scripts/dev-runtime.cjs");
const { openBrowser } = require("./helpers/browser.cjs");
async function main() {
  const runtime = createRuntime({
    project: `transviaje-frontend-qa-c12-${process.pid}`,
    port: "0",
  });
  const output = process.env.QA_OUTPUT_DIR || "/tmp/c12-browser-evidence";
  const email = `${randomUUID()}@qa.invalid`,
    password = `QA-${randomUUID()}`,
    newEmail = `${randomUUID()}@qa.invalid`;
  let browser,
    owned = false;
  try {
    assert.equal(runtime.exists(), false);
    owned = true;
    runtime.compose(["up", "-d", "--build", "--wait", "--wait-timeout", "120"]);
    const seed = `(async()=>{const {Pool}=require('pg');const {createHasher}=require('./src/modules/auth/infrastructure/password-hasher');const p=new Pool({connectionString:process.env.DATABASE_URL});try{await p.query("INSERT INTO users(email,password_hash,role) VALUES($1,$2,'SYSTEM_ADMIN')",[${JSON.stringify(email)},await(await createHasher()).hash(${JSON.stringify(password)})]);}finally{await p.end();}})().catch(()=>{process.stderr.write('Preparación QA fallida');process.exitCode=1;});`;
    runtime.compose(["exec", "-T", "backend", "node", "-e", seed]);
    const origin =
      "http://" + runtime.compose(["port", "frontend", "8080"]).trim();
    browser = await openBrowser(origin);
    const wait = async (expression) => {
      for (let i = 0; i < 160; i++) {
        if (await browser.evaluate(expression)) return;
        await delay(50);
      }
      throw new Error("Estado QA no alcanzado: " + expression);
    };
    const api = (route, options = {}) =>
      browser.evaluate(
        `(async()=>{const {createApiClient}=await import('/src/api/api-client.js');return createApiClient().request(${JSON.stringify(route)},${JSON.stringify(options)});})()`,
      );
    const state = () => {
      const script = `(async()=>{const {Pool}=require('pg');const p=new Pool({connectionString:process.env.DATABASE_URL});try{const {rows}=await p.query("SELECT (SELECT count(*)::int FROM cooperatives) AS cooperatives,(SELECT count(*)::int FROM users) AS users,(SELECT count(*)::int FROM cooperatives c JOIN users u ON u.cooperative_id=c.id WHERE c.ruc='9711111111111' AND u.email=$1 AND u.role='COOPERATIVE_ADMIN') AS linked",[${JSON.stringify(newEmail)}]);process.stdout.write(JSON.stringify(rows[0]));}finally{await p.end();}})().catch(()=>process.exitCode=1);`;
      return JSON.parse(
        runtime.compose(["exec", "-T", "backend", "node", "-e", script]),
      );
    };
    await api("/api/v1/auth/login", {
      method: "POST",
      data: { email, password },
    });
    await browser.send("Page.navigate", {
      url: origin + "/pages/cooperativas.html",
    });
    await wait(
      `document.querySelector('#admin-form') && !document.querySelector('#admin-form').hidden && !document.querySelector('fieldset').disabled`,
    );
    const visible = (step) =>
      `!document.querySelector('[data-step="${step}"]').hidden`;
    const set = async (values) =>
      browser.evaluate(
        `(()=>{const f=document.querySelector('#admin-form');for(const [k,v] of Object.entries(${JSON.stringify(values)}))f.elements.namedItem(k).value=v;})()`,
      );
    const click = async (selector) =>
      browser.evaluate(
        `document.querySelector(${JSON.stringify(selector)}).click()`,
      );
    const submit = async () => {
      await browser.evaluate(
        `document.querySelector('#admin-form').requestSubmit()`,
      );
      await wait(`!document.querySelector('fieldset').disabled`);
    };
    const base = state();
    assert.equal(await browser.evaluate(visible(1)), true);
    await fs.mkdir(output, { recursive: true });
    const capture = async (name) => {
      for (const width of [360, 1280]) {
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
        const { data } = await browser.send("Page.captureScreenshot", {
          format: "png",
          captureBeyondViewport: true,
        });
        await fs.writeFile(
          path.join(output, `${name}-${width}.png`),
          Buffer.from(data, "base64"),
        );
      }
    };
    await capture("paso-1");
    await click("#admin-next");
    assert.equal(await browser.evaluate(visible(1)), true);
    await set({ name: "Cooperativa QA C12", ruc: "123" });
    await click("#admin-next");
    assert.equal(await browser.evaluate(visible(1)), true);
    await set({ ruc: "9711111111111", email: "sin-arroba" });
    await click("#admin-next");
    assert.equal(await browser.evaluate(visible(1)), true);
    await set({
      email: "contacto@qa.invalid",
      phone: "0991234567",
      address: "Ambato QA",
    });
    await click("#admin-next");
    assert.equal(await browser.evaluate(visible(2)), true);
    assert.equal(
      await browser.evaluate(
        `document.activeElement.id==='admin-account-email'`,
      ),
      true,
    );
    assert.deepEqual(state(), base);
    await capture("paso-2");
    await click("#admin-back");
    assert.equal(
      await browser.evaluate(
        `document.querySelector('#admin-name').value==='Cooperativa QA C12' && document.querySelector('#admin-ruc').value==='9711111111111'`,
      ),
      true,
    );
    await click("#admin-next");
    await set({
      adminEmail: newEmail,
      password,
      confirmation: "otra clave distinta y larga",
    });
    await submit();
    assert.deepEqual(state(), base);
    await set({ adminEmail: email, password, confirmation: password });
    await submit();
    await wait(
      `document.querySelector('#admin-status').textContent.includes('Ya existe una cuenta')`,
    );
    assert.deepEqual(state(), base);
    await set({ adminEmail: newEmail, password, confirmation: password });
    await submit();
    await wait(
      `document.querySelector('#admin-status').textContent.includes('Se registraron la cooperativa y su administrador')`,
    );
    assert.deepEqual(state(), {
      cooperatives: base.cooperatives + 1,
      users: base.users + 1,
      linked: 1,
    });
    assert.equal(
      await browser.evaluate(
        `document.querySelector('#admin-password').value==='' && document.querySelector('#admin-confirmation').value===''`,
      ),
      true,
    );
    await capture("alta-completa");
    const beforeDuplicate = state();
    await set({ name: "Otro intento QA", ruc: "9711111111111" });
    await click("#admin-next");
    await set({
      adminEmail: `${randomUUID()}@qa.invalid`,
      password,
      confirmation: password,
    });
    await submit();
    await wait(
      `document.querySelector('#admin-status').textContent.includes('Ya existe una cooperativa')`,
    );
    assert.equal(await browser.evaluate(visible(1)), true);
    assert.deepEqual(state(), beforeDuplicate);
    await api("/api/v1/auth/logout", { method: "POST" });
    await api("/api/v1/auth/login", {
      method: "POST",
      data: { email: newEmail, password },
    });
    const me = await api("/api/v1/auth/me");
    assert.equal(me.user.role, "COOPERATIVE_ADMIN");
    assert.ok(me.user.cooperative_id);
    assert.equal(browser.outside.filter((x) => x !== "null").length, 0);
    await fs.writeFile(
      path.join(output, "browser-report.json"),
      JSON.stringify(
        {
          ok: true,
          commit: "519c312970e7b65991bb0a7c4399f045d71776c4",
          criteriaPassed: 4,
          checks: [
            "dos pasos visibles por separado",
            "Siguiente bloqueado con nombre vacío, RUC corto y correo inválido",
            "Siguiente no persiste datos",
            "Volver conserva datos",
            "confirmación de contraseña inválida no escribe",
            "correo ocupado revierte alta sin filas nuevas",
            "alta válida crea ambos vinculados",
            "RUC duplicado no crea cuenta ni cooperativa",
            "administrador creado puede iniciar sesión",
            "contraseñas limpiadas tras alta",
            "sin desbordamiento 360/1280",
          ],
          limits: [
            "sin lector de pantalla ni zoom nativo 200%",
            "sin caída de red ni fallo del motor durante COMMIT",
            "login inicial por API para aislar el recorrido de un smoke heredado desactualizado",
          ],
        },
        null,
        2,
      ) + "\n",
    );
    process.stdout.write(
      "C-12 Chrome: cuatro criterios aprobados con persistencia y rollback comprobados.\n",
    );
  } finally {
    await browser?.close();
    if (owned) runtime.compose(["down", "--remove-orphans"]);
    runtime.dispose();
  }
}
main().catch((e) => {
  process.stderr.write(e.message + "\n");
  process.exitCode = 1;
});
