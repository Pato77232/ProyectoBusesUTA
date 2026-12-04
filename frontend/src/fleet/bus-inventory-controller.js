import {
  ACTIVE,
  INACTIVE,
  isKnownStatus,
  statusChange,
  statusErrorMessage,
} from "./bus-status.js";

const SESSION = "/api/v1/auth/me";
const BUSES = "/api/v1/buses";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isBusSummary(bus) {
  return (
    UUID.test(bus?.id ?? "") &&
    UUID.test(bus.busGroupId ?? "") &&
    isKnownStatus(bus.status) &&
    typeof bus.plate === "string" &&
    Number.isSafeInteger(bus.unitNumber) &&
    Number.isSafeInteger(bus.capacity) &&
    Number.isSafeInteger(bus.photoCount) &&
    typeof bus.busGroupName === "string"
  );
}

function isBusDetails(bus) {
  return (
    isBusSummary({
      ...bus,
      busGroupId: bus?.busGroup?.id,
      busGroupName: bus?.busGroup?.name,
      photoCount: bus?.photos?.length,
    }) &&
    typeof bus.vin === "string" &&
    typeof bus.bodyworkBrand === "string" &&
    typeof bus.color === "string" &&
    typeof bus.busGroup?.name === "string" &&
    Array.isArray(bus.seats) &&
    Array.isArray(bus.photos) &&
    bus.photos.every(
      (photo) =>
        UUID.test(photo?.id ?? "") &&
        ["image/jpeg", "image/png"].includes(photo.contentType) &&
        Number.isSafeInteger(photo.size) &&
        Number.isSafeInteger(photo.order),
    ) &&
    bus.seats.every(
      (seat) =>
        UUID.test(seat?.seatId ?? "") &&
        Number.isSafeInteger(seat.label) &&
        Number.isSafeInteger(seat.deck) &&
        ["NORMAL", "VIP", "ACCESSIBLE"].includes(seat.category) &&
        typeof seat.offered === "boolean",
    )
  );
}

function isAdmin(user) {
  return (
    user?.role === "COOPERATIVE_ADMIN" &&
    UUID.test(user.id ?? "") &&
    UUID.test(user.cooperative_id ?? "")
  );
}

function createBusInventoryController({
  client,
  view,
  location = globalThis.location,
}) {
  let inventory = [];
  let selectedGroup = null;
  let ready = false;

  function reset() {
    inventory = [];
    selectedGroup = null;
    ready = false;
  }

  function renderList() {
    const groups = new Map(
      inventory.map((bus) => [
        bus.busGroupId,
        {
          id: bus.busGroupId,
          name: bus.busGroupName,
        },
      ]),
    );
    if (selectedGroup && !groups.has(selectedGroup.id))
      groups.set(selectedGroup.id, selectedGroup);
    view.filters(
      [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, "es")),
      selectedGroup?.id ?? "",
      inventory.length,
    );
    view.showList(
      selectedGroup
        ? inventory.filter((bus) => bus.busGroupId === selectedGroup.id)
        : inventory,
    );
  }

  function filterByGroup(groupId) {
    if (!ready) return;
    const bus = inventory.find((item) => item.busGroupId === groupId);
    if (groupId !== "" && !bus) return;
    selectedGroup = bus ? { id: bus.busGroupId, name: bus.busGroupName } : null;
    renderList();
  }

  async function verifySession() {
    const { user } = (await client.request(SESSION)) ?? {};
    if (!isAdmin(user)) {
      view.blocked(
        "Necesitas una sesión de administrador de cooperativa para consultar los buses.",
      );
      return false;
    }
    return true;
  }

  function accessError(error) {
    reset();
    if (error?.status === 401)
      view.signedOut("Tu sesión no está disponible o venció. Inicia sesión.");
    else if (error?.status === 403)
      view.blocked("No tienes permiso para consultar estos buses.");
    else if (error?.status === 404)
      view.notFound(
        "El bus o sus fotografías ya no están disponibles. Vuelve al inventario.",
      );
    else
      view.failed(
        "No pudimos cargar el inventario. Comprueba la conexión e inténtalo de nuevo.",
      );
  }

  async function start() {
    reset();
    view.loading("Comprobando tu sesión…");
    try {
      if (!(await verifySession())) return;
      const busId = new URLSearchParams(location.search).get("id");
      if (busId) {
        await showDetails(busId);
        return;
      }
      await loadList();
    } catch (error) {
      accessError(error);
    }
  }

  async function loadList() {
    const { buses } = (await client.request(BUSES)) ?? {};
    if (!Array.isArray(buses) || !buses.every(isBusSummary))
      throw new Error("La respuesta de buses no es válida.");
    inventory = buses;
    ready = true;
    renderList();
  }

  /** FLEET-11: la vista ya pidió confirmación; aquí solo se envía y se refresca. */
  async function changeStatus(bus, target) {
    if (![ACTIVE, INACTIVE].includes(target) || !UUID.test(bus?.id ?? ""))
      return;
    try {
      const { bus: updated } =
        (await client.request(`${BUSES}/${encodeURIComponent(bus.id)}/status`, {
          method: "PATCH",
          data: { status: target },
        })) ?? {};
      if (updated?.id !== bus.id || updated.status !== target)
        throw new Error("La respuesta del cambio de estado no es válida.");
      await loadList();
      view.notice(statusChange(bus, target).done);
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) accessError(error);
      else view.statusFailed(statusErrorMessage(error));
    }
  }

  async function showDetails(busId) {
    const { bus } =
      (await client.request(`${BUSES}/${encodeURIComponent(busId)}`)) ?? {};
    if (!isBusDetails(bus) || bus.id.toLowerCase() !== busId.toLowerCase())
      throw new Error("La ficha del bus no está completa.");
    view.showDetails(bus);
  }

  return { start, changeStatus, filterByGroup };
}

export { createBusInventoryController };
