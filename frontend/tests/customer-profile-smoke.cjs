// CRF-000023 (C-23): perfil del cliente en dos pasos y «Usar mis datos» al comprar,
// contra API/PostgreSQL QA reales en un stack exclusivo que se descarta al terminar.
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const { createRuntime } = require("../scripts/dev-runtime.cjs");
const { openBrowser } = require("./helpers/browser.cjs");
const programmingFixture = require("../../backend/tests/helpers/route-programming");

const output = path.resolve(__dirname, "../../docs/evidence/CRF-000023");
const owner = {
  cooperativeId: randomUUID(),
  busGroupId: randomUUID(),
  busId: randomUUID(),
};
const plan = programmingFixture({ ...owner, date: "2030-01-01" });
const creds = Object.fromEntries(
  ["admin", "clerk", "legacy", "newcomer"].map((name) => [
    name,
    { email: randomUUID() + "@qa.invalid", password: "QA-" + randomUUID() },
  ]),
);
// Cédulas ficticias con dígito verificador válido.
const LEGACY = {
  fullName: "Ana Pérez QA",
  identificationNumber: "1710034065",
  birthDate: "1990-05-04",
};
const NEWCOMER = {
  fullName: "Luis Mora QA",
  identificationNumber: "0926687856",
  birthDate: "1985-11-20",
};
let stage = "arranque";

async function until(browser, expression) {
  for (let i = 0; i < 200; i++) {
    // Durante una navegación la evaluación puede fallar: se reintenta.
    if (await browser.evaluate(expression).catch(() => false)) return;
    await delay(50);
  }
  const seen = await browser
    .evaluate(
      "location.pathname+' | '+[...document.querySelectorAll('[role=status]')].map(e=>e.textContent.trim()).join(' | ')",
    )
    .catch(() => "?");
  throw new Error(
    "No se alcanzó el estado esperado: " + expression + " (en " + seen + ")",
  );
}

const OVERFLOW = "document.documentElement.scrollWidth>innerWidth";
const WIDEST = `JSON.stringify([...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,6).map(e=>e.tagName+'#'+e.id+'.'+[...e.classList].join('.')+':'+Math.round(e.getBoundingClientRect().right)))`;
const setValue = (id, value) =>
  `(()=>{const e=document.getElementById(${JSON.stringify(id)});e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()`;

