// VALID-01 (CRF-000011): RUC, teléfono y campo informado en los errores de la cooperativa.
const { isValidEcuadorianRuc } = require('../../../src/modules/tenants/domain/ecuadorian-ruc');
const {
  normalizeEcuadorianPhone,
} = require('../../../src/modules/tenants/domain/ecuadorian-phone');
const { createCooperativeData } = require('../../../src/modules/tenants/domain/cooperative');
const {
  readCooperativeRegistration,
} = require('../../../src/modules/tenants/domain/cooperative-registration');

const valid = { name: 'Cooperativa UTA', ruc: '1791000013001' };

function fieldOf(action) {
  try {
    action();
  } catch (error) {
    return { code: error.code, field: error.field };
  }
  throw new Error('Se esperaba un error de validación');
}

describe('RUC ecuatoriano', () => {
  test.each([
    ['sociedad privada', '1790010937001'],
    ['sociedad privada de Guayas', '0990004196001'],
    ['sector público', '1760001550001'],
    ['persona natural', '1710034065001'],
    ['otro establecimiento', '1790010937002'],
  ])('acepta %s: %s', (_kind, ruc) => {
    expect(isValidEcuadorianRuc(ruc)).toBe(true);
  });

  test.each([
    ['dígito verificador de sociedad privada', '1790010938001'],
    ['dígito verificador de persona natural', '1710034066001'],
    ['dígito verificador del sector público', '1760001560001'],
    ['establecimiento 000', '1790010937000'],
    ['provincia 00', '0012345678901'],
    ['provincia 25', '2590010937001'],
    ['tercer dígito 7', '1770010937001'],
    ['tercer dígito 8', '1780010937001'],
    ['12 dígitos', '179001093700'],
    ['letras', '17900109370O1'],
    ['número en lugar de texto', 1790010937001],
  ])('rechaza %s', (_reason, ruc) => {
    expect(isValidEcuadorianRuc(ruc)).toBe(false);
  });
});

describe('teléfono ecuatoriano', () => {
  test.each([
    ['0991234567', '0991234567'],
    ['099 123 4567', '0991234567'],
    ['(03) 242-1234', '032421234'],
    ['022345678', '022345678'],
    ['072345678', '072345678'],
  ])('acepta %s y guarda %s', (input, digits) => {
    expect(normalizeEcuadorianPhone(input)).toBe(digits);
  });

  test.each([
    '099123456',
    '09912345678',
    '0812345678',
    '012345678',
    '082345678',
    '+593991234567',
    '09912a4567',
    991234567,
  ])('rechaza %s', (input) => {
    expect(normalizeEcuadorianPhone(input)).toBeNull();
  });
});

describe('campo informado en los errores', () => {
  test.each([
    [{ ...valid, name: ' ' }, 'name'],
    [{ ...valid, ruc: '1790010938001' }, 'ruc'],
    [{ ...valid, email: 'sin-arroba' }, 'email'],
    [{ ...valid, phone: '12345' }, 'phone'],
    [{ ...valid, address: 7 }, 'address'],
  ])('%j informa %s', (input, field) => {
    expect(fieldOf(() => createCooperativeData(input))).toEqual({
      code: 'VALIDATION_ERROR',
      field,
    });
  });

  test('un campo extra no se atribuye a un campo', () => {
    expect(fieldOf(() => createCooperativeData({ ...valid, id: 'x' }))).toEqual({
      code: 'VALIDATION_ERROR',
      field: undefined,
    });
  });

  test('guarda el teléfono solo con dígitos', () => {
    expect(createCooperativeData({ ...valid, phone: '099-123-4567' }).phone).toBe('0991234567');
  });

  test('el alta conjunta informa la ruta completa del campo', () => {
    const admin = { email: 'admin@example.ec', password: 'a'.repeat(15) };
    expect(
      fieldOf(() => readCooperativeRegistration({ cooperative: { ...valid, phone: '1' }, admin })),
    ).toEqual({ code: 'VALIDATION_ERROR', field: 'cooperative.phone' });
  });
});
