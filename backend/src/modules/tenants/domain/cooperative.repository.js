/** Puerto: create(data) devuelve la cooperativa persistida o CooperativeError de duplicado. */
class CooperativeRepository {
  async create() {
    throw new Error('CooperativeRepository.create debe implementarse.');
  }

  /**
   * TENANTS-02: crea la cooperativa y llama a createAdmin(executor, cooperativeId) en la misma
   * transacción. Devuelve { cooperative, admin }; cualquier error revierte ambos.
   */
  async createWithAdmin() {
    throw new Error('CooperativeRepository.createWithAdmin debe implementarse.');
  }

  async listSummary() {
    throw new Error('CooperativeRepository.listSummary debe implementarse.');
  }

  async findById() {
    throw new Error('CooperativeRepository.findById debe implementarse.');
  }

  async update() {
    throw new Error('CooperativeRepository.update debe implementarse.');
  }

  async setStatus() {
    throw new Error('CooperativeRepository.setStatus debe implementarse.');
  }

  async listForExport() {
    throw new Error('CooperativeRepository.listForExport debe implementarse.');
  }
}
module.exports = CooperativeRepository;
