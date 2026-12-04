// FLEET-11 (CRF-000001): solo los buses activos se programan. Fleet siempre informa el estado;
// un resumen sin estado se trata como activo para no reinterpretar datos anteriores.
const INACTIVE = 'INACTIVE';

function isActiveBus(bus) {
  return bus?.status !== INACTIVE;
}

function inactiveBusMessage(bus) {
  const unit = Number.isSafeInteger(bus?.unitNumber) ? `La unidad ${bus.unitNumber}` : 'El bus';
  const plate = typeof bus?.plate === 'string' && bus.plate ? ` (${bus.plate})` : '';
  return `${unit}${plate} está inactiva. Reemplázala por una unidad activa o actívala en la flota.`;
}

module.exports = { isActiveBus, inactiveBusMessage };
