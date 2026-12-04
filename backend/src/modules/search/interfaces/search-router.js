const express = require('express');
const { TRIP_IMAGE_KINDS } = require('../domain/trip-image-request');

// CRF-000062: las imágenes son públicas y cambian poco; caché corta para no saturar la API.
// CRF-000066: el logo se reemplaza y se restituye con la misma URL, así que se revalida siempre.
const IMAGE_CACHE = {
  [TRIP_IMAGE_KINDS.BUS_PHOTO]: 'public, max-age=300',
  [TRIP_IMAGE_KINDS.COOPERATIVE_LOGO]: 'public, no-cache',
};

module.exports = ({ search, upcoming, tripImage, tripBus, tripBranding }) => {
  const router = express.Router();
  // SEARCH-02: próximas salidas sin escribir origen, destino y fecha.
  router.get('/upcoming', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(await upcoming(req.query));
  });
  router.get('/', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(await search(req.query));
  });
  for (const kind of Object.values(TRIP_IMAGE_KINDS)) {
    router.get(`/:tripId/${kind}`, async (req, res) => {
      const image = await tripImage({ tripId: req.params.tripId, kind, query: req.query });
      res
        .set({
          'Cache-Control': IMAGE_CACHE[kind],
          'Content-Type': image.contentType,
          'Content-Length': String(image.bytes.length),
          'X-Content-Type-Options': 'nosniff',
        })
        .send(image.bytes);
    });
  }
  // CRF-000064: detalle del bus bajo demanda, para que la lista de resultados no dependa de él.
  router.get('/:tripId/bus', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(await tripBus({ tripId: req.params.tripId, query: req.query }));
  });
  router.get('/:tripId/branding', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(await tripBranding({ tripId: req.params.tripId, query: req.query }));
  });
  return router;
};
