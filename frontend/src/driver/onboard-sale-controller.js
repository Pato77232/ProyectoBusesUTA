import {
  readRoute,
  freeSeats,
  readQuote,
  formatCents,
} from "./onboard-sale-model.js";

const MESSAGES = Object.freeze({
  BOOKING_TRIP_UNAVAILABLE:
    "El viaje no está en curso o no es tuyo; vuelve a «Mis viajes».",
  BOOKING_SEAT_CONFLICT: "Ese asiento ya se vendió. Elige otro.",
  BOOKING_SUMMARY_CHANGED: "El precio cambió. Vuelve a cotizar.",
});

function failure(error) {
  if (error?.status === 401)
    return "Tu sesión terminó. Inicia sesión otra vez.";
  if (error?.status === 403) return "Solo el chofer puede vender a bordo.";
  return (
    MESSAGES[error?.code] ??
    "No se pudo completar la operación. Inténtalo otra vez."
  );
}

/**
 * CRF-000030 T5: venta a bordo de un asiento en efectivo, sin datos del pasajero.
 * La clave de la reserva y el recibo se conservan para que un reintento no venda dos veces.
 */
export function createOnboardSaleController({ api, view, tripId, newId }) {
  let state = {
    mode: "loading",
    message: "Cargando tu viaje…",
    busy: false,
    segments: [],
    segment: null,
    seats: [],
    review: null,
    ticket: null,
  };
  const set = (changes) => {
    state = { ...state, ...changes };
    view.render(state);
  };
  const fail = (error, extra = {}) =>
    set({ busy: false, message: failure(error), ...extra });

  async function loadSeats() {
    const input = { tripId, ...state.segment };
    const [map, availability] = await Promise.all([
      api.seatMap(input),
      api.availability(input),
    ]);
    return freeSeats(map, availability);
  }

  return Object.freeze({
    async start() {
      if (!tripId)
        return set({ mode: "error", message: "No se indicó el viaje." });
      try {
        const session = await api.session();
        if (session?.user?.role !== "DRIVER")
          return set({
            mode: "forbidden",
            message: "Solo el chofer puede vender a bordo.",
          });
        const route = readRoute(await api.route(tripId));
        set({
          mode: "ready",
          segments: route.segments,
          message: "Elige el tramo del pasajero.",
        });
      } catch (error) {
        fail(error, { mode: "error" });
      }
    },
    async selectSegment(index) {
      const segment = state.segments[index];
      if (!segment || state.busy) return;
      set({
        busy: true,
        segment: {
          fromPosition: segment.fromPosition,
          toPosition: segment.toPosition,
        },
        seats: [],
        review: null,
        ticket: null,
        message: "Cargando asientos libres…",
      });
      try {
        const seats = await loadSeats();
        set({
          busy: false,
          seats,
          message: seats.length
            ? "Elige un asiento libre."
            : "No hay asientos libres en este tramo.",
        });
      } catch (error) {
        fail(error);
      }
    },
    async quote(seatId) {
      const seat = state.seats.find((s) => s.seatId === seatId);
      if (!state.segment || state.busy || !seat) return;
      set({ busy: true, message: "Calculando el precio…" });
      try {
        const quoted = readQuote(
          await api.summary({ tripId, ...state.segment, seatId }),
        );
        set({
          busy: false,
          review: {
            seatId,
            seatLabel: seat.label,
            ...quoted,
            requestKey: newId(),
            receiptId: newId(),
          },
          message: `Cobra ${formatCents(quoted.totalCents)} en efectivo y confirma.`,
        });
      } catch (error) {
        fail(error);
      }
    },
    cancel() {
      if (!state.busy) set({ review: null, message: "Venta cancelada." });
    },
    async confirm() {
      const review = state.review;
      if (!review || state.busy) return;
      set({ busy: true, message: "Registrando la venta…" });
      try {
        const { booking } = await api.create(
          {
            tripId,
            ...state.segment,
            seatId: review.seatId,
            summaryAccepted: true,
            acceptedSummaryRevision: review.summaryRevision,
          },
          review.requestKey,
        );
        await api.cash(booking.bookingId, {
          cashReceiptId: review.receiptId,
          amountCents: review.totalCents,
        });
        const sheet = await api.tickets(booking.bookingId);
        const ticket = sheet?.tickets?.[0];
        if (!ticket?.qrSvg) throw new Error("Boleto sin QR.");
        set({
          busy: false,
          review: null,
          ticket: { ...ticket, seatLabel: review.seatLabel },
          seats: state.seats.filter((s) => s.seatId !== review.seatId),
          message: "Venta registrada. Entrega el boleto al pasajero.",
        });
      } catch (error) {
        // Se conserva la revisión: reintentar usa las mismas claves y no cobra dos veces.
        fail(error);
      }
    },
  });
}
