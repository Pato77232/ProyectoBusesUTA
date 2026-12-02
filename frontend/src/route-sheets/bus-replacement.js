// CRF-000049 (A-05): reemplazo del bus averiado en una hoja publicada.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOCAL_MINUTE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
// Ecuador continental no usa horario de verano.
const ECUADOR_OFFSET = "-05:00";
export const MAX_REASON_LENGTH = 500;

export function busLabel(bus) {
  return `Unidad ${bus.unitNumber} · ${bus.plate}`;
}

export function readBuses(response) {
  const buses = response?.buses;
  if (!Array.isArray(buses)) return [];
  return buses
    .filter(
      (bus) =>
        UUID.test(bus?.id ?? "") &&
        typeof bus.plate === "string" &&
        Number.isSafeInteger(bus.unitNumber),
    )
    .sort((a, b) => a.unitNumber - b.unitNumber);
}

export function buildReplacementBody({ fromBusId, toBusId, from, reason }) {
  const text = typeof reason === "string" ? reason.trim() : "";
  if (!UUID.test(fromBusId ?? ""))
    return { error: "Elige el bus averiado.", field: "fromBusId" };
  if (!UUID.test(toBusId ?? ""))
    return { error: "Elige el bus de reemplazo.", field: "toBusId" };
  if (fromBusId === toBusId)
    return {
      error: "El bus de reemplazo debe ser distinto del bus averiado.",
      field: "toBusId",
    };
  if (!LOCAL_MINUTE.test(from ?? ""))
    return { error: "Indica desde qué fecha y hora rige.", field: "from" };
  if (!text)
    return { error: "Escribe el motivo del reemplazo.", field: "reason" };
  if (text.length > MAX_REASON_LENGTH)
    return {
      error: `El motivo admite hasta ${MAX_REASON_LENGTH} caracteres.`,
      field: "reason",
    };
  return {
    body: {
      fromBusId,
      toBusId,
      effectiveFrom: `${from}:00${ECUADOR_OFFSET}`,
      reason: text,
    },
  };
}

function localTime(iso) {
  const local = new Date(Date.parse(iso) - 5 * 60 * 60 * 1000).toISOString();
  return `${local.slice(8, 10)}/${local.slice(5, 7)} ${local.slice(11, 16)}`;
}

export function describeReplacement(replacement, buses) {
  const name = (id) => {
    const bus = buses.find((item) => item.id === id);
    return bus ? busLabel(bus) : "el bus elegido";
  };
  const trips = replacement.affectedTrips ?? [];
  const times = trips.map((trip) => localTime(trip.departureAt)).join(", ");
  return `Listo: ${trips.length === 1 ? "1 salida pasó" : `${trips.length} salidas pasaron`} de ${name(replacement.fromBusId)} a ${name(replacement.toBusId)} (${times}). Los pasajeros conservan su asiento.`;
}

function fillSelect(select, buses, placeholder) {
  const option = (value, text) => {
    const element = select.ownerDocument.createElement("option");
    element.value = value;
    element.textContent = text;
    return element;
  };
  select.replaceChildren(
    option("", placeholder),
    ...buses.map((bus) => option(bus.id, busLabel(bus))),
  );
}

export function mountBusReplacement({ document, client, sheetId }) {
  const section = document.querySelector("#bus-replacement");
  const form = document.querySelector("#bus-replacement-form");
  const status = document.querySelector("#bus-replacement-status");
  const submit = document.querySelector("#bus-replacement-submit");
  const fields = {
    fromBusId: document.querySelector("#replacement-from"),
    toBusId: document.querySelector("#replacement-to"),
    from: document.querySelector("#replacement-from-at"),
    reason: document.querySelector("#replacement-reason"),
  };
  let buses = [];
  let busy = false;
  const show = (mode, message) => {
    status.dataset.mode = mode;
    status.textContent = message;
  };
  const clearInvalid = () =>
    Object.values(fields).forEach((field) =>
      field.removeAttribute("aria-invalid"),
    );

  async function load() {
    if (!UUID.test(sheetId ?? "")) return;
    try {
      const editor = await client.request(
        `/api/v1/route-sheets/${sheetId}/editor`,
      );
      if (editor?.sheet?.status !== "PUBLISHED") return;
      buses = readBuses(await client.request("/api/v1/buses"));
      fillSelect(fields.fromBusId, buses, "Elige el bus averiado");
      fillSelect(fields.toBusId, buses, "Elige el bus de reemplazo");
      section.hidden = false;
    } catch {
      section.hidden = true;
    }
  }

  async function send(event) {
    event.preventDefault();
    if (busy) return;
    clearInvalid();
    const values = Object.fromEntries(
      Object.entries(fields).map(([key, field]) => [key, field.value]),
    );
    const result = buildReplacementBody(values);
    if (result.error) {
      fields[result.field].setAttribute("aria-invalid", "true");
      fields[result.field].focus();
      show("invalid", result.error);
      return;
    }
    busy = true;
    submit.disabled = true;
    show("loading", "Reemplazando el bus…");
    try {
      const { replacement } = await client.request(
        `/api/v1/route-sheets/${sheetId}/bus-replacements`,
        { method: "POST", data: result.body },
      );
      form.reset();
      show("success", describeReplacement(replacement, buses));
    } catch (error) {
      show(
        "error",
        error?.message || "No se pudo reemplazar el bus. Inténtalo otra vez.",
      );
    } finally {
      busy = false;
      submit.disabled = false;
    }
  }

  form.addEventListener("submit", send);
  return { load };
}
