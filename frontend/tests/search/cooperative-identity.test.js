import test from 'node:test';
import assert from 'node:assert/strict';
import { cooperativeInitials, identityImage } from '../../src/search/cooperative-identity.js';

const tripId = '6f1d2c3b-4a5e-4f60-8a7b-9c0d1e2f3a4b';
const url = (kind) => `/api/v1/trips/${tripId}/${kind}?fromPosition=1&toPosition=2`;
const trip = (image, cooperativeName = 'Cooperativa Flota Imbabura') => ({
  tripId,
  cooperativeName,
  image,
});

test('usa la foto del bus con texto alternativo que nombra a la cooperativa', () => {
  assert.deepEqual(identityImage(trip({ kind: 'BUS_PHOTO', url: url('bus-photo') })), {
    src: url('bus-photo'),
    alt: 'Foto del bus de Cooperativa Flota Imbabura',
  });
});

test('usa el logo cuando la respuesta lo indica', () => {
  assert.deepEqual(
    identityImage(trip({ kind: 'COOPERATIVE_LOGO', url: url('cooperative-logo') })),
    { src: url('cooperative-logo'), alt: 'Logo de Cooperativa Flota Imbabura' },
  );
});

test('rechaza imágenes ausentes, de otro origen o que no coinciden con su tipo', () => {
  for (const image of [
    null,
    undefined,
    { kind: 'BUS_PHOTO', url: 'https://evil.example/x.png' },
    { kind: 'BUS_PHOTO', url: '//evil.example' + url('bus-photo') },
    { kind: 'BUS_PHOTO', url: url('cooperative-logo') },
    { kind: 'COOPERATIVE_LOGO', url: url('bus-photo') },
    { kind: 'SEATS', url: url('bus-photo') },
    { kind: 'BUS_PHOTO', url: 'javascript:alert(1)' },
    { kind: 'BUS_PHOTO', url: url('bus-photo') + '&x=1' },
  ])
    assert.equal(identityImage(trip(image)), null, JSON.stringify(image));
  assert.equal(identityImage(trip({ kind: 'BUS_PHOTO', url: url('bus-photo') }, '  ')), null);
});

test('calcula iniciales legibles sin palabras genéricas', () => {
  assert.equal(cooperativeInitials('Cooperativa Flota Imbabura'), 'FI');
  assert.equal(cooperativeInitials('Cooperativa de Transportes Ñandú'), 'Ñ');
  assert.equal(cooperativeInitials('Expreso Baños del Tungurahua'), 'EB');
  assert.equal(cooperativeInitials('Cooperativa'), 'C');
  assert.equal(cooperativeInitials(''), '?');
});
