// CRF-000023 (C-23): perfil del cliente en la interfaz y «Usar mis datos».
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  billingProblems,
  essentialsProblems,
  latestAdultBirthDate,
  passengerFromProfile,
  profilePagePath,
  readProfileReturn,
  requireCompleteProfile,
  seatWithIdentification,
} from "../../src/auth/customer-profile.js";
import { createProfileController } from "../../src/auth/profile-controller.js";
import { createRegisterController } from "../../src/auth/register-controller.js";

const TODAY = "2026-12-02";
const CEDULA = "1710034065";
const essentials = {
  fullName: "Ana Pérez",
  identificationNumber: CEDULA,
  birthDate: "1990-05-04",
};
const emptyBilling = {
  identification: "",
  name: "",
  address: "",
  phone: "",
  email: "",
};
const account = {
  email: "ana@qa.invalid",
  profile: { ...essentials, billing: null },
};

test("la mayoría de edad se calcula al día, incluido el 29 de febrero", () => {
  assert.equal(latestAdultBirthDate(TODAY), "2008-12-02");
  assert.equal(latestAdultBirthDate("2025-02-28"), "2007-02-28");
  assert.equal(latestAdultBirthDate("2028-02-29"), "2010-02-28");
});

test("valida los datos fundamentales como el servidor", () => {
  assert.deepEqual(essentialsProblems(essentials, TODAY), {});
  assert.deepEqual(
    Object.keys(
      essentialsProblems(
        {
          fullName: "123",
          identificationNumber: "1710034066",
          birthDate: "2008-12-03",
        },
        TODAY,
      ),
    ),
    ["fullName", "identificationNumber", "birthDate"],
  );
  assert.deepEqual(
    essentialsProblems({ ...essentials, birthDate: "2008-12-02" }, TODAY),
    {},
  );
});

test("la facturación es completa o vacía y valida cédula o RUC, teléfono y correo", () => {
  assert.deepEqual(billingProblems(emptyBilling), {});
  assert.deepEqual(
    Object.keys(billingProblems({ ...emptyBilling, name: "Ana" })),
    ["identification", "address", "phone", "email"],
  );
  const billing = {
    identification: "0990004196001",
    name: "Comercial Ana",
    address: "Ambato",
    phone: "099 123 4567",
    email: "facturas@qa.invalid",
  };
  assert.deepEqual(billingProblems(billing), {});
  assert.deepEqual(billingProblems({ ...billing, identification: CEDULA }), {});
  assert.deepEqual(
    Object.keys(
      billingProblems({
        ...billing,
        identification: "0990004197001",
        phone: "123",
        email: "x",
      }),
    ),
    ["identification", "phone", "email"],
  );
});

test("el destino tras el perfil solo acepta Mi cuenta o una reserva válida", () => {
  assert.equal(
    readProfileReturn("?next=/pages/mi-cuenta.html"),
    "/pages/mi-cuenta.html",
  );
  assert.equal(
    readProfileReturn(
      "?next=" +
        encodeURIComponent(
          "/pages/reservas.html?tripId=t1&fromPosition=0&toPosition=2",
        ),
    ),
    "/pages/reservas.html?tripId=t1&fromPosition=0&toPosition=2",
  );
  assert.equal(
    readProfileReturn("?next=https://evil.example"),
    "/pages/mi-cuenta.html",
  );
  assert.equal(
    profilePagePath({ next: "//evil.example", required: true }),
    "/pages/mi-perfil.html?completar=1&next=%2Fpages%2Fmi-cuenta.html",
  );
});

test("un perfil incompleto lleva a completarlo y uno completo se devuelve", async () => {
  const visits = [];
  const location = { assign: (path) => visits.push(path) };
  const incomplete = await requireCompleteProfile({
    client: { request: async () => ({ complete: false, profile: null }) },
    location,
    next: "/pages/mi-cuenta.html",
  });
  assert.equal(incomplete, null);
  assert.deepEqual(visits, [
    "/pages/mi-perfil.html?completar=1&next=%2Fpages%2Fmi-cuenta.html",
  ]);
  const complete = await requireCompleteProfile({
    client: { request: async () => ({ ...account, complete: true }) },
    location,
    next: "/pages/mi-cuenta.html",
  });
  assert.equal(complete.profile.identificationNumber, CEDULA);
  assert.equal(visits.length, 1);
});

