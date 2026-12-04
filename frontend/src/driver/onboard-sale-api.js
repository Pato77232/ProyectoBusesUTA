import { createJsonTransport } from "../api/json-transport.js";
import { ApiError } from "../api/api-error.js";

const BASE = "/api/v1/driver/onboard-sales";

// CRF-000030 T5: llamadas de la venta a bordo. Crear la reserva añade `Idempotency-Key`
// con su propio transporte y el mismo CSRF, como la boletería.
export function createOnboardSaleApi({ client, fetchImpl }) {
  const segment = (input) => new URLSearchParams(input);
  return {
    session: () => client.request("/api/v1/auth/me"),
    route: (tripId) =>
      client.request(`${BASE}/trips/${encodeURIComponent(tripId)}`),
    seatMap: (input) => client.request(`${BASE}/seat-map?${segment(input)}`),
    availability: (input) =>
      client.request(`${BASE}/availability?${segment(input)}`),
    summary: (data) =>
      client.request(`${BASE}/summary`, { method: "POST", data }),
    async create(data, requestKey) {
      const token = (await client.request("/api/v1/auth/csrf"))?.csrfToken;
      if (typeof token !== "string" || !token)
        throw new ApiError(
          "RESPONSE_INVALID",
          "No se pudo preparar la protección del formulario.",
        );
      const withKey = createJsonTransport((url, options) =>
        fetchImpl(url, {
          ...options,
          headers: { ...options.headers, "Idempotency-Key": requestKey },
        }),
      );
      return withKey(`${BASE}/bookings`, {
        method: "POST",
        data,
        csrfToken: token,
      });
    },
    cash: (bookingId, data) =>
      client.request(`${BASE}/bookings/${encodeURIComponent(bookingId)}/cash`, {
        method: "POST",
        data,
      }),
    tickets: (bookingId) =>
      client.request(
        `/api/v1/tickets/driver/bookings/${encodeURIComponent(bookingId)}`,
      ),
  };
}
