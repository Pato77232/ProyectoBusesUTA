const {
  seatTypeData,
  seatTypeId,
  seatTypeStatus,
  assertActor,
  SeatTypeError,
} = require('../domain/seat-type');
function seatTypeManagement({ repository }) {
  return {
    async list(query, actor) {
      const cooperativeId = assertActor(actor);
      if (
        !query ||
        Object.keys(query).some((key) => key !== 'status') ||
        (query.status !== undefined && !['ACTIVE', 'INACTIVE'].includes(query.status))
      )
        throw new SeatTypeError();
      return repository.list(cooperativeId, query.status);
    },
    async create(input, actor) {
      return repository.create(assertActor(actor), seatTypeData(input));
    },
    async update(id, input, actor) {
      return repository.update(assertActor(actor), seatTypeId(id), seatTypeData(input, true));
    },
    async setStatus(id, input, actor) {
      return repository.setStatus(assertActor(actor), seatTypeId(id), seatTypeStatus(input));
    },
  };
}
module.exports = seatTypeManagement;
