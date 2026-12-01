class SeatLayoutRepository {
  async list(cooperativeId) {
    throw new Error('Implementar list con aislamiento.');
  }
  async find(id, cooperativeId, version) {
    throw new Error('Implementar find con aislamiento.');
  }
  async save(layout, cooperativeId, expectedVersion) {
    throw new Error('Implementar save con control de versión.');
  }
}
module.exports = SeatLayoutRepository;
