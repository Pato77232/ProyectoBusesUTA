const MILLISECONDS_PER_MINUTE = 60_000;

export function formatTripDuration(boardingAt, arrivalAt) {
  if (typeof boardingAt !== "string" || typeof arrivalAt !== "string")
    return null;

  const start = Date.parse(boardingAt);
  const end = Date.parse(arrivalAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
    return null;

  const totalMinutes = Math.ceil((end - start) / MILLISECONDS_PER_MINUTE);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours && minutes) return `${hours} h ${minutes} min`;
  if (hours) return `${hours} h`;
  return `${minutes} min`;
}
