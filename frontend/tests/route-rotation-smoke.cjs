// CRF-000041: recorrido real y aislado; nunca usar una base interactiva.
const fs = require("node:fs/promises");
const path = require("node:path");
const http = require("node:http");
const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
const { openBrowser } = require("./helpers/browser.cjs");
const root = path.resolve(__dirname, "../..");
const { Pool } = require(path.join(root, "backend/node_modules/pg"));
const { assertTestDatabase } = require(
  path.join(root, "backend/scripts/test-database"),
);
const { start } = require(path.join(root, "backend/src/server"));
const { createHasher } = require(
  path.join(root, "backend/src/modules/auth/infrastructure/password-hasher"),
);
const PgBusRepository = require(
  path.join(root, "backend/src/modules/fleet/infrastructure/pg-bus.repository"),
);
const { busRequest } = require(
  path.join(root, "backend/tests/helpers/fleet-bus"),
);
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(browser, expression) {
  for (let n = 0; n < 100; n++) {
    if (
      await browser.evaluate(
        `(()=>{try{return Boolean(${expression});}catch{return false;}})()`,
      )
    )
      return;
    await delay(100);
  }
  throw new Error("La pantalla no alcanzó el estado esperado: " + expression);
}
async function port() {
  const server = http.createServer();
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const result = server.address().port;
  await new Promise((r) => server.close(r));
  return result;
}
async function run() {
  const database = assertTestDatabase();
  if (!["/crf41_browser_test", "/crf42_browser_test"].includes(new URL(database).pathname))
    throw new Error("Usa una base efímera exclusiva para el calendario.");
  const out = path.resolve(
    process.env.QA_OUTPUT ||
      path.join(root, "docs/evidence/CRF-000041/browser"),
  );
  await fs.mkdir(out, { recursive: true });
  execFileSync(
    process.execPath,
    [path.join(root, "backend/scripts/migrate.js"), "up"],
    { env: process.env, stdio: "pipe" },
  );
  const pool = new Pool({ connectionString: database });
  let runtime, proxy, browser;
  try {
    await pool.query("TRUNCATE cooperatives,users,auth_sessions CASCADE");
    const cooperativeId = (
      await pool.query(
        "INSERT INTO cooperatives(name,ruc) VALUES('Calendario QA','0011111111111') RETURNING id",
      )
    ).rows[0].id;
    const busGroupId = (
      await pool.query(
        "INSERT INTO bus_groups(cooperative_id,name,category) VALUES($1,'Interprovinciales QA','LONG_ROUTE') RETURNING id",
        [cooperativeId],
      )
    ).rows[0].id;
    const hash = await (
      await createHasher()
    ).hash("prueba-ficticia-calendario-2030");
    await pool.query(
      "INSERT INTO users(email,password_hash,role,cooperative_id) VALUES('calendar-qa@example.ec',$1,'COOPERATIVE_ADMIN',$2)",
      [hash, cooperativeId],
    );
    for (let i = 1; i <= 4; i++)
      await new PgBusRepository(pool).create(
        busRequest({
          cooperativeId,
          busGroupId,
          data: {
            unitNumber: String(i),
            plate: `TST-200${i}`,
            vin: `SMOKE-DAILY-${i}`,
          },
        }),
      );
    const schedule = require(
      path.join(
        root,
        "backend/src/modules/frequencies/domain/frequency-schedule",
      ),
    );
    for (const [origin, destination, departure, arrival] of [
      ["Ambato", "Quito", "07:00", "10:00"],
      ["Quito", "Ambato", "13:00", "16:00"],
    ])
      await pool.query(
        "INSERT INTO frequencies(cooperative_id,bus_group_id,origin,destination,departure_time,ant_resolution_number,schedule) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)",
        [
          cooperativeId,
          busGroupId,
          origin,
          destination,
          departure,
          "ANT-QA-2030",
          JSON.stringify(schedule(departure, arrival, [], 0)),
        ],
      );
    const sheetId = (
      await pool.query(
        "INSERT INTO route_sheets(cooperative_id,bus_group_id,route_date) VALUES($1,$2,'2030-01-01') RETURNING id",
        [cooperativeId, busGroupId],
      )
    ).rows[0].id;
    const backendPort = await port();
    runtime = await start({
      NODE_ENV: "test",
      DATABASE_URL: database,
      JWT_SECRET: "qa-daily-rotation-browser-secret-123456789",
      PORT: String(backendPort),
      BOOKING_EXPIRATION_ENABLED: "false",
      BUS_PHOTO_STORAGE_DIR: path.join(out, "photos"),
      PAYMENT_PROOF_STORAGE_DIR: path.join(out, "proofs"),
    });
    proxy = http.createServer((req, res) => {
      if (req.url.startsWith("/api/")) {
        const upstream = http.request(
          {
            hostname: "127.0.0.1",
            port: backendPort,
            path: req.url,
            method: req.method,
            headers: req.headers,
          },
          (response) => {
            res.writeHead(response.statusCode, response.headers);
            response.pipe(res);
          },
        );
        upstream.on("error", () => {
          res.statusCode = 502;
          res.end();
        });
        req.pipe(upstream);
        return;
      }
      const pathname = new URL(req.url, "http://localhost").pathname;
      const file = path.resolve(
        root,
        "frontend",
        "." + (pathname === "/" ? "/pages/programar-hoja.html" : pathname),
      );
      if (!file.startsWith(path.join(root, "frontend") + path.sep)) {
        res.statusCode = 403;
        res.end();
        return;
      }
      fs.readFile(file)
        .then((data) => {
          res.setHeader(
            "Content-Type",
            {
              ".html": "text/html; charset=utf-8",
              ".js": "text/javascript; charset=utf-8",
              ".css": "text/css",
            }[path.extname(file)] || "application/octet-stream",
          );
          res.end(data);
        })
        .catch(() => {
          res.statusCode = 404;
          res.end();
        });
    });
    await new Promise((r) => proxy.listen(0, "127.0.0.1", r));
    const origin = `http://127.0.0.1:${proxy.address().port}`;
    browser = await openBrowser(origin);
    assert.equal(
      await browser.evaluate(
        `(async()=>{const {csrfToken}=await(await fetch('/api/v1/auth/csrf')).json();return (await fetch('/api/v1/auth/login',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrfToken},body:JSON.stringify({email:'calendar-qa@example.ec',password:'prueba-ficticia-calendario-2030'})})).status})()`,
      ),
      200,
    );
    await browser.send("Page.navigate", {
      url: origin + "/pages/programar-hoja.html?id=" + sheetId,
    });
    await waitFor(
      browser,
      `document.querySelectorAll('#program-calendar-content tbody tr').length===4`,
    );
    assert.deepEqual(
      await browser.evaluate(
        `Array.from(document.querySelectorAll('#program-calendar-content tbody tr')).map(r=>Array.from(r.querySelectorAll('select')).map(s=>s.selectedOptions[0].textContent))`,
      ),
      [
        ["Unidad 1", "Unidad 4", "Unidad 3", "Unidad 2"],
        ["Unidad 2", "Unidad 1", "Unidad 4", "Unidad 3"],
        ["Unidad 3", "Unidad 2", "Unidad 1", "Unidad 4"],
        ["Unidad 4", "Unidad 3", "Unidad 2", "Unidad 1"],
      ],
    );
    console.log("QA: capturas");
    for (const [width, height, name] of [
      [1280, 900, "calendario-1280"],
      [375, 850, "calendario-375"],
    ]) {
      await browser.send("Emulation.setDeviceMetricsOverride", {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await browser.evaluate(
        `document.querySelector('#program-calendar').scrollIntoView({block:'start'})`,
      );
      assert.equal(
        await browser.evaluate(
          "document.documentElement.scrollWidth <= innerWidth",
        ),
        true,
      );
      const clip = await browser.evaluate(
        `(()=>{const r=document.querySelector('#program-calendar').getBoundingClientRect();return {x:r.left+scrollX,y:r.top+scrollY,width:r.width,height:r.height,scale:1};})()`,
      );
      const capture = await browser.send("Page.captureScreenshot", {
        format: "png",
        clip,
        captureBeyondViewport: true,
      });
      await fs.writeFile(
        path.join(out, name + ".png"),
        Buffer.from(capture.data, "base64"),
      );
    }
    console.log("QA: guardar programación");
    await browser.evaluate(`document.querySelector('#program-review').click()`);
    await waitFor(
      browser,
      `!document.querySelector('#editor-review-panel').hidden`,
    );
    await browser.evaluate(`document.querySelector('#review-confirm').click()`);
    await waitFor(
      browser,
      `document.querySelector('#program-version').textContent==='1'`,
    );
    await browser.evaluate("globalThis.__rotationSmokeReload=true");
    await browser.send("Page.reload");
    await waitFor(
      browser,
      `!globalThis.__rotationSmokeReload && document.readyState==='complete'`,
    );
    await waitFor(
      browser,
      `document.querySelector('#program-version').textContent==='1' && document.querySelectorAll('#program-calendar-content tbody tr').length===4`,
    );
    console.log("QA: editar calendario");
    for (let day = 0; day < 4; day++)
      await browser.evaluate(
        `(()=>{const column=Array.from(document.querySelectorAll('#program-calendar-content tbody tr')).map(r=>r.querySelectorAll('select')[${day}]);const input=column.find(s=>s.selectedOptions[0].textContent==='Unidad 1');input.value=Array.from(input.options).find(o=>o.textContent==='Unidad 2').value;input.dispatchEvent(new Event('change',{bubbles:true}));})()`,
      );
    console.log("QA: guardar programación");
    await browser.evaluate(`document.querySelector('#program-review').click()`);
    await waitFor(
      browser,
      `!document.querySelector('#editor-review-panel').hidden`,
    );
    await browser.evaluate(`document.querySelector('#review-confirm').click()`);
    await waitFor(
      browser,
      `document.querySelector('#program-version').textContent==='2'`,
    );
    await browser.evaluate("globalThis.__rotationSmokeReload=true");
    await browser.send("Page.reload");
    await waitFor(
      browser,
      `!globalThis.__rotationSmokeReload && document.readyState==='complete'`,
    );
    await waitFor(
      browser,
      `document.querySelector('#program-version').textContent==='2' && document.querySelector('#program-calendar-content select')?.selectedOptions[0].textContent==='Unidad 2'`,
    );
    await waitFor(
      browser,
      `!document.querySelector('#tariff-fields').disabled`,
    );
    const { rows: audit } = await pool.query(
      `SELECT new_value->'busChanges' AS changes
       FROM route_sheet_modification_logs
       WHERE route_sheet_id=$1 AND action='PROGRAMMING_SAVE'
       ORDER BY (new_value->>'revision')::int`,
      [sheetId],
    );
    assert.equal(audit.length, 2);
    assert.deepEqual(audit[0].changes, []);
    assert.equal(audit[1].changes.length, 8);
    assert.equal(new Set(audit[1].changes.map(({ serviceDate }) => serviceDate)).size, 4);
    assert.deepEqual(new Set(audit[1].changes.map(({ kind }) => kind)), new Set(["SERVICE", "REST"]));
    for (const { previousBusId, newBusId } of audit[1].changes)
      assert.notEqual(previousBusId, newBusId);
    console.log("QA: auditoría de ocho celdas guardadas en una entrada");
    console.log("QA: tarifas");
    await browser.evaluate(
      `document.querySelectorAll('#tariff-fields-content input').forEach(input=>{input.value=input.dataset.field.startsWith('price-')?'5':'0';input.dispatchEvent(new Event('input',{bubbles:true}));});document.querySelector('#tariff-review').click()`,
    );
    await waitFor(
      browser,
      `!document.querySelector('#editor-review-panel').hidden`,
    );
    await browser.evaluate(`document.querySelector('#review-confirm').click()`);
    await waitFor(
      browser,
      `document.querySelector('#tariff-version').textContent==='1'`,
    );
    await browser.evaluate(`document.querySelector('#sheet-publish').click()`);
    await waitFor(
      browser,
      `!document.querySelector('#editor-review-panel').hidden`,
    );
    await browser.evaluate(`document.querySelector('#review-confirm').click()`);
    await waitFor(
      browser,
      `document.querySelector('#editor-state').textContent.includes('Definitiva')`,
    );
    const count = (
      await pool.query(
        "SELECT count(*)::int AS n FROM route_sheet_trips WHERE route_sheet_id=$1",
        [sheetId],
      )
    ).rows[0].n;
    assert.equal(count, 8);
    await browser.send("Page.navigate", {
      url: origin + "/pages/crear-frecuencia.html",
    });
    await waitFor(
      browser,
      `document.querySelector('#arrival_time') && !document.querySelector('#frequency-fields').disabled`,
    );
    await browser.evaluate(
      `(()=>{for(const [id,value] of Object.entries({origin:'Babahoyo',destination:'Quevedo',departure_time:'12:00',ant_resolution_number:'ANT-QA-HORARIOS'})){const input=document.getElementById(id);input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));}document.querySelector('#arrival_time').value='15:00';document.querySelector('#bus_group_id').value=${JSON.stringify(busGroupId)};document.querySelector('#add-stop').click();const stop=document.getElementById('stop-1');stop.value='Ventanas';stop.dispatchEvent(new Event('input',{bubbles:true}));for(const [id,value] of Object.entries({'arrival-stop-1':'13:00','departure-stop-1':'13:05','price-0':'3','price-1':'2'})){const input=document.getElementById(id);input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));}document.querySelector('#frequency-form').requestSubmit();})()`,
    );
    await waitFor(
      browser,
      `!document.querySelector('#frequency-result').hidden`,
    );
    const createdFrequency = (
      await pool.query(
        "SELECT schedule FROM frequencies WHERE cooperative_id=$1 AND origin='Babahoyo'",
        [cooperativeId],
      )
    ).rows[0];
    assert.equal(createdFrequency.schedule.points.length, 3);
    const legacyId = (
      await pool.query(
        "INSERT INTO frequencies(cooperative_id,bus_group_id,origin,destination,departure_time,ant_resolution_number) VALUES($1,$2,'Riobamba','Guayaquil','14:00','ANT-QA-LEGADO') RETURNING id",
        [cooperativeId, busGroupId],
      )
    ).rows[0].id;
    await browser.send("Page.navigate", {
      url: origin + "/pages/horarios-frecuencias.html",
    });
    await waitFor(
      browser,
      `document.querySelector('#frequency-id')?.options.length===1 && !document.querySelector('#schedule-fields').disabled`,
    );
    await browser.evaluate(
      `document.querySelector('#arrival_time').value='18:00';document.querySelector('#schedule-form').requestSubmit()`,
    );
    await waitFor(
      browser,
      `document.querySelector('#schedule-status').textContent.includes('Horarios guardados')`,
    );
    assert.equal(
      (
        await pool.query("SELECT schedule FROM frequencies WHERE id=$1", [
          legacyId,
        ])
      ).rows[0].schedule.arrivalTime,
      "18:00",
    );
    const report = {
      node: process.version,
      exactMatrix: true,
      desktopAndMobile: true,
      savedAndReloaded: true,
      manualChangesPersisted: true,
      savedBusChanges: audit[1].changes.length,
      tariffSaved: true,
      published: true,
      commercialTrips: count,
      restTrips: 0,
      frequencyCreatedWithStopsAndSchedule: true,
      legacyScheduleConfigured: true,
    };
    await fs.writeFile(
      path.join(out, "report.json"),
      JSON.stringify(report, null, 2),
    );
    console.log(JSON.stringify(report));
  } finally {
    if (browser) await browser.close();
    if (proxy) await new Promise((r) => proxy.close(r));
    if (runtime) await runtime.stop();
    await pool.end();
  }
}
if (require.main === module)
  run().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
module.exports = { run };
