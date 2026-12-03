// CRF-000066: el logo de la búsqueda se revalida siempre para reflejar reemplazos y restituciones.
const http = require('node:http');
const express = require('express');
const { randomUUID } = require('node:crypto');
const createRouter = require('../../../src/modules/search/interfaces/search-router');

test('el logo se revalida en cada carga y la foto del bus conserva la caché corta', async () => {
  const tripImage = jest.fn(async () => ({ contentType: 'image/png', bytes: Buffer.from('x') }));
  const app = express();
  app.use('/api/v1/trips', createRouter({ search: jest.fn(), upcoming: jest.fn(), tripImage }));
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/v1/trips/${randomUUID()}`;
  try {
    const logo = await fetch(`${base}/cooperative-logo?fromPosition=1&toPosition=2`);
    expect(logo.headers.get('cache-control')).toBe('public, no-cache');
    const photo = await fetch(`${base}/bus-photo?fromPosition=1&toPosition=2`);
    expect(photo.headers.get('cache-control')).toBe('public, max-age=300');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
