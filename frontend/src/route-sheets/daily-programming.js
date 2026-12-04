import { buildRotationCalendar } from "./rotation-calendar.js";
import { instant } from "./editor-model.js";
const DAY = 86_400_000;
const MINUTE = 60_000;

export function createDailyProgramming(context, newId, previous) {
  const buses = context.buses.filter((b) => b.status === "ACTIVE");
  const frequencies = context.frequencies.filter((f) => f.status === "ACTIVE");
  const calendar = buildRotationCalendar({
    buses,
    frequencies,
    cycleStartDate: context.sheet.routeDate,
  });
  if (calendar.message) throw new Error(calendar.message);
  const ordered = [...buses].sort(
    (a, b) => a.unitNumber - b.unitNumber || a.id.localeCompare(b.id),
  );
  const sorted = [...frequencies].sort(
    (a, b) =>
      a.departureTime.localeCompare(b.departureTime) ||
      a.id.localeCompare(b.id),
  );
  const rows =
    previous?.rotationCalendar?.rows ??
    calendar.rows.map((_, row) => ({
      frequencyId: sorted[row]?.id ?? null,
      busIds: calendar.days.map(
        (_, day) => ordered[(row - day + ordered.length) % ordered.length].id,
      ),
    }));
  const base = Date.parse(instant(context.sheet.routeDate + "T00:00"));
  const model = {
    cycleStartDate: context.sheet.routeDate,
    cycleLengthDays: String(buses.length),
    requiredServices: [],
    agendas: [],
    rotationCalendar: { rows: globalThis.structuredClone(rows) },
  };
  const oldService = (frequencyId, date) =>
    previous?.requiredServices.find(
      (s) => s.frequencyId === frequencyId && s.date === date,
    );
  model.agendas = ordered.map((b) => ({
    busId: b.id,
    initialAvailability: {
      availableAt: context.sheet.routeDate + "T00:00",
      locationKey: "Calendario diario",
    },
    activities: [],
    blocks: [],
  }));
  const local = (ms) =>
    new Date(ms - 5 * 60 * MINUTE).toISOString().slice(0, -1);
  rows.forEach((row, rowIndex) =>
    row.busIds.forEach((busId, day) => {
      const agenda = model.agendas.find((a) => a.busId === busId);
      if (!agenda)
        throw new Error("El catálogo de buses cambió. Vuelve a generar.");
      const start = base + day * DAY;
      const date = local(start).slice(0, 10);
      if (row.frequencyId === null) {
        const old = previous?.agendas
          .flatMap((a) => a.blocks)
          .find(
            (b) =>
              b.startAt === local(start) &&
              b.reason === `Descanso ${rowIndex - sorted.length + 1}`,
          );
        agenda.blocks.push({
          id: old?.id ?? newId(),
          kind: "REST",
          startAt: local(start),
          endAt: local(start + DAY),
          reason: `Descanso ${rowIndex - sorted.length + 1}`,
        });
        return;
      }
      const frequency = sorted.find((f) => f.id === row.frequencyId);
      if (!frequency?.schedule)
        throw new Error(
          "Completa los horarios de llegada y paradas en Frecuencias antes de generar.",
        );
      const service = oldService(frequency.id, date);
      const id = service?.id ?? newId();
      model.requiredServices.push({
        id,
        frequencyId: frequency.id,
        date,
        locked: true,
      });
      const old = previous?.agendas
        .flatMap((a) => a.activities)
        .find((a) => a.requiredServiceId === id);
      const points = frequency.schedule.points.map((p) => ({
        position: p.position,
        ...(p.arrivalMinutes !== undefined && {
          arrivalAt: local(start + p.arrivalMinutes * MINUTE),
        }),
        ...(p.departureMinutes !== undefined && {
          departureAt: local(start + p.departureMinutes * MINUTE),
        }),
      }));
      agenda.activities.push({
        id: old?.id ?? newId(),
        kind: "SERVICE",
        requiredServiceId: id,
        frequencyId: frequency.id,
        departureAt: points[0].departureAt,
        arrivalAt: points.at(-1).arrivalAt,
        preparationMinutes: "0",
        points,
        locked: true,
      });
    }),
  );
  return model;
}

export function dailyCalendar(model, context) {
  if (!model?.rotationCalendar) return null;
  const start = Date.parse(instant(model.cycleStartDate + "T00:00"));
  return {
    days: Array.from({ length: Number(model.cycleLengthDays) }, (_, day) =>
      new Date(start + day * DAY - 5 * 60 * MINUTE).toISOString().slice(0, 10),
    ),
    rows: model.rotationCalendar.rows.map((r, index) => {
      const f = context.frequencies.find((v) => v.id === r.frequencyId);
      return {
        reserve: !f,
        label: f
          ? `${f.origin} → ${f.destination} · ${f.departureTime}`
          : `Descanso ${index - model.rotationCalendar.rows.filter((v) => v.frequencyId !== null).length + 1} · día completo`,
        buses: r.busIds.map(
          (id) => context.buses.find((b) => b.id === id)?.unitNumber ?? "?",
        ),
        busIds: r.busIds,
      };
    }),
  };
}
