const {
  copyPurchaseInput,
  resolveOwner,
  readPurchaseTrip,
  resolveSummary,
} = require('./booking-purchase-context');
const summaryRevision = require('../domain/summary-revision');
const { BookingValidationError } = require('../domain/booking-error');

function getBookingSummary(dependencies) {
  return async (input, authContext) => {
    const request = copyPurchaseInput(input);
    if (
      request.passengers.some((passenger) => passenger.kind === 'ONBOARD') &&
      dependencies.allowOnboard !== true
    )
      throw new BookingValidationError();
    const ownerId = await resolveOwner(dependencies.buyerIdentity, authContext);
    const trip = await readPurchaseTrip(dependencies, request);
    const { summary } = await resolveSummary(request, ownerId, dependencies, trip);
    return Object.freeze({ summary, summaryRevision: summaryRevision(summary) });
  };
}
module.exports = getBookingSummary;
