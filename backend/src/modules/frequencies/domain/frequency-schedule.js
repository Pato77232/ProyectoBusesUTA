const { FrequencyValidationError } = require('./frequency-error');
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const DAY_MINUTES = 1440;

function createFrequencySchedule(departureTime, arrivalTime, stopTimes, stopCount) {
  const invalid = () => {
    throw new FrequencyValidationError();
  };
  const minutes = (time) => {
    if (typeof time !== 'string' || !TIME.test(time)) return invalid();
    const [hours, mins] = time.split(':').map(Number);
    return hours * 60 + mins;
  };
  if (!Array.isArray(stopTimes) || stopTimes.length !== stopCount) return invalid();
  let previous = minutes(departureTime);
  const points = [{ position: 0, departureMinutes: previous }];
  const next = (time) => {
    let value = minutes(time);
    if (value < previous) value += DAY_MINUTES;
    if (value < previous || value >= minutes(departureTime) + DAY_MINUTES) return invalid();
    previous = value;
    return value;
  };
  for (const [index, stop] of stopTimes.entries()) {
    if (!stop || Object.keys(stop).some((key) => !['arrival_time', 'departure_time'].includes(key)))
      return invalid();
    points.push({
      position: index + 1,
      arrivalMinutes: next(stop.arrival_time),
      departureMinutes: next(stop.departure_time),
    });
  }
  const arrivalMinutes = next(arrivalTime);
  if (arrivalMinutes <= points[0].departureMinutes) return invalid();
  points.push({ position: points.length, arrivalMinutes });
  return { arrivalTime, points };
}
module.exports = createFrequencySchedule;
