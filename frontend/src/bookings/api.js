import { createJsonTransport } from "../api/json-transport.js";
import { ApiError } from "../api/api-error.js";

export function createBookingsApi(fetchImpl) {
  const send = createJsonTransport(fetchImpl);
  async function csrf() {
    const result = await send("/api/v1/auth/csrf");
    if (typeof result?.csrfToken !== "string" || !result.csrfToken) {
      throw new ApiError(
        "RESPONSE_INVALID",
        "No se pudo preparar la protección del formulario.",
      );
    }
    return result.csrfToken;
  }
  return {
    async signIn(credentials) {
      return send("/api/v1/auth/login", {
        method: "POST",
        data: credentials,
        csrfToken: await csrf(),
      });
    },
    session() {
      return send("/api/v1/auth/me");
    },
    // CRF-000023: datos de la cuenta para «Usar mis datos».
    profile() {
      return send("/api/v1/auth/profile");
    },
    availability(context) {
      const query = new URLSearchParams(context);
      return send("/api/v1/bookings/availability?" + query);
    },
    seatMap(context) {
      return send("/api/v1/bookings/seat-map?" + new URLSearchParams(context));
    },
    accessibleAvailability(context) {
      return send(
        "/api/v1/bookings/accessible-availability?" +
          new URLSearchParams(context),
      );
    },
    async summary(data) {
      return send("/api/v1/bookings/summary", {
        method: "POST",
        data,
        csrfToken: await csrf(),
      });
    },
    async create(data, requestKey) {
      // Reutiliza el transporte común; solo añade la cabecera propia de esta operación.
      const withKey = createJsonTransport((url, options) =>
        fetchImpl(url, {
          ...options,
          headers: { ...options.headers, "Idempotency-Key": requestKey },
        }),
      );
      return withKey("/api/v1/bookings", {
        method: "POST",
        data,
        csrfToken: await csrf(),
      });
    },
    async uploadPaymentProof(formData) {
      return send("/api/v1/payment-proofs", {
        method: "POST",
        formData,
        csrfToken: await csrf(),
      });
    },
    attempt(requestKey) {
      return send(
        "/api/v1/bookings/attempts/" + encodeURIComponent(requestKey),
      );
    },
  };
}

export function readTripContext(search) {
  const query = new URLSearchParams(search);
  const fields = ["tripId", "fromPosition", "toPosition"];
  if (
    [...query.keys()].some((key) => !fields.includes(key)) ||
    fields.some((key) => query.getAll(key).length !== 1)
  )
    return null;
  const tripId = query.get("tripId").trim();
  const values = ["fromPosition", "toPosition"].map((key) => query.get(key));
  if (!tripId || !values.every((value) => /^(0|[1-9]\d*)$/.test(value)))
    return null;
  const [fromPosition, toPosition] = values.map(Number);
  if (
    ![fromPosition, toPosition].every(Number.isSafeInteger) ||
    fromPosition >= toPosition
  )
    return null;
  return Object.freeze({ tripId, fromPosition, toPosition });
}
