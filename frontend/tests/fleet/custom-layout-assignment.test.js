import test from "node:test";
import assert from "node:assert/strict";
import { createBusController } from "../../src/fleet/bus-controller.js";

test("una plantilla privada no disponible orienta a recargar sin confundirla con un grupo eliminado", async () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const calls = [];
  const messages = [];
  const client = {
    async request(path) {
      calls.push(path);
      if (path === "/api/v1/auth/me")
        return { user: { id, cooperative_id: id, role: "COOPERATIVE_ADMIN" } };
      throw Object.assign(new Error("Plantilla no disponible"), {
        status: 404,
        code: "SEAT_LAYOUT_NOT_FOUND",
      });
    },
  };
  const view = { busy() {}, status: (message) => messages.push(message) };
  await createBusController({ client, view }).submit({ seatLayoutId: id }, []);
  assert.deepEqual(calls, ["/api/v1/auth/me", "/api/v1/buses"]);
  assert.match(messages.at(-1), /plantilla.*Recarga/i);
});
