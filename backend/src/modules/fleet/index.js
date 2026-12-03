const { PgBusCatalogRepository } = require('./infrastructure/pg-bus-catalog.repository');
const manageBusCatalogs = require('./application/manage-bus-catalogs');
const createBusCatalogRouter = require('./interfaces/bus-catalog-router');
const createBusGroup = require('./application/create-bus-group.use-case');
const listBusGroups = require('./application/list-bus-groups.use-case');
const PgBusGroupRepository = require('./infrastructure/pg-bus-group.repository');
const createRouter = require('./interfaces/bus-group-router');
const listSeatLayouts = require('./application/list-seat-layouts.use-case');
const StaticSeatLayoutCatalog = require('./infrastructure/static-seat-layout-catalog');
const createSeatLayoutRouter = require('./interfaces/seat-layout-router');
const path = require('node:path');
const os = require('node:os');
const { randomUUID } = require('node:crypto');
const logger = require('../../shared/logger');
const createBus = require('./application/create-bus.use-case');
const createPersistBusWithPhotos = require('./application/persist-bus-with-photos');
const listBusSeats = require('./application/list-bus-seats.use-case');
const PgBusRepository = require('./infrastructure/pg-bus.repository');
const LocalBusPhotoStorage = require('./infrastructure/local-bus-photo-storage');
const createBusRouter = require('./interfaces/bus-router');
const listBuses = require('./application/list-buses.use-case');
const getBusDetails = require('./application/get-bus-details.use-case');
const getBusPhoto = require('./application/get-bus-photo.use-case');
const createPublicBusPhotos = require('./application/public-bus-photos');
const PgSeatLayoutRepository = require('./infrastructure/pg-seat-layout.repository');
const manageSeatLayouts = require('./application/manage-seat-layouts');
const changeBusStatus = require('./application/change-bus-status.use-case');

const { PgSeatTypeRepository, initialize } = require('./infrastructure/pg-seat-type.repository');
const seatTypeManagement = require('./application/seat-type-management');
const createSeatTypeRouter = require('./interfaces/seat-type-router');

function createFleetModule({ pool, auth, env = process.env }) {
  if (env.NODE_ENV === 'production' && !env.BUS_PHOTO_STORAGE_DIR)
    throw new Error('Configura BUS_PHOTO_STORAGE_DIR para Fleet.');
  const busCatalogRepository = new PgBusCatalogRepository(pool);
  const repository = new PgBusGroupRepository(pool);
  const catalog = new StaticSeatLayoutCatalog();
  const listBases = listSeatLayouts({ catalog });
  const layoutRepository = new PgSeatLayoutRepository(pool);
  const management = manageSeatLayouts({
    repository: layoutRepository,
    catalog,
    newId: randomUUID,
  });
  const listLayouts = async (actor) => {
    const bases = await listBases();
    return actor ? [...bases, ...(await management.list(actor))] : bases;
  };
  const storage = new LocalBusPhotoStorage({
    root: env.BUS_PHOTO_STORAGE_DIR || path.join(os.homedir(), '.busesuta', 'fleet-photos'),
  });
  const busRepository = new PgBusRepository(pool);
  const persist = createPersistBusWithPhotos({
    repository: busRepository,
    storage,
    logger,
  });
  return {
    busCatalogRouter: createBusCatalogRouter({
      auth,
      management: manageBusCatalogs({ repository: busCatalogRepository }),
    }),
    cooperativeSeatTypeInitializer: { initialize },
    seatTypeRouter: createSeatTypeRouter({
      auth,
      management: seatTypeManagement({ repository: new PgSeatTypeRepository(pool) }),
    }),
    busRouter: createBusRouter({
      auth,
      createBus: createBus({
        catalog,
        persist,
        newId: randomUUID,
        layoutRepository,
        busCatalogRepository,
      }),
      listBuses: listBuses({ repository: busRepository }),
      getBusDetails: getBusDetails({ repository: busRepository }),
      getBusPhoto: getBusPhoto({ repository: busRepository, storage }),
      changeBusStatus: changeBusStatus({ repository: busRepository }),
    }),
    seatLayoutRouter: createSeatLayoutRouter({ auth, listSeatLayouts: listLayouts, management }),
    seatLayoutQueries: { list: listLayouts },
    router: createRouter({
      createBusGroup: createBusGroup({ repository }),
      listBusGroups: listBusGroups({ repository }),
      auth,
    }),
    busGroupQueries: {
      findByCooperativeId: (cooperativeId) => repository.listByCooperative(cooperativeId),
      findById: (id, cooperativeId) => repository.findById(id, cooperativeId),
    },
    busQueries: {
      findById: (id, cooperativeId) => busRepository.findById(id, cooperativeId),
      findByCooperativeId: (cooperativeId) => busRepository.listByCooperative(cooperativeId),
      findByBusGroupId: (busGroupId, cooperativeId) =>
        busRepository.listByBusGroup(busGroupId, cooperativeId),
    },
    seatQueries: { listByBus: listBusSeats({ repository: busRepository }) },
    busPhotoQueries: createPublicBusPhotos({ repository: busRepository, storage }),
    // CRF-000064: lectura pública del detalle del bus para la búsqueda.
    publicBusQueries: {
      findPublicDetails: (owner) => busRepository.findPublicDetails(owner),
    },
  };
}

const inspectFleetPhotoOperation = require('./infrastructure/inspect-fleet-photo-operation');

module.exports = { createFleetModule, inspectFleetPhotoOperation };
