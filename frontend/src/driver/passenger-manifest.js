const STATUS_LABELS = Object.freeze({
  BOARDED: "Abordó",
  PENDING: "Pendiente",
  NOT_BOARDED: "No abordó",
});

export function readPassengerManifest(value) {
  if (
    !value ||
    typeof value.tripId !== "string" ||
    !["SCHEDULED", "IN_PROGRESS", "FINISHED"].includes(value.tripStatus) ||
    !Array.isArray(value.passengers)
  )
    throw new Error("La hoja de pasajeros no tiene un formato válido.");
  return value.passengers.map((passenger) => {
    if (
      typeof passenger?.fullName !== "string" ||
      !passenger.fullName.trim() ||
      !Number.isSafeInteger(passenger.seatNumber) ||
      passenger.seatNumber < 1 ||
      !Object.hasOwn(STATUS_LABELS, passenger.boardingStatus)
    )
      throw new Error("La hoja de pasajeros no tiene un formato válido.");
    return Object.freeze({
      fullName: passenger.fullName,
      seatNumber: passenger.seatNumber,
      status: STATUS_LABELS[passenger.boardingStatus],
    });
  });
}
