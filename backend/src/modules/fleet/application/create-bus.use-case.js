const { assertBusPlateFormat } = require('../domain/bus-plate');
const { createBusRegistrationData } = require('../domain/bus-registration');
const { SeatLayoutError } = require('../domain/custom-seat-layout');
const { createBusSeatConfiguration } = require('../domain/bus-seat-configuration');
const { BusRegistrationForbiddenError } = require('../domain/bus-registration-error');

function createBus({ catalog, persist, newId, layoutRepository, busCatalogRepository }) {
  return async ({ data: input, photos }, actor) => {
    if (actor?.role !== 'COOPERATIVE_ADMIN' || !actor?.cooperative_id) {
      throw new BusRegistrationForbiddenError();
    }
    assertBusPlateFormat(input?.plate);
    let data = createBusRegistrationData(input);
    if (busCatalogRepository) data = await busCatalogRepository.resolve(data);
    const layouts = await catalog.list();
    let layout = layouts.find(
      (entry) => entry.id === data.seatLayoutId && entry.version === data.seatLayoutVersion,
    );
    if (
      !layout &&
      layoutRepository &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        data.seatLayoutId,
      )
    ) {
      layout = await layoutRepository.find(
        data.seatLayoutId,
        actor.cooperative_id,
        data.seatLayoutVersion,
      );
      if (!layout)
        throw new SeatLayoutError(
          'SEAT_LAYOUT_NOT_FOUND',
          'La plantilla o su versión no está disponible.',
          404,
        );
    }
    const configuration = createBusSeatConfiguration(data, layout);
    return persist({
      id: newId(),
      cooperativeId: actor.cooperative_id,
      data,
      configuration,
      photos,
    });
  };
}

module.exports = createBus;
