const countAvailableSeatsUseCase = require('../../../src/modules/bookings/application/count-available-seats');

test('devuelve solo la cantidad de asientos libres para el tramo', async () => {
  const getSeatAvailability = jest.fn().mockResolvedValue([
    { seatId: 'seat-1', status: 'AVAILABLE' },
    { seatId: 'seat-2', status: 'RESERVED' },
    { seatId: 'seat-3', status: 'AVAILABLE' },
    { seatId: 'seat-4', status: 'SOLD' },
  ]);
  const countAvailableSeats = countAvailableSeatsUseCase({ getSeatAvailability });
  const query = { tripId: 'trip-1', fromPosition: 1, toPosition: 2 };

  await expect(countAvailableSeats(query)).resolves.toBe(2);
  expect(getSeatAvailability).toHaveBeenCalledWith(query);
});
