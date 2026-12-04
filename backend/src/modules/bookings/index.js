const getAccessibleAvailability = require('./application/get-accessible-availability.use-case');
const createBenefitRequests = require('./application/benefit-requests');
const PgBenefitRequestRepository = require('./infrastructure/pg-benefit-request.repository');
const createBenefitRequestRouter = require('./interfaces/benefit-request-router');
const routeSheetAvailabilityCatalog = require('./infrastructure/route-sheet-availability-catalog');
const routeSheetPurchaseCatalog = require('./infrastructure/route-sheet-purchase-catalog');
const routeSheetSeatMapCatalog = require('./infrastructure/route-sheet-seat-map-catalog');
const getSeatMap = require('./application/get-seat-map.use-case');
const expireDueBookings = require('./application/expire-due-bookings.use-case');
const readExpirationConfig = require('./infrastructure/expiration-worker-config');
const startExpirationWorker = require('./infrastructure/booking-expiration-worker');
const expirationFailure = require('./domain/expiration-failure');
const PgBookingLifecycleRepository = require('./infrastructure/pg-booking-lifecycle.repository');
const receivePaymentProof = require('./application/receive-payment-proof.use-case');
const expireBooking = require('./application/expire-booking.use-case');
const { randomUUID, createHash } = require('node:crypto');
const PgBookingRepository = require('./infrastructure/pg-booking.repository');
const createVerifiedCustomerIdentity = require('./infrastructure/verified-customer-identity');
const createVerifiedGuestBuyerIdentity = require('./infrastructure/verified-guest-buyer-identity');
const readBookingConfig = require('./infrastructure/booking-config');
const defaultCalendarDateAt = require('./infrastructure/booking-clock');
const getSeatAvailability = require('./application/get-seat-availability.use-case');
const countAvailableSeatsUseCase = require('./application/count-available-seats');
const getBookingSummary = require('./application/get-booking-summary.use-case');
const createBooking = require('./application/create-booking.use-case');
const getBookingAttempt = require('./application/get-booking-attempt.use-case');
const getBookingHistory = require('./application/get-booking-history.use-case');
const findForPayment = require('./application/find-for-payment.use-case');
const createRouter = require('./interfaces/booking-router');
const createGuestBookingRouter = require('./interfaces/guest-booking-router');
const { createGuestAccess } = require('./application/guest-access');
const BookingServiceUnavailableError = require('./domain/booking-service-unavailable-error');
const PgBookingSaleConfirmer = require('./infrastructure/pg-booking-sale-confirmer');
const PgBenefitReviewRepository = require('./infrastructure/pg-benefit-review.repository');
const createBenefitReviews = require('./application/benefit-reviews');
const createBenefitReviewRouter = require('./interfaces/benefit-review-router');
const { createCounterSales } = require('./application/counter-sales');
const PgCounterCashSales = require('./infrastructure/pg-counter-cash-sales');
const createCounterRouter = require('./interfaces/counter-router');
const createDriverOnboardSales = require('./application/driver-onboard-sales');
const createDriverOnboardSalesRouter = require('./interfaces/driver-onboard-sales-router');

