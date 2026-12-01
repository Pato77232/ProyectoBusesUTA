import { instant, localTime } from "./editor-model.js";

const MIN_REST_ROWS = 2;
const DAY_MS = 86_400_000;

export function buildRotationCalendar({ buses, frequencies, cycleStartDate }) {
  if (!frequencies.length)
    return { message: "El grupo no tiene frecuencias registradas activas." };
  const restCount = buses.length - frequencies.length;
  if (restCount < MIN_REST_ROWS)
    return {
      message: `Faltan ${frequencies.length + MIN_REST_ROWS - buses.length} buses activos: se necesitan ${frequencies.length + MIN_REST_ROWS} para ${frequencies.length} frecuencias registradas y dos descansos.`,
    };

  let start;
  try {
    start = Date.parse(instant(`${cycleStartDate}T00:00`));
  } catch {
    return {
      message: "Introduce una fecha válida para iniciar el calendario.",
    };
  }
  const orderedBuses = [...buses].sort(
    (a, b) => a.unitNumber - b.unitNumber || a.id.localeCompare(b.id),
  );
  const days = orderedBuses.map((_, index) =>
    localTime(new Date(start + index * DAY_MS).toISOString()).slice(0, 10),
  );
  const rows = [...frequencies]
    .sort(
      (a, b) =>
        a.departureTime.localeCompare(b.departureTime) ||
        a.id.localeCompare(b.id),
    )
    .map((frequency) => ({
      label: `${frequency.origin} → ${frequency.destination} · ${frequency.departureTime}`,
    }));
  for (let index = 1; index <= restCount; index++)
    rows.push({ label: `Descanso ${index} · día completo` });

  return {
    days,
    rows: rows.map(({ label }, row) => ({
      label,
      buses: days.map(
        (_, day) =>
          orderedBuses[(row - day + days.length) % days.length].unitNumber,
      ),
    })),
  };
}
