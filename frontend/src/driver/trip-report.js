import { readPassengerManifest } from "./passenger-manifest.js";

// CRF-000030 T7: lectura del reporte del viaje finalizado.
const TOTALS = [
  "sold",
  "boarded",
  "notBoarded",
  "onboardSales",
  "onboardCashCents",
];

export function readTripReport(value) {
  const trip = value?.trip;
  if (
    typeof trip?.tripId !== "string" ||
    typeof trip.origin !== "string" ||
    typeof trip.destination !== "string" ||
    typeof trip.startedAt !== "string" ||
    typeof trip.finishedAt !== "string" ||
    !TOTALS.every(
      (key) =>
        Number.isSafeInteger(value.totals?.[key]) && value.totals[key] >= 0,
    )
  )
    throw new Error("El reporte del viaje no tiene un formato válido.");
  return Object.freeze({
    trip,
    totals: value.totals,
    passengers: readPassengerManifest({
      tripId: trip.tripId,
      tripStatus: "FINISHED",
      passengers: value.passengers,
    }),
  });
}