async function main() {
  const runtime = createRuntime({
    project: "transviaje-frontend-qa-c23-" + process.pid,
    port: "0",
  });
  let browser;
  let owned = false;
  const checks = [];
  try {
    assert.equal(runtime.exists(), false);
    owned = true;
    process.stdout.write("C-23: preparando stack exclusivo…\n");
    runtime.compose(["up", "-d", "--build", "--wait", "--wait-timeout", "120"]);
    stage = "datos ficticios";
    // «legacy» es una cuenta de cliente creada antes de C-23: sin perfil.
    const seed = `(async()=>{const {Pool}=require('pg');const {createHasher}=require('./src/modules/auth/infrastructure/password-hasher');const PgBusRepository=require('./src/modules/fleet/infrastructure/pg-bus.repository');const {createBaseSeatLayouts}=require('./src/modules/fleet/infrastructure/seat-layout-bases');const {createBusSeatConfiguration}=require('./src/modules/fleet/domain/bus-seat-configuration');const {randomUUID}=require('node:crypto');const pool=new Pool({connectionString:process.env.DATABASE_URL});try{
      const owner=${JSON.stringify(owner)},plan=${JSON.stringify(plan)},creds=${JSON.stringify(creds)};
      await pool.query("INSERT INTO cooperatives(id,name,ruc) VALUES($1,'Cooperativa C23 QA','1791000013001')",[owner.cooperativeId]);
      await pool.query("INSERT INTO bus_groups(id,cooperative_id,name,category) VALUES($1,$2,'Grupo C23 QA','LONG_ROUTE')",[owner.busGroupId,owner.cooperativeId]);
      const hasher=await createHasher();const roles={admin:'COOPERATIVE_ADMIN',clerk:'CLERK',legacy:'CUSTOMER'};
      for(const name of Object.keys(roles))await pool.query('INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,$3,$4)',[creds[name].email,await hasher.hash(creds[name].password),roles[name],name==='legacy'?null:owner.cooperativeId]);
      for(const f of plan.frequencies)await pool.query('INSERT INTO frequencies(id,cooperative_id,bus_group_id,origin,destination,departure_time,ant_resolution_number) VALUES($1,$2,$3,$4,$5,$6,$7)',[f.id,owner.cooperativeId,owner.busGroupId,f.origin,f.destination,f.departureTime,f.antResolutionNumber]);
      const layout=createBaseSeatLayouts()[0],data={plate:'CQA-0023',vin:'C23-QA-VIN',unitNumber:23,bodyworkBrand:'Marca QA',color:'Blanco',busGroupId:owner.busGroupId,seatLayoutId:layout.id,seatLayoutVersion:layout.version};
      await new PgBusRepository(pool).create({id:owner.busId,cooperativeId:owner.cooperativeId,data,configuration:createBusSeatConfiguration(data,layout),photos:[{fileKey:randomUUID(),contentType:'image/png',size:4}]});
    }finally{await pool.end();}})().catch((e)=>{process.stderr.write('Falló preparación de C23 QA: '+e.message);process.exitCode=1;});`;
    try {
      runtime.compose(["exec", "-T", "backend", "node", "-e", seed]);
    } catch {
      throw new Error("No se pudieron preparar datos ficticios C-23.");
    }
    const origin =
      "http://" + runtime.compose(["port", "frontend", "8080"]).trim();
    browser = await openBrowser(origin);
    const api = (endpoint, options = {}) =>
      browser.evaluate(
        `(async()=>{const {createApiClient}=await import('/src/api/api-client.js');try{return {ok:true,data:await createApiClient().request(${JSON.stringify(endpoint)},${JSON.stringify(options)})};}catch(e){return {ok:false,status:e.status,code:e.code,field:e.field};}})()`,
      );
    const logout = () => api("/api/v1/auth/logout", { method: "POST" });
    async function login(name) {
      await logout();
      assert.equal(
        (await api("/api/v1/auth/login", { method: "POST", data: creds[name] }))
          .ok,
        true,
      );
    }
    const navigate = (route) =>
      browser.send("Page.navigate", { url: origin + route });
    const loaded = (pathname) =>
      until(
        browser,
        `location.pathname===${JSON.stringify(pathname)} && document.readyState==='complete'`,
      );
    async function screenshot(name) {
      const { data } = await browser.send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
      });
      await fs.writeFile(path.join(output, name), Buffer.from(data, "base64"));
    }
    async function width(value) {
      await browser.send("Emulation.setDeviceMetricsOverride", {
        width: value,
        height: 1100,
        deviceScaleFactor: 1,
        mobile: false,
      });
    }
    // scope: lo que debe caber en el ancho; en reservas, el panel del pasajero (el mapa de
    // asientos ya desbordaba a 375 px antes de C-23 y queda fuera de este cambio).
    async function bothWidths(name, scope = null) {
      for (const value of [1280, 375]) {
        await width(value);
        assert.equal(
          await browser.evaluate(
            scope
              ? `document.querySelector(${JSON.stringify(scope)}).getBoundingClientRect().right>innerWidth+1`
              : OVERFLOW,
          ),
          false,
          "desplazamiento horizontal a " +
            value +
            " px en " +
            name +
            ": " +
            (await browser.evaluate(WIDEST)),
        );
        await screenshot(name + "-" + value + ".png");
      }
      await width(1280);
    }
    await fs.mkdir(output, { recursive: true });
    await navigate("/pages/login.html");
    await loaded("/pages/login.html");

    stage = "viaje publicado";
    await login("admin");
    const created = await api("/api/v1/route-sheets", {
      method: "POST",
      data: { busGroupId: owner.busGroupId, routeDate: "2030-01-01" },
    });
    assert.equal(created.ok, true, JSON.stringify(created));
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
    // El viaje y el tramo se toman del mapa de la boletería, sin depender de la búsqueda.
    await login("clerk");
    await navigate("/pages/boleteria.html");
    await until(
      browser,
      "document.querySelector('#search-section') && !document.querySelector('#search-section').hidden && !document.querySelector('#search-submit').disabled",
    );
    await browser.evaluate(
      "const date=document.querySelector('#day-date');date.value='2030-01-01';date.dispatchEvent(new Event('change',{bubbles:true}));",
    );
    await until(browser, "document.querySelector('#trip-list button')");
    await browser.evaluate(
      "document.querySelector('#trip-list button').click()",
    );
    await until(
      browser,
      "performance.getEntriesByType('resource').some(e=>e.name.includes('/api/v1/counter/seat-map?'))",
    );
    const query = new URLSearchParams(
      new URL(
        await browser.evaluate(
          "performance.getEntriesByType('resource').map(e=>e.name).find(n=>n.includes('/api/v1/counter/seat-map?'))",
        ),
      ).search,
    );
    const reservation = "/pages/reservas.html?" + query;

    stage = "cuenta anterior obligada a completar su perfil";
    await logout();
    await navigate("/pages/login.html?next=" + encodeURIComponent(reservation));
    await loaded("/pages/login.html");
    await browser.evaluate(setValue("login-email", creds.legacy.email));
    await browser.evaluate(setValue("login-password", creds.legacy.password));
    await browser.evaluate("document.querySelector('form').requestSubmit()");
    await loaded("/pages/mi-perfil.html");
    await until(browser, "!document.querySelector('#profile-form').hidden");
    const forced = await browser.evaluate(
      "({search:location.search,status:document.querySelector('#profile-status').textContent,continueHidden:document.querySelector('#profile-continue').hidden,locked:document.querySelector('#profile-identificationNumber').readOnly,max:document.querySelector('#profile-birthDate').max})",
    );
    assert.match(forced.search, /completar=1/);
    assert.match(forced.status, /Completa tus datos personales/);
    assert.equal(forced.continueHidden, true);
    assert.equal(forced.locked, false);
    assert.match(forced.max, /^\d{4}-\d{2}-\d{2}$/);
    await bothWidths("perfil-obligatorio");
    // Un menor de edad no se acepta.
    await browser.evaluate(setValue("profile-fullName", LEGACY.fullName));
    await browser.evaluate(
      setValue("profile-identificationNumber", LEGACY.identificationNumber),
    );
    await browser.evaluate(setValue("profile-birthDate", "2015-01-01"));
    await browser.evaluate(
      "document.querySelector('#profile-form').requestSubmit()",
    );
    await until(
      browser,
      "document.querySelector('#profile-birthDate').getAttribute('aria-invalid')==='true'",
    );
    await browser.evaluate(setValue("profile-birthDate", LEGACY.birthDate));
    await browser.evaluate(
      "document.querySelector('#profile-form').requestSubmit()",
    );
    await loaded("/pages/reservas.html");
    assert.equal(
      await browser.evaluate("location.pathname+location.search"),
      reservation,
    );
    checks.push(
      "Cuenta de cliente anterior a C-23: al iniciar sesión se le obliga a completar cédula, nombre y fecha de nacimiento (sin «Continuar»), se rechaza un menor de edad y al guardar vuelve a la reserva que pedía",
    );

    stage = "«Usar mis datos» en la venta";
    await until(
      browser,
      "document.querySelectorAll('#seat-list [data-seat-id]').length>0",
    );
    await browser.evaluate(
      "document.querySelector('#seat-list [data-seat-id]:not(:disabled)').click()",
    );
    await until(
      browser,
      "document.querySelector('#passenger-fields [data-use-profile]') && !document.querySelector('#passenger-fields [data-use-profile]').disabled",
    );
    const prefix = await browser.evaluate(
      "document.querySelector('#passenger-fields [data-use-profile]').id.replace('-use-profile','')",
    );
    await browser.evaluate(
      "document.querySelector('#passenger-fields [data-use-profile]').click()",
    );
    await until(
      browser,
      `document.getElementById(${JSON.stringify(prefix + "-identificationNumber")}).value===${JSON.stringify(LEGACY.identificationNumber)}`,
    );
    const filled = await browser.evaluate(
      `(()=>{const v=(f)=>document.getElementById(${JSON.stringify(prefix)}+'-'+f);return {fullName:v('fullName').value,birthDate:v('birthDate').value,editable:!v('fullName').readOnly&&!v('fullName').disabled&&!v('identificationNumber').readOnly,focused:document.activeElement===v('fullName')};})()`,
    );
    assert.deepEqual(filled, {
      fullName: LEGACY.fullName,
      birthDate: LEGACY.birthDate,
      editable: true,
      focused: true,
    });
    await bothWidths("usar-mis-datos", "#passenger-form");
    await browser.evaluate(setValue(prefix + "-fullName", "Ana Pérez Editada"));
    assert.equal(
      await browser.evaluate(
        `document.getElementById(${JSON.stringify(prefix + "-fullName")}).value`,
      ),
      "Ana Pérez Editada",
    );
    checks.push(
      "Venta en línea: «Usar mis datos» llena nombre, cédula y fecha de nacimiento del pasajero con el perfil de la cuenta y los deja editables",
    );

    stage = "registro con datos fundamentales y paso de facturación";
    await logout();
    await navigate("/pages/registro.html");
    await loaded("/pages/registro.html");
    await until(browser, "document.querySelector('#register-birth-date').max");
    await bothWidths("registro");
    for (const [id, value] of [
      ["register-full-name", NEWCOMER.fullName],
      ["register-identification", LEGACY.identificationNumber],
      ["register-birth-date", NEWCOMER.birthDate],
      ["register-email", creds.newcomer.email],
      ["register-password", creds.newcomer.password],
      ["register-confirmation", creds.newcomer.password],
    ])
      await browser.evaluate(setValue(id, value));
    // La cédula de otra cuenta no crea la cuenta (conflicto genérico, sin revelar cuál).
    await browser.evaluate("document.querySelector('form').requestSubmit()");
    await until(
      browser,
      "document.querySelector('#register-status').textContent.includes('No se pudo completar el registro')",
    );
    assert.equal(
      await browser.evaluate("location.pathname"),
      "/pages/registro.html",
    );
    await browser.evaluate(
      setValue("register-identification", NEWCOMER.identificationNumber),
    );
    await browser.evaluate(setValue("register-password", creds.newcomer.password));
    await browser.evaluate(
      setValue("register-confirmation", creds.newcomer.password),
    );
    await browser.evaluate("document.querySelector('form').requestSubmit()");
    await loaded("/pages/login.html");
    await until(
      browser,
      `document.querySelector('#login-email').value===${JSON.stringify(creds.newcomer.email)}`,
    );
    await browser.evaluate(setValue("login-password", creds.newcomer.password));
    await browser.evaluate("document.querySelector('form').requestSubmit()");
    await loaded("/pages/mi-perfil.html");
    await until(browser, "!document.querySelector('#profile-form').hidden");
    const step = await browser.evaluate(
      "({search:location.search,status:document.querySelector('#profile-status').textContent,skip:document.querySelector('#profile-continue').textContent.trim(),skipHidden:document.querySelector('#profile-continue').hidden,locked:document.querySelector('#profile-identificationNumber').readOnly,name:document.querySelector('#profile-fullName').value})",
    );
    assert.match(step.search, /paso=facturacion/);
    assert.match(step.status, /datos de facturación/);
    assert.equal(step.skip, "Omitir por ahora");
    assert.equal(step.skipHidden, false);
    assert.equal(step.locked, true);
    assert.equal(step.name, NEWCOMER.fullName);
    await bothWidths("facturacion");
    // Facturación incompleta: se marcan los campos que faltan.
    await browser.evaluate(setValue("profile-billing-phone", "0991234567"));
    await browser.evaluate(
      "document.querySelector('#profile-form').requestSubmit()",
    );
    await until(
      browser,
      "document.querySelector('#profile-billing-identification').getAttribute('aria-invalid')==='true'",
    );
    await browser.evaluate(
      "document.querySelector('#profile-billing-copy').click()",
    );
    await browser.evaluate(setValue("profile-billing-address", "Av. QA 123, Ambato"));
    await browser.evaluate(
      setValue("profile-billing-email", "facturas-" + creds.newcomer.email),
    );
    await browser.evaluate(
      "document.querySelector('#profile-form').requestSubmit()",
    );
    await until(
      browser,
      "document.querySelector('#profile-status').dataset.tone==='success' && document.querySelector('#profile-status').textContent.includes('se guardaron')",
    );
    const saved = await api("/api/v1/auth/profile");
    assert.equal(saved.ok, true);
    assert.deepEqual(saved.data.profile.billing, {
      identification: NEWCOMER.identificationNumber,
      name: NEWCOMER.fullName,
      address: "Av. QA 123, Ambato",
      phone: "0991234567",
      email: "facturas-" + creds.newcomer.email,
    });
    assert.equal(saved.data.complete, true);
    checks.push(
      "Registro: pide nombre, cédula y fecha de nacimiento; una cédula ya registrada no crea la cuenta; tras iniciar sesión ofrece el paso 2 de facturación (omisible), marca la facturación incompleta, «Usar mis datos personales» copia cédula y nombre y guarda los cinco datos",
    );

    await fs.writeFile(
      path.join(output, "browser-report.json"),
      JSON.stringify(
        {
          result: "passed",
          checks,
          widths: [1280, 375],
          limits: [
            "El pago y la emisión de boletos los cubren las suites existentes",
            "Sin lector de pantalla ni otros navegadores",
          ],
        },
        null,
        2,
      ) + "\n",
    );
    process.stdout.write("C-23: recorrido completo aprobado.\n");
  } catch (error) {
    throw new Error("C-23 (" + stage + "): " + error.message);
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
