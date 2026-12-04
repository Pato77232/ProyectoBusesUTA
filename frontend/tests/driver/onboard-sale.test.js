// CRF-000030 T5: venta a bordo del chofer, un asiento en efectivo y sin datos del pasajero.
import test from "node:test";
import assert from "node:assert/strict";
import {
  readRoute,
  freeSeats,
  readQuote,
} from "../../src/driver/onboard-sale-model.js";
import { createOnboardSaleController } from "../../src/driver/onboard-sale-controller.js";

const TRIP = "11111111-1111-4111-8111-111111111111";
const route = {
  trip: {
    tripId: TRIP,
    routePoints: [
      { position: 0, locationKey: "Ambato" },
      { position: 1, locationKey: "Latacunga" },
    ],
    segments: [{ fromPosition: 0, toPosition: 1, amountCents: 450 }],
  },
};

test("arma los tramos con sus paradas y rechaza respuestas inválidas", () => {
  const { segments } = readRoute(route);
  assert.equal(segments.length, 1);
  assert.match(segments[0].label, /^Ambato → Latacunga · desde /);
  assert.throws(() => readRoute({}));
  assert.throws(() =>
    readRoute({
      trip: {
        ...route.trip,
        segments: [{ fromPosition: 1, toPosition: 0, amountCents: 1 }],
      },
    }),
  );
});

test("solo ofrece asientos libres, ordenados por número", () => {
  const seats = freeSeats(
    {
      seats: [
        { seatId: "b", label: 2 },
        { seatId: "a", label: 1 },
        { seatId: "c", label: 3 },
      ],
    },
    {
      seats: [
        { seatId: "a", status: "AVAILABLE" },
        { seatId: "b", status: "AVAILABLE" },
        { seatId: "c", status: "SOLD" },
      ],
    },
  );
  assert.deepEqual(
    seats.map((s) => s.label),
    [1, 2],
  );
  assert.throws(() =>
    readQuote({ summary: { totals: {} }, summaryRevision: "r" }),
  );
});

function setup({ role = "DRIVER", fail } = {}) {
  const calls = [];
  const renders = [];
  let id = 0;
  const api = {
    session: async () => ({ user: { role } }),
    route: async () => route,
    seatMap: async () => ({ seats: [{ seatId: "a", label: 1 }] }),
    availability: async () => ({
      seats: [{ seatId: "a", status: "AVAILABLE" }],
    }),
    summary: async (data) => {
      calls.push(["summary", data]);
      return {
        summary: { totals: { totalPriceCents: 450 } },
        summaryRevision: "rev",
      };
    },
    create: async (data, key) => {
      calls.push(["create", data, key]);
      if (fail) throw fail;
      return { booking: { bookingId: "venta" } };
    },
    cash: async (bookingId, data) => {
      calls.push(["cash", bookingId, data]);
      return { sale: { status: "SOLD" } };
    },
    tickets: async () => ({
      tickets: [
        {
          code: "ABC",
          qrSvg: "<svg/>",
          totalPriceCents: 450,
          passenger: { kind: "ONBOARD", displayName: "Pasajero a bordo" },
        },
      ],
    }),
  };
  const controller = createOnboardSaleController({
    api,
    view: { render: (state) => renders.push(state) },
    tripId: TRIP,
    newId: () => `id-${++id}`,
  });
  return { calls, renders, controller };
}

test("vende el asiento elegido: cotiza, crea con clave, cobra el total y muestra el QR", async () => {
  const { calls, renders, controller } = setup();
  await controller.start();
  await controller.selectSegment(0);
  await controller.quote("a");
  await controller.confirm();
  assert.deepEqual(calls[0], [
    "summary",
    { tripId: TRIP, fromPosition: 0, toPosition: 1, seatId: "a" },
  ]);
  assert.deepEqual(calls[1][1], {
    tripId: TRIP,
    fromPosition: 0,
    toPosition: 1,
    seatId: "a",
    summaryAccepted: true,
    acceptedSummaryRevision: "rev",
  });
  assert.equal(calls[1][2], "id-1");
  assert.deepEqual(calls[2], [
    "cash",
    "venta",
    { cashReceiptId: "id-2", amountCents: 450 },
  ]);
  const last = renders.at(-1);
  assert.equal(last.ticket.code, "ABC");
  assert.equal(last.ticket.seatLabel, 1);
  assert.deepEqual(last.seats, []);
  for (const [, data] of calls)
    for (const field of ["fullName", "identificationNumber", "birthDate"])
      assert.equal(typeof data === "object" && field in data, false);
});

test("un reintento tras un fallo usa las mismas claves", async () => {
  const fail = Object.assign(new Error("red"), { status: 503 });
  const { calls, renders, controller } = setup({ fail });
  await controller.start();
  await controller.selectSegment(0);
  await controller.quote("a");
  await controller.confirm();
  await controller.confirm();
  const keys = calls
    .filter(([kind]) => kind === "create")
    .map(([, , key]) => key);
  assert.deepEqual(keys, ["id-1", "id-1"]);
  assert.ok(
    renders.at(-1).review,
    "la venta pendiente se conserva para reintentar",
  );
});

test("otro rol no ve la venta a bordo", async () => {
  const { renders, controller } = setup({ role: "CLERK" });
  await controller.start();
  assert.equal(renders.at(-1).mode, "forbidden");
});
