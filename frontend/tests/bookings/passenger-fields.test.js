// VALID-01 (CRF-000011): campos de pasajero y fechas de nacimiento en la interfaz.
import test from "node:test";
import assert from "node:assert/strict";
import {
  birthDateProblem,
  passengerInputId,
  todayIso,
} from "../../src/bookings/passenger-fields.js";

test("traduce el campo del servidor al campo del pasajero en pantalla", () => {
  assert.equal(
    passengerInputId("passengers.0.birthDate"),
    "passenger-0-birthDate",
  );
  assert.equal(
    passengerInputId("passengers.2.contact.email"),
    "passenger-2-deliveryEmail",
  );
  assert.equal(
    passengerInputId("passengers.1.contact.guardian"),
    "passenger-1-guardianFullName",
  );
  assert.equal(
    passengerInputId("passengers.1.contact.guardian.birthDate"),
    "passenger-1-guardianBirthDate",
  );
  for (const field of [
    undefined,
    "",
    "birthDate",
    "passengers.x.birthDate",
    "passengers.0.seatId",
  ])
    assert.equal(passengerInputId(field), null, String(field));
});

test("la fecha de hoy usa el calendario local", () => {
  assert.equal(todayIso(new Date(2026, 0, 5, 23, 30)), "2026-01-05");
});

test("rechaza fechas inexistentes o posteriores a hoy", () => {
  const today = "2026-11-30";
  assert.equal(birthDateProblem("", today), null);
  assert.equal(birthDateProblem("2000-02-29", today), null);
  assert.equal(birthDateProblem(today, today), null);
  assert.match(birthDateProblem("2001-02-29", today), /no existe/);
  assert.match(birthDateProblem("2026-12-01", today), /posterior a hoy/);
  assert.match(birthDateProblem("01/02/2000", today), /fecha válida/);
});
