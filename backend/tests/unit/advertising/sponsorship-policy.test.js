const { route, localMonth, canActivate } = require('../../../src/modules/advertising/domain/sponsorship-policy');

test('normaliza extremos y diferencia sentidos', () => {
  expect(route(' Ambato ', 'QUITO')).toEqual({ origin: 'ambato', destination: 'quito' });
  expect(route('QUITO', 'Ambato')).not.toEqual(route('Ambato', 'Quito'));
  expect(() => route('Quito', ' QUITO ')).toThrow();
});

test('determina el mes por hora de Ecuador al cruzar medianoche UTC', () => {
  expect(localMonth('2030-02-01T04:59:59Z')).toBe('2030-01');
  expect(localMonth('2030-02-01T05:00:00Z')).toBe('2030-02');
});

test('el cupo limita rutas activas y puede reutilizarse al retirar una', () => {
  const activeRoutes = [{ origin: 'Ambato', destination: 'Quito' }];
  expect(canActivate({ quota: 1, activeRoutes, origin: 'Quito', destination: 'Baños' })).toBe('QUOTA_FULL');
  expect(canActivate({ quota: 1, activeRoutes, origin: ' AMBATO ', destination: 'quito' })).toBe('ALREADY_ACTIVE');
  expect(canActivate({ quota: 1, activeRoutes: [], origin: 'Quito', destination: 'Baños' })).toBe('AVAILABLE');
  expect(canActivate({ quota: 0, activeRoutes: [], origin: 'Quito', destination: 'Baños' })).toBe('QUOTA_FULL');
});
