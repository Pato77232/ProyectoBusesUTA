const { Router } = require('express');
const cantonColumns = require('./canton-query');

function createPlacesRouter(pool) {
  const router = Router();

  router.get('/', async (_req, res) => {
    const [provinces, cantons] = await Promise.all([
      pool.query('SELECT code, name FROM place_provinces ORDER BY code'),
      pool.query(`SELECT ${cantonColumns} ORDER BY c.code`),
    ]);
    res.json({ provinces: provinces.rows, cantons: cantons.rows });
  });

  return router;
}

module.exports = createPlacesRouter;
