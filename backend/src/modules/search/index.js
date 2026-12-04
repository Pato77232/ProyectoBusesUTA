const searchTrips = require('./application/search-trips');
const listUpcoming = require('./application/list-upcoming');
const getTripImage = require('./application/get-trip-image');
const getTripBranding = require('./application/get-trip-branding');
const getTripBus = require('./application/get-trip-bus');
const createRouter = require('./interfaces/search-router');
module.exports = {
  createSearchModule: (ports) => ({
    router: createRouter({
      search: searchTrips(ports),
      upcoming: listUpcoming(ports),
      tripImage: getTripImage(ports),
      tripBus: getTripBus(ports),
      tripBranding: getTripBranding(ports),
    }),
  }),
};
