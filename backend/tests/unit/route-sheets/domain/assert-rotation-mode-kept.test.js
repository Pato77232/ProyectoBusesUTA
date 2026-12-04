const assertRotationModeKept = require('../../../../src/modules/route-sheets/domain/services/assert-rotation-mode-kept');

// CRF-000043: el calendario diario no puede volver a la programación manual (RN-30).
test('rechaza guardar como programación manual una hoja que ya usa el calendario', () => {
  expect(() =>
    assertRotationModeKept({ storedUsesCalendar: true, candidateUsesCalendar: false }),
  ).toThrow(expect.objectContaining({ code: 'ROUTE_ROTATION_MODE_REQUIRED', httpStatus: 409 }));
});

test.each([
  [true, true],
  [false, true],
  [false, false],
])('admite calendario guardado %s y candidato %s', (stored, candidate) => {
  expect(() =>
    assertRotationModeKept({ storedUsesCalendar: stored, candidateUsesCalendar: candidate }),
  ).not.toThrow();
});
