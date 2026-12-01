// C-09: el editor pertenece a una identidad administrativa, no solo a una pestaña.
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function createSeatLayoutAccess({ client, onRevoked }) {
  let actor = null;
  let allowed = false;
  let rejection = null;

  function revoke(error) {
    if (rejection) return;
    rejection = error;
    actor = null;
    allowed = false;
    onRevoked(error);
  }

  async function verify() {
    if (rejection) throw rejection;
    try {
      const { user } = (await client.request("/api/v1/auth/me")) ?? {};
      if (
        user?.role !== "COOPERATIVE_ADMIN" ||
        !UUID.test(user.id ?? "") ||
        !UUID.test(user.cooperative_id ?? "")
      )
        throw Object.assign(
          new Error(
            "La configuración de plantillas es solo para administradores de cooperativa.",
          ),
          { status: 403, role: user?.role },
        );
      if (
        actor &&
        (actor.id !== user.id || actor.cooperativeId !== user.cooperative_id)
      )
        throw Object.assign(
          new Error(
            "La sesión cambió. Inicia sesión de nuevo antes de configurar plantillas.",
          ),
          { status: 403 },
        );
      actor = { id: user.id, cooperativeId: user.cooperative_id };
      allowed = true;
      return user;
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) revoke(error);
      throw error;
    }
  }

  return {
    verify,
    revoke,
    get allowed() {
      return allowed;
    },
  };
}
