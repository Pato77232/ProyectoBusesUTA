import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isBusPlate, BUS_PLATE_MESSAGE } from '../../src/fleet/bus-plate.js';
import { validateBusFields } from '../../src/fleet/bus-form.js';

for (const plate of ['ABC-1234', 'abc-1234', ' ABC-0123 ', 'ABC-0000']) {
  test(`C-16 acepta ${plate} conservando guion y cuatro dígitos`, () =>
    assert.equal(isBusPlate(plate), true));
}
for (const plate of [
  'ABC1234',
  'ABC-123',
  'AB-123',
  'ABCD-1234',
  'ABC--1234',
  'ABC–1234',
  'ABC 1234',
  'ABC-12345',
  'ÁBC-1234',
  'ßA-1234',
  'ıBC-1234',
  'ſBC-1234',
  '',
  null,
  1234,
]) {
  test(`C-16 rechaza ${JSON.stringify(plate)} con ayuda para corregir`, () => {
    assert.equal(isBusPlate(plate), false);
    assert.equal(validateBusFields({ plate }).plate, BUS_PLATE_MESSAGE);
    assert.match(BUS_PLATE_MESSAGE, /guion y cuatro dígitos/);
  });
}