function createBookingsModule({
  pool,
  auth,
  env = process.env,
  tripCatalog = {
    async findBookableById() {
      throw new BookingServiceUnavailableError();
    },
  },
  availabilityQueries = null,
  driverTrips = null,
  passengerVerifier,
  guestEmailAccess,
  clock = () => new Date(),
  calendarDateAt = defaultCalendarDateAt,
  newId = randomUUID,
} = {}) {
  if (
    !pool ||
    typeof pool.connect !== 'function' ||
    !['authenticate', 'authorize', 'csrfProtection'].every(
      (name) => typeof auth?.[name] === 'function',
    ) ||
    typeof tripCatalog?.findBookableById !== 'function' ||
    (passengerVerifier !== undefined && typeof passengerVerifier?.verify !== 'function')
  ) {
    throw new Error('No se pudo componer el módulo de reservas.');
  }
  const segmentCatalog =
    availabilityQueries === null
      ? undefined
      : routeSheetAvailabilityCatalog({ tripQueries: availabilityQueries });
  const repository = new PgBookingRepository({ pool });
  const purchaseCatalog =
    typeof availabilityQueries?.findPurchaseContext === 'function'
      ? routeSheetPurchaseCatalog({ tripQueries: availabilityQueries })
      : null;
  const benefitReviews = purchaseCatalog
    ? createBenefitReviews({
        repository: new PgBenefitReviewRepository(pool),
        purchaseCatalog,
        clock,
        calendarDateAt,
      })
    : null;
  const dependencies = {
    repository,
    tripCatalog,
    purchaseCatalog,
    passengerVerifier: passengerVerifier ??
      benefitReviews ?? {
        async verify() {
          throw new BookingServiceUnavailableError('BOOKING_BENEFIT_SERVICE_UNAVAILABLE');
        },
      },
    clock,
    calendarDateAt,
    newId,
    buyerIdentity: createVerifiedCustomerIdentity(),
    ...readBookingConfig(env),
  };
  const guestPurchase = guestEmailAccess
    ? (() => {
        const guestDependencies = {
          ...dependencies,
          buyerIdentity: createVerifiedGuestBuyerIdentity(guestEmailAccess),
        };
        const paymentQuery = findForPayment({ repository, clock, allowVerifiedGuest: true });
        return Object.freeze({
          getSummary: getBookingSummary(guestDependencies),
          createBooking: createBooking(guestDependencies),
          async findForPayment(query, context) {
            const identity = await guestDependencies.buyerIdentity.resolve(context);
            return paymentQuery(query, {
              userId: identity.ownerId,
              role: 'GUEST_BUYER',
              cooperativeId: null,
            });
          },
        });
      })()
    : undefined;
  const lifecycle = new PgBookingLifecycleRepository({ pool });
  const saleConfirmer = new PgBookingSaleConfirmer({ pool, clock });
  const guestAccess = createGuestAccess({ pool, clock });
  const seatAvailability = getSeatAvailability({
    tripCatalog,
    segmentCatalog,
    allocationReader: repository,
  });
  const countAvailableSeats = countAvailableSeatsUseCase({ getSeatAvailability: seatAvailability });
  const seatMap = getSeatMap({
    seatMapCatalog: purchaseCatalog
      ? routeSheetSeatMapCatalog({ tripQueries: availabilityQueries })
      : null,
  });
  // BOOK-CAJA-02: boletería solo con viajes comerciales, donde se conoce la cooperativa.
  const counterRouter = purchaseCatalog
    ? createCounterRouter({
        auth,
        getSeatAvailability: seatAvailability,
        getSeatMap: seatMap,
        counterSales: createCounterSales({
          dependencies,
          cashSales: new PgCounterCashSales({ pool, clock }),
        }),
      })
    : undefined;
  // CRF-000030 T5: la venta a bordo lee el viaje sin el cierre por hora de salida.
  const onboardQueries = availabilityQueries?.onboard;
  const driverOnboardSalesRouter =
    purchaseCatalog && driverTrips && onboardQueries
      ? createDriverOnboardSalesRouter({
          auth,
          sales: createDriverOnboardSales({
            dependencies: {
              ...dependencies,
              purchaseCatalog: routeSheetPurchaseCatalog({ tripQueries: onboardQueries }),
            },
            driverTrips,
            cashSales: new PgCounterCashSales({ pool, clock }),
            onboardTrips: onboardQueries,
            getSeatAvailability: getSeatAvailability({
              tripCatalog,
              segmentCatalog: routeSheetAvailabilityCatalog({ tripQueries: onboardQueries }),
              allocationReader: repository,
            }),
            getSeatMap: getSeatMap({
              seatMapCatalog: routeSheetSeatMapCatalog({ tripQueries: onboardQueries }),
            }),
          }),
        })
      : undefined;
  const expirationConfig = readExpirationConfig(env);
  const expire = expireBooking({ repository: lifecycle, clock });
  const coordinator = (onFailure) =>
    expireDueBookings({
      reader: lifecycle,
      expireBooking: expire,
      clock,
      batchSize: expirationConfig.batchSize,
      onFailure,
    });
  return {
    createPaymentProofReceiver({ receiptSource } = {}) {
      return Object.freeze({
        markPaymentProofReceived: receivePaymentProof({
          repository: lifecycle,
          receiptSource,
          clock,
        }),
      });
    },

    maintenance: Object.freeze({
      expireBooking: expire,
      runExpirationBatch: coordinator(),
      startExpirationWorker({ onFailure = () => {} } = {}) {
        return startExpirationWorker({
          runBatch: coordinator((error) => onFailure(expirationFailure(error, 'booking'))),
          enabled: expirationConfig.enabled,
          intervalMs: expirationConfig.intervalMs,
          onError: (error) => onFailure(expirationFailure(error, 'batch')),
        });
      },
    }),
    paymentQueries: Object.freeze({ findForPayment: findForPayment({ repository, clock }) }),
    countAvailableSeats,
    saleConfirmer,
    guestPurchase,
    guestAccess,
    guestRouter: createGuestBookingRouter({ guestAccess }),
    benefitRequestRouter: createBenefitRequestRouter({
      auth,
      requests: createBenefitRequests({
        repository: new PgBenefitRequestRepository(pool),
        purchaseCatalog,
        clock,
        calendarDateAt,
        newId,
        fingerprint: (value) => createHash('sha256').update(value).digest('hex'),
      }),
    }),
    benefitReviewRouter: benefitReviews
      ? createBenefitReviewRouter({ auth, reviews: benefitReviews })
      : undefined,
    seatMapQueries: Object.freeze({ findSeatMap: seatMap }),
    counterRouter,
    driverOnboardSalesRouter,
    router: createRouter({
      auth,
      getSeatAvailability: seatAvailability,
      getAccessibleAvailability: getAccessibleAvailability({
        purchaseCatalog,
        allocationReader: repository,
      }),
      getSeatMap: seatMap,
      getBookingSummary: getBookingSummary(dependencies),
      createBooking: createBooking(dependencies),
      getBookingAttempt: getBookingAttempt(dependencies),
      getBookingHistory: getBookingHistory({ repository }),
    }),
  };
}
const createBookingOccupancyQueries = require('./infrastructure/create-booking-occupancy-queries');

const createBookingTicketQueries = require('./infrastructure/create-booking-ticket-queries');
module.exports = {
  createBookingsModule,
  createBookingOccupancyQueries,
  createBookingTicketQueries,
};
