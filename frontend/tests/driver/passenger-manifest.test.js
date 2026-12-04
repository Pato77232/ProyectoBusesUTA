import test from "node:test";
import assert from "node:assert/strict";
import { readPassengerManifest } from "../../src/driver/passenger-manifest.js";

test("muestra nombres, número de asiento y estado sin información personal extra", () => {
  const passengers = readPassengerManifest({
    tripId: "trip-qa",
    tripStatus: "FINISHED",
    passengers: [
      { fullName: "Pasajera QA", seatNumber: 8, boardingStatus: "NOT_BOARDED" },
      { fullName: "Pasajero QA", seatNumber: 7, boardingStatus: "BOARDED" },
    ],
  });
  assert.deepEqual(passengers, [
    { fullName: "Pasajera QA", seatNumber: 8, status: "No abordó" },
    { fullName: "Pasajero QA", seatNumber: 7, status: "Abordó" },
  ]);
  assert.equal("identificationNumber" in passengers[0], false);
  assert.equal("email" in passengers[0], false);
});

test("rechaza una respuesta incompleta o con estado desconocido", () => {
  assert.throws(() => readPassengerManifest({}));
  assert.throws(() =>
    readPassengerManifest({
      tripId: "trip-qa",
      tripStatus: "IN_PROGRESS",
      passengers: [
        { fullName: "QA", seatNumber: 1, boardingStatus: "UNKNOWN" },
      ],
    }),
  );
});
