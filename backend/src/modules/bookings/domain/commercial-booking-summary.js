const { validatePassengerContact } = require('./passenger-contact');
const quote = require('./commercial-passenger-quote');
const { BookingValidationError } = require('./booking-error');
const TOTAL_FIELDS = [
  'basePriceCents',
  'vipSurchargeCents',
  'discountCents',
  'roundingAdjustmentCents',
  'totalPriceCents',
];
const REFERENCE_FIELDS = [
  'routeSheetId',
  'assignmentId',
  'requiredServiceId',
  'frequencyId',
  'busId',
  'programmingRevision',
  'tariffRevision',
  'inventorySnapshotId',
  'inventoryRevision',
  'boardingAt',
];
const PRICE_DENOMINATOR = 100_000_000n;

// CRF-000030 T5: pasajero a bordo sin datos: tarifa del tramo y recargo VIP, sin descuentos.
function onboardQuote(amountCents, policy, category) {
  const surcharge =
    category === 'VIP' ? BigInt(amountCents) * BigInt(policy.vipSurchargeBps) * 10_000n : 0n;
  const round = (numerator) => Number((numerator + PRICE_DENOMINATOR / 2n) / PRICE_DENOMINATOR);
  const surchargeCents = round(surcharge);
  const totalPriceCents = round(BigInt(amountCents) * PRICE_DENOMINATOR + surcharge);
  return Object.freeze({
    currency: 'USD',
    basePriceCents: amountCents,
    vipSurchargeCents: surchargeCents,
    discountCents: 0,
    totalPriceCents,
    roundingAdjustmentCents: totalPriceCents - amountCents - surchargeCents,
    discountBps: 0,
    eligibleCategories: Object.freeze([]),
    appliedCategories: Object.freeze([]),
    exact: Object.freeze({
      denominator: String(PRICE_DENOMINATOR),
      vipSurchargeNumerator: String(surcharge),
      discountNumerator: '0',
      totalNumerator: String(BigInt(amountCents) * PRICE_DENOMINATOR + surcharge),
    }),
  });
}

module.exports = function commercialBookingSummary(request, manifest, context) {
  const { trip, passengerBenefits } = context;
  if (
    trip.fromPosition !== request.fromPosition ||
    trip.toPosition !== request.toPosition ||
    !Array.isArray(passengerBenefits) ||
    passengerBenefits.length !== manifest.length
  )
    throw new BookingValidationError();
  const benefits = new Map();
  for (const benefit of passengerBenefits) {
    if (
      !benefit ||
      benefits.has(benefit.seatId) ||
      !manifest.some((p) => p.seatId === benefit.seatId) ||
      typeof benefit.disabilityVerified !== 'boolean'
    )
      throw new BookingValidationError();
    benefits.set(benefit.seatId, benefit.disabilityVerified);
  }
  const onboardOnly = manifest.every((passenger) => passenger.kind === 'ONBOARD');
  if (onboardOnly && context.onboard !== true) throw new BookingValidationError();
  if (!onboardOnly)
    manifest.forEach((passenger) => validatePassengerContact(passenger, trip.departureDate));
  const passengers = Object.freeze(
    manifest.map((passenger) => {
      const seat = trip.seats.find((candidate) => candidate.seatId === passenger.seatId);
      if (!seat) throw new BookingValidationError();
      return Object.freeze({
        ...passenger,
        seatCategory: seat.category,
        ...(trip.seatTypesVersion === 1 && { seatType: seat.seatType ?? null }),
        quote: onboardOnly
          ? onboardQuote(trip.amountCents, trip.policy, seat.category)
          : quote({
              amountCents: trip.amountCents,
              policy: trip.policy,
              category: seat.category,
              birthDate: passenger.birthDate,
              departureDate: trip.departureDate,
              disabilityVerified: benefits.get(passenger.seatId),
            }),
      });
    }),
  );
  const totals = Object.fromEntries(TOTAL_FIELDS.map((key) => [key, 0]));
  for (const passenger of passengers)
    for (const field of TOTAL_FIELDS) {
      totals[field] += passenger.quote[field];
      if (!Number.isSafeInteger(totals[field])) throw new BookingValidationError();
    }
  return Object.freeze({
    ...request,
    schemaVersion: 2,
    ...(onboardOnly && { passengerSchemaVersion: 1 }),
    ...(trip.seatTypesVersion === 1 && { seatTypesVersion: 1 }),
    cooperativeId: trip.cooperativeId,
    departureDate: trip.departureDate,
    currency: 'USD',
    passengers,
    totals: Object.freeze(totals),
    commercial: Object.freeze({
      ...Object.fromEntries(REFERENCE_FIELDS.map((key) => [key, trip[key]])),
      ...(trip.accessibleInventoryVersion === 2 ? { accessibleInventoryVersion: 2 } : {}),
      unitPriceCents: trip.amountCents,
      policy: trip.policy,
      routePoints: trip.routePoints,
    }),
  });
};

// CRF-000030 T5: expuesto para comprobar que coincide con la tarifa sin descuentos personales.
module.exports.onboardQuote = onboardQuote;
