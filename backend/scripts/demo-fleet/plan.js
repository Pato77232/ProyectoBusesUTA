const manifest = require('../../demo/fleet/manifest.json');
const CATEGORIES = ['LONG_ROUTE', 'CANTONAL', 'URBAN_RURAL'];
class DemoFleetError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'DemoFleetError';
    this.code = code;
  }
}
function assert(value, message = 'El paquete de demostración no cumple el contrato de C-20.') {
  if (!value) throw new DemoFleetError('DEMO_FLEET_INVALID', message);
}
function fields(value, names) {
  assert(value && typeof value === 'object' && !Array.isArray(value));
  assert(
    Object.keys(value).every((key) => names.includes(key)) &&
      names.every((key) => Object.hasOwn(value, key)),
  );
}
function unique(values) {
  return new Set(values).size === values.length;
}
function prepareDemoFleet(input = manifest) {
  const data = JSON.parse(JSON.stringify(input));
  fields(data, ['schemaVersion', 'id', 'purpose', 'bodyworkBrand', 'groups', 'buses']);
  assert(
    data?.schemaVersion === 1 && data.id === 'CRF-000055' && data.purpose === 'DEMONSTRATION_ONLY',
  );
  assert(typeof data.bodyworkBrand === 'string' && data.bodyworkBrand.startsWith('DEMO C55 '));
  assert(Array.isArray(data.groups) && data.groups.length === CATEGORIES.length);
  assert(unique(data.groups.map((g) => g.key)) && unique(data.groups.map((g) => g.name)));
  assert(
    unique(data.groups.map((g) => g.category)) &&
      data.groups.every((g) => CATEGORIES.includes(g.category)),
  );
  assert(Array.isArray(data.buses) && data.buses.length === 8);
  for (const group of data.groups) {
    fields(group, [
      'key',
      'name',
      'category',
      'baseCount',
      'extraCount',
      'layoutKey',
      'chassisOption',
    ]);
    assert(
      typeof group.key === 'string' &&
        group.key.length > 0 &&
        typeof group.name === 'string' &&
        group.name.startsWith('DEMO C55 '),
    );
    assert(group.baseCount === 2 && group.extraCount === (group.category === 'LONG_ROUTE' ? 2 : 0));
    assert(typeof group.chassisOption === 'string' && group.chassisOption.startsWith('DEMO C55 '));
    assert(
      group.layoutKey ===
        {
          LONG_ROUTE: 'DOUBLE_DECK_2_1',
          CANTONAL: 'DEMO_C55_CANTONAL',
          URBAN_RURAL: 'DEMO_C55_RANCHERA',
        }[group.category],
    );
    const buses = data.buses.filter((bus) => bus.groupKey === group.key);
    assert(buses.length === group.baseCount + group.extraCount);
    assert(buses.filter((bus) => bus.purpose === 'BASE').length === group.baseCount);
    assert(buses.filter((bus) => bus.purpose === 'ADDITIONAL').length === group.extraCount);
  }
  for (const bus of data.buses) {
    fields(bus, ['groupKey', 'plate', 'vin', 'unitNumber', 'color', 'purpose']);
    assert(data.groups.some((group) => group.key === bus.groupKey));
    assert(/^DTA-55[0-9]{2}$/.test(bus.plate) && /^DEMO055[0-9]{10}$/.test(bus.vin));
    assert(
      Number.isSafeInteger(bus.unitNumber) && bus.unitNumber >= 5501 && bus.unitNumber <= 5599,
    );
    assert(typeof bus.color === 'string' && bus.color.trim().length > 0);
    assert(['BASE', 'ADDITIONAL'].includes(bus.purpose));
  }
  assert(
    unique(data.buses.map((bus) => bus.plate)) &&
      unique(data.buses.map((bus) => bus.vin)) &&
      unique(data.buses.map((bus) => bus.unitNumber)),
  );
  return data;
}
function customLayouts() {
  return [
    { key: 'DEMO_C55_CANTONAL', name: 'DEMO C55 · Cantonal 24 asientos', rows: 6 },
    { key: 'DEMO_C55_RANCHERA', name: 'DEMO C55 · Urbano rural 20 asientos', rows: 5 },
  ].map(({ key, name, rows }) => {
    let label = 0;
    const elements = Array.from({ length: rows }, (_, row) =>
      Array.from({ length: 5 }, (_, column) => ({
        key: `demo-${row}-${column}`,
        kind: column === 2 ? 'AISLE' : 'SEAT',
        row,
        column,
        rowSpan: 1,
        columnSpan: 1,
        ...(column !== 2 && { label: ++label, category: 'NORMAL' }),
      })),
    ).flat();
    return { key, name, decks: [{ number: 1, rows, columns: 5, elements }] };
  });
}
function catalogBindings(data, catalogs) {
  assert(catalogs && Array.isArray(catalogs.brands) && Array.isArray(catalogs.chassis));
  const select = (entries, name) => {
    const matches = entries.filter((entry) => entry.name === name && entry.status === 'ACTIVE');
    if (
      matches.length !== 1 ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        matches[0].id,
      )
    )
      throw new DemoFleetError(
        'DEMO_FLEET_CATALOG_REQUIRED',
        'Carga o activa los nombres ficticios del catálogo antes del ensayo. No se modificaron opciones globales.',
      );
    return matches[0];
  };
  select(catalogs.brands, data.bodyworkBrand);
  return Object.fromEntries(
    data.groups.map((group) => [group.key, select(catalogs.chassis, group.chassisOption).id]),
  );
}
function summarize(data = prepareDemoFleet()) {
  return {
    id: data.id,
    purpose: data.purpose,
    groups: data.groups.map((group) => ({
      name: group.name,
      category: group.category,
      base: group.baseCount,
      additional: group.extraCount,
      total: group.baseCount + group.extraCount,
    })),
    totalBuses: data.buses.length,
    requiredCatalogs: {
      brand: data.bodyworkBrand,
      chassis: data.groups.map((group) => group.chassisOption),
    },
    writesDatabase: false,
  };
}
module.exports = { prepareDemoFleet, customLayouts, catalogBindings, summarize, DemoFleetError };
