import test from "node:test";
import assert from "node:assert/strict";
import { formatTripDuration } from "../../src/search/format-trip-duration.js";

test("formatea duración menor a una hora", () => {
  assert.equal(
    formatTripDuration("2030-01-01T12:30:00Z", "2030-01-01T13:00:00Z"),
    "30 min",
  );
});

test("formatea horas enteras y horas con minutos", () => {
  assert.equal(
    formatTripDuration("2030-01-01T12:00:00Z", "2030-01-01T14:00:00Z"),
    "2 h",
  );
  assert.equal(
    formatTripDuration("2030-01-01T12:00:00Z", "2030-01-01T13:05:00Z"),
    "1 h 5 min",
  );
});

test("omite duración cuando las fechas no son válidas o el tramo no es positivo", () => {
  assert.equal(formatTripDuration("fecha", "2030-01-01T13:00:00Z"), null);
  assert.equal(
    formatTripDuration("2030-01-01T13:00:00Z", "2030-01-01T13:00:00Z"),
    null,
  );
  assert.equal(
    formatTripDuration("2030-01-01T14:00:00Z", "2030-01-01T13:00:00Z"),
    null,
  );
  assert.equal(formatTripDuration(null, "2030-01-01T13:00:00Z"), null);
});
