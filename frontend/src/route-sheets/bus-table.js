// CRF-000071: tabla por bus de la hoja. Filas = buses; columnas = días del ciclo.
// Los buses que más días cubren van arriba; los que menos cubren (reserva) quedan al final. Se deriva de las agendas del modelo, así sirve para hojas generadas
// y para programación manual.

const DAY_MS = 86_400_000;
export const MIN_RESERVE_BUSES = 2;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function dayList(start, length) {
  const first = Date.parse(`${start}T00:00:00Z`);
  return Array.from({ length }, (_, index) =>
    new Date(first + index * DAY_MS).toISOString().slice(0, 10),
  );
}

function serviceLabel(frequency, departureAt) {
  const time = String(departureAt).slice(11, 16);
  if (!frequency) return time;
  return `${frequency.origin} → ${frequency.destination} · ${time}`;
}

function unitOf(context, busId) {
  return context.buses?.find((bus) => bus.id === busId)?.unitNumber;
}

export function busTable(context, model) {
  const agendas = model?.agendas ?? [];
  const length = Number(model?.cycleLengthDays);
  if (
    !agendas.length ||
    !DATE.test(model?.cycleStartDate ?? "") ||
    !Number.isInteger(length) ||
    length < 1
  )
    return null;
  const days = dayList(model.cycleStartDate, length);
  const frequencies = new Map(
    (context.frequencies ?? []).map((frequency) => [frequency.id, frequency]),
  );
  const rows = agendas.map((agenda) => {
    const cells = days.map((day) => {
      const services = agenda.activities.filter(
        (activity) =>
          activity.kind === "SERVICE" &&
          String(activity.departureAt).slice(0, 10) === day,
      );
      if (!services.length) return { kind: "rest", label: "Descanso" };
      return {
        kind: "service",
        label: services
          .map((activity) =>
            serviceLabel(
              frequencies.get(activity.frequencyId),
              activity.departureAt,
            ),
          )
          .join(" · "),
      };
    });
    return {
      busId: agenda.busId,
      unit: unitOf(context, agenda.busId) ?? "?",
      cells,
      serviceDays: cells.filter((cell) => cell.kind === "service").length,
    };
  });
  rows.sort(
    (a, b) =>
      b.serviceDays - a.serviceDays ||
      String(a.unit).localeCompare(String(b.unit), "es", { numeric: true }),
  );
  // Reserva por día: buses sin servicio ese día. La rotación cambia cada día, así que
  // la reserva se mide por día y no se fija a un bus.
  const reservePerDay = days.map(
    (_, day) => rows.filter((row) => row.cells[day].kind === "rest").length,
  );
  const reserveCount = Math.min(...reservePerDay);
  return {
    days,
    rows,
    reservePerDay,
    reserveCount,
    warning:
      reserveCount < MIN_RESERVE_BUSES
        ? `Faltan ${MIN_RESERVE_BUSES - reserveCount} bus(es) de reserva: cada día deben quedar al menos ${MIN_RESERVE_BUSES} buses sin servicio.`
        : null,
  };
}
