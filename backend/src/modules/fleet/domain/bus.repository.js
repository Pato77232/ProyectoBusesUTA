/**
 * Puerto transaccional. create recibe id/cooperativeId de servidor, metadatos,
 * configuración derivada de catálogo y referencias de fotos de servidor.
 * beforeCommit promueve archivos ya preparados; si falla, no se confirma la BD.
 * Un COMMIT incierto lanza BUS_REGISTRATION_COMMIT_UNKNOWN: el consumidor debe
 * conservar los archivos hasta reconciliar, no ejecutar limpieza destructiva.
 * Las lecturas siempre filtran por cooperativeId y devuelven resúmenes sin VIN,
 * fotos ni plantilla. Un identificador inválido equivale a un bus inexistente.
 */
class BusRepository {
  async create() {
    throw new Error('BusRepository.create debe implementarse.');
  }

  async findById() {
    throw new Error('BusRepository.findById debe implementarse.');
  }

  async listByCooperative() {
    throw new Error('BusRepository.listByCooperative debe implementarse.');
  }

  async listAdminBuses() {
    throw new Error('BusRepository.listAdminBuses debe implementarse.');
  }

  async findAdminDetails() {
    throw new Error('BusRepository.findAdminDetails debe implementarse.');
  }

  async findPhotoById() {
    throw new Error('BusRepository.findPhotoById debe implementarse.');
  }

  async listByBusGroup() {
    throw new Error('BusRepository.listByBusGroup debe implementarse.');
  }

  async listSeats() {
    throw new Error('BusRepository.listSeats debe implementarse.');
  }

  /** FLEET-11: devuelve `{ id, status }` o null si el bus no es de la cooperativa. */
  async updateStatus() {
    throw new Error('BusRepository.updateStatus debe implementarse.');
  }
}

module.exports = BusRepository;
