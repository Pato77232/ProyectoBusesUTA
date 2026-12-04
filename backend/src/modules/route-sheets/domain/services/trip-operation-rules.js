const { TripOperationError } = require('../errors/trip-operation-errors');

// CRF-000030 T3: el chofer inicia el viaje desde esta anticipación hasta la llegada programada.
const START_WINDOW_MINUTES = 60;
const MS_PER_MINUTE = 60 * 1000;

const time = (value) => new Date(value).getTime();

/** El administrador asigna o cambia el chofer mientras el viaje no empiece ni termine. */
function assertAssignable({ trip, operation, now }) {
  if (operation) throw new TripOperationError('TRIP_ALREADY_STARTED');
  if (time(now) >= time(trip.arrivalAt)) throw new TripOperationError('TRIP_ALREADY_ENDED');
}

/** Solo el chofer asignado opera su viaje. */
function assertAssignedDriver({ trip, driverId }) {
  if (!trip || trip.driverId !== driverId) throw new TripOperationError('TRIP_NOT_FOUND');
}

function assertStartable({ trip, operation, now }) {
  if (operation) throw new TripOperationError('TRIP_ALREADY_STARTED');
  const opensAt = time(trip.departureAt) - START_WINDOW_MINUTES * MS_PER_MINUTE;
  if (time(now) < opensAt) throw new TripOperationError('TRIP_START_TOO_EARLY');
  if (time(now) >= time(trip.arrivalAt)) throw new TripOperationError('TRIP_ALREADY_ENDED');
}

function assertFinishable({ operation }) {
  if (!operation) throw new TripOperationError('TRIP_NOT_STARTED');
  if (operation.finishedAt) throw new TripOperationError('TRIP_ALREADY_FINISHED');
}

/** Estado visible del viaje para el chofer y el administrador. */
function tripStatus(operation) {
  if (!operation) return 'SCHEDULED';
  return operation.finishedAt ? 'FINISHED' : 'IN_PROGRESS';
}

module.exports = {
  START_WINDOW_MINUTES,
  assertAssignable,
  assertAssignedDriver,
  assertStartable,
  assertFinishable,
  tripStatus,
};
