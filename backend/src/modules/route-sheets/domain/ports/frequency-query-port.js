class FrequencyQueryPort {
  async findActiveByCooperativeId(cooperativeId) {
    throw new Error('Method not implemented');
  }

  async findActiveByBusGroupId(busGroupId, cooperativeId) {
    throw new Error('Not implemented');
  }

  async findById(id, cooperativeId) {
    throw new Error('Method not implemented');
  }

  async findWithStops(frequencyId, cooperativeId) {
    throw new Error('Method not implemented');
  }
}

module.exports = FrequencyQueryPort;
