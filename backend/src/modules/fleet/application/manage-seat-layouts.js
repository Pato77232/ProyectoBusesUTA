const { customSeatLayout, SeatLayoutError } = require('../domain/custom-seat-layout');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function tenant(actor) {
  if (actor?.role !== 'COOPERATIVE_ADMIN' || !UUID.test(actor.cooperative_id))
    throw new SeatLayoutError('FORBIDDEN', 'Acceso no permitido.', 403);
  return actor.cooperative_id;
}
function notFound() {
  return new SeatLayoutError('SEAT_LAYOUT_NOT_FOUND', 'La plantilla no está disponible.', 404);
}
function manageSeatLayouts({ repository, catalog, newId }) {
  return {
    async list(actor) {
      return repository.list(tenant(actor));
    },
    async get(id, actor) {
      const cooperativeId = tenant(actor);
      const base = (await catalog.list()).find((layout) => layout.id === id);
      const layout = base || (UUID.test(id) && (await repository.find(id, cooperativeId)));
      if (!layout) throw notFound();
      return layout;
    },
    async create(input, actor) {
      const cooperativeId = tenant(actor);
      if (input?.expectedVersion !== undefined)
        throw new SeatLayoutError(
          'SEAT_LAYOUT_INVALID',
          'Una plantilla nueva no tiene versión anterior.',
          400,
        );
      return repository.save(customSeatLayout(input, newId(), 1), cooperativeId, 0);
    },
    async update(id, input, actor) {
      const cooperativeId = tenant(actor);
      if (!UUID.test(id) || !(await repository.find(id, cooperativeId))) throw notFound();
      if (!Number.isSafeInteger(input?.expectedVersion) || input.expectedVersion < 1)
        throw new SeatLayoutError(
          'SEAT_LAYOUT_INVALID',
          'Indica la versión que estás editando.',
          400,
        );
      const layout = customSeatLayout(input, id, input.expectedVersion + 1);
      const saved = await repository.save(layout, cooperativeId, input.expectedVersion);
      if (!saved)
        throw new SeatLayoutError(
          'SEAT_LAYOUT_CONFLICT',
          'La plantilla cambió. Conserva tu borrador como copia o recarga la versión actual.',
          409,
        );
      return saved;
    },
  };
}
module.exports = manageSeatLayouts;
