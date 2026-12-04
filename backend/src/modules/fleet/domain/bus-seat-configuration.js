const { createSeatLayout } = require('./seat-layout');
const { createBusRegistrationData } = require('./bus-registration');
const {
  BusRegistrationValidationError,
  BusSeatLayoutNotFoundError,
} = require('./bus-registration-error');

const VIP_CATEGORY = 'VIP';

function createBusSeatConfiguration(input, serverLayout, seatTypes) {
  const data = createBusRegistrationData(input);
  if (!serverLayout) throw new BusSeatLayoutNotFoundError();
  // Un proveedor averiado no equivale a una plantilla inexistente.
  const layout = createSeatLayout(serverLayout);
  if (layout.id !== data.seatLayoutId || layout.version !== data.seatLayoutVersion) {
    throw new BusSeatLayoutNotFoundError();
  }
  const positions = layout.decks.flatMap((deck) =>
    deck.elements
      .filter((element) => element.kind === 'SEAT')
      .map((element) => ({ ...element, deck: deck.number })),
  );
  const validKeys = new Set(positions.map((position) => position.key));
  const disabled = new Set(data.disabledSeatKeys);
  const vip = new Set(data.vipSeatKeys ?? []);
  const accessible = new Set(data.accessibleSeatKeys ?? []);
  if (
    [...disabled, ...vip, ...accessible].some((key) => !validKeys.has(key)) ||
    [...accessible].some((key) => vip.has(key))
  ) {
    throw new BusRegistrationValidationError();
  }
  const assigned = new Map(
    (data.seatTypeAssignments || []).map((entry) => [entry.layoutSeatKey, entry.seatTypeId]),
  );
  if (
    data.seatTypeAssignments !== undefined &&
    (assigned.size !== positions.length - accessible.size ||
      [...assigned.keys()].some((key) => !validKeys.has(key) || accessible.has(key)))
  )
    throw new BusRegistrationValidationError();
  const seats = positions.map((position) =>
    Object.freeze({
      layoutSeatKey: position.key,
      label: position.label,
      deck: position.deck,
      row: position.row,
      column: position.column,
      ...(seatTypes?.has(position.key) && { seatType: seatTypes.get(position.key) }),
      category: seatTypes?.has(position.key)
        ? seatTypes.get(position.key).pricingCategory
        : accessible.has(position.key)
          ? 'ACCESSIBLE'
          : vip.has(position.key)
            ? VIP_CATEGORY
            : position.category,
      offered: !accessible.has(position.key) && !disabled.has(position.key),
    }),
  );
  const capacity = seats.filter((seat) => seat.offered).length;
  if (capacity < 1) throw new BusRegistrationValidationError();
  return Object.freeze({ layout, seats: Object.freeze(seats), capacity });
}

module.exports = { createBusSeatConfiguration };