test("«Usar mis datos» llena el pasajero con la cuenta y conserva el asiento y el beneficio", () => {
  const draft = {
    seatId: "s1",
    fullName: "",
    identificationNumber: "",
    birthDate: "",
    deliveryEmail: "",
    guardianFullName: "Otro",
    guardianBirthDate: "1970-01-01",
    disabilityClaim: true,
  };
  assert.deepEqual(passengerFromProfile(draft, account), {
    seatId: "s1",
    fullName: "Ana Pérez",
    identificationNumber: CEDULA,
    birthDate: "1990-05-04",
    deliveryEmail: "ana@qa.invalid",
    guardianFullName: "",
    guardianBirthDate: "",
    disabilityClaim: true,
  });
});

test("detecta si otro asiento ya usa la cédula de la cuenta", () => {
  const drafts = new Map([
    ["s1", { identificationNumber: CEDULA }],
    ["s2", { identificationNumber: "" }],
  ]);
  assert.equal(seatWithIdentification(drafts, CEDULA, "s2"), "s1");
  assert.equal(seatWithIdentification(drafts, CEDULA, "s1"), null);
});

function profileSetup(responses, options = {}) {
  const calls = [];
  const events = [];
  const visits = [];
  const view = new Proxy(
    {},
    {
      get:
        (_target, name) =>
        (...args) =>
          events.push([name, ...args]),
    },
  );
  const controller = createProfileController({
    client: {
      request: async (...args) => {
        calls.push(args);
        const next = responses.shift();
        if (next instanceof Error) throw next;
        return next;
      },
    },
    view,
    navigate: (path) => visits.push(path),
    today: TODAY,
    ...options,
  });
  return { controller, calls, events, visits };
}

test("Mi perfil obliga a completar y vuelve al destino al guardar", async () => {
  const { controller, calls, events, visits } = profileSetup(
    [
      { email: "ana@qa.invalid", profile: null, complete: false },
      { ...account, complete: true },
    ],
    { required: true, next: "/pages/mi-cuenta.html" },
  );
  await controller.start();
  assert.deepEqual(events.at(-1), [
    "show",
    { email: "ana@qa.invalid", profile: null, locked: false, required: true },
  ]);
  await controller.save({ ...essentials, billing: emptyBilling });
  assert.deepEqual(calls.at(-1), [
    "/api/v1/auth/profile",
    { method: "PUT", data: { ...essentials, billing: null } },
  ]);
  assert.deepEqual(visits, ["/pages/mi-cuenta.html"]);
});

test("Mi perfil marca los campos inválidos sin enviar y muestra el campo del servidor", async () => {
  const taken = Object.assign(new Error("x"), {
    code: "PROFILE_IDENTIFICATION_TAKEN",
    field: "identificationNumber",
    status: 409,
  });
  const { controller, calls, events } = profileSetup([taken]);
  await controller.save({
    ...essentials,
    birthDate: "2015-01-01",
    billing: { ...emptyBilling, phone: "099" },
  });
  assert.equal(calls.length, 0);
  assert.deepEqual(
    events.at(-1)[1].map(([field]) => field),
    [
      "birthDate",
      "billing.identification",
      "billing.name",
      "billing.address",
      "billing.email",
    ],
  );
  await controller.save({ ...essentials, billing: emptyBilling });
  assert.deepEqual(events.at(-1), [
    "invalid",
    [
      [
        "identificationNumber",
        "Esta cédula ya está registrada en otra cuenta.",
      ],
    ],
  ]);
});

test("el registro con perfil lo valida y lo envía junto con la cuenta", async () => {
  const calls = [];
  const states = [];
  const controller = createRegisterController({
    client: { request: async (...args) => calls.push(args) },
    view: { render: (state) => states.push(state), clearPassword: () => {} },
    today: TODAY,
  });
  const credentials = {
    email: "ana@qa.invalid",
    password: "contraseña-solo-QA",
    confirmation: "contraseña-solo-QA",
  };
  await controller.submit({
    ...credentials,
    profile: { ...essentials, birthDate: "2010-01-01" },
  });
  assert.equal(calls.length, 0);
  assert.equal(states.at(-1).errorField, "birthDate");
  await controller.submit({
    ...credentials,
    profile: { ...essentials, fullName: "  Ana Pérez " },
  });
  assert.deepEqual(calls, [
    [
      "/api/v1/auth/register",
      {
        method: "POST",
        data: {
          email: "ana@qa.invalid",
          password: "contraseña-solo-QA",
          ...essentials,
        },
      },
    ],
  ]);
});
