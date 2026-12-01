import assert from "node:assert/strict";
import { test } from "node:test";
import { createSeatLayoutAccess } from "../../src/fleet/seat-layout-access.js";

const ADMIN = {
  id: "11111111-1111-4111-8111-111111111111",
  cooperative_id: "22222222-2222-4222-8222-222222222222",
  role: "COOPERATIVE_ADMIN",
};
function fixture() {
  let response = { user: ADMIN };
  let error;
  const calls = [];
  const revoked = [];
  const access = createSeatLayoutAccess({
    client: {
      async request(path) {
        calls.push(path);
        if (error) throw error;
        return response;
      },
    },
    onRevoked: (reason) => revoked.push(reason),
  });
  return {
    access,
    calls,
    revoked,
    user: (user) => {
      response = { user };
    },
    fail: (failure) => {
      error = failure;
    },
  };
}

test("solo una identidad administrativa completa habilita el editor", async () => {
  const f = fixture();
  assert.equal(f.access.allowed, false);
  assert.equal(await f.access.verify(), ADMIN);
  assert.equal(f.access.allowed, true);
  await f.access.verify();
  assert.deepEqual(f.calls, ["/api/v1/auth/me", "/api/v1/auth/me"]);
  assert.equal(f.revoked.length, 0);
});
for (const user of [
  null,
  { ...ADMIN, role: "CLERK" },
  { ...ADMIN, role: "SYSTEM_ADMIN" },
  { ...ADMIN, role: "CUSTOMER" },
  { ...ADMIN, id: "" },
  { ...ADMIN, cooperative_id: null },
]) {
  test(`una identidad sin permiso se bloquea: ${JSON.stringify(user)}`, async () => {
    const f = fixture();
    f.user(user);
    await assert.rejects(f.access.verify(), { status: 403 });
    assert.equal(f.access.allowed, false);
    assert.equal(f.revoked.length, 1);
  });
}
for (const patch of [
  { id: "33333333-3333-4333-8333-333333333333" },
  { cooperative_id: "33333333-3333-4333-8333-333333333333" },
  { role: "CLERK" },
]) {
  test(`cambiar identidad retira permisos y no recupera el borrador con la sesión anterior: ${JSON.stringify(patch)}`, async () => {
    const f = fixture();
    await f.access.verify();
    f.user({ ...ADMIN, ...patch });
    await assert.rejects(f.access.verify(), { status: 403 });
    f.user(ADMIN);
    await assert.rejects(f.access.verify(), { status: 403 });
    assert.equal(f.access.allowed, false);
    assert.equal(f.calls.length, 2);
    assert.equal(f.revoked.length, 1);
  });
}
for (const status of [401, 403]) {
  test(`un ${status} retira permiso una sola vez y no reintenta escrituras con otro usuario`, async () => {
    const f = fixture();
    await f.access.verify();
    f.fail(Object.assign(new Error("sin acceso"), { status }));
    await assert.rejects(f.access.verify(), { status });
    assert.equal(f.access.allowed, false);
    await assert.rejects(f.access.verify(), { status });
    assert.equal(f.revoked.length, 1);
    assert.equal(f.calls.length, 2);
  });
}
test("un error recuperable no descarta la identidad o el borrador válido", async () => {
  const f = fixture();
  await f.access.verify();
  f.fail(new TypeError("sin conexión"));
  await assert.rejects(f.access.verify(), TypeError);
  assert.equal(f.access.allowed, true);
  assert.equal(f.revoked.length, 0);
  f.fail(null);
  await f.access.verify();
  assert.equal(f.access.allowed, true);
});
test("un rechazo en la API de plantillas retira acceso aunque auth/me hubiera aprobado", async () => {
  const f = fixture();
  await f.access.verify();
  f.access.revoke({ status: 403 });
  assert.equal(f.access.allowed, false);
  assert.equal(f.revoked.length, 1);
  await assert.rejects(f.access.verify(), { status: 403 });
});
