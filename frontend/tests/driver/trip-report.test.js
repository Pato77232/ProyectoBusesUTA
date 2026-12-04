// CRF-000030 T7: reporte imprimible del viaje finalizado.
import test from "node:test";
import assert from "node:assert/strict";
import { readTripReport } from "../../src/driver/trip-report.js";

const report = () => ({
  trip: {
    tripId: "trip-qa",
    origin: "Ambato",
    destination: "Quito",
    departureAt: "2030-01-01T12:00:00.000Z",
    plate: "TBM-0021",
    driverEmail: "chofer@example.ec",
    startedAt: "2030-01-01T12:00:00.000Z",
    finishedAt: "2030-01-01T14:00:00.000Z",
  },
  totals: {
    sold: 2,
    boarded: 1,
    notBoarded: 1,
    onboardSales: 1,
    onboardCashCents: 450,
  },
  passengers: [
    { fullName: "Pasajero a bordo", seatNumber: 3, boardingStatus: "BOARDED" },
    { fullName: "Ana", seatNumber: 1, boardingStatus: "NOT_BOARDED" },
  ],
});

test("lee el viaje, los totales y los pasajeros con su estado en español", () => {
  const result = readTripReport(report());
  assert.equal(result.totals.onboardCashCents, 450);
  assert.deepEqual(
    result.passengers.map((p) => p.status),
    ["Abordó", "No abordó"],
  );
});

test("rechaza un reporte sin totales o sin las horas del viaje", () => {
  const noTotals = report();
  delete noTotals.totals.onboardCashCents;
  assert.throws(() => readTripReport(noTotals));
  const noFinish = report();
  delete noFinish.trip.finishedAt;
  assert.throws(() => readTripReport(noFinish));
});
