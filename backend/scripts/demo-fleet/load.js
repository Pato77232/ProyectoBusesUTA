const { prepareDemoFleet, customLayouts, catalogBindings, DemoFleetError } = require('./plan');
const createDemoPhoto = require('./photo');
const { isDeepStrictEqual: equal } = require('node:util');
const BASE = '/api/v1';
function conflict(message) {
  throw new DemoFleetError('DEMO_FLEET_CONFLICT', message);
}
async function actorFor(client, permit, original) {
  if (permit?.demoOnly !== true || typeof permit.expectedCooperativeId !== 'string')
    throw new DemoFleetError(
      'DEMO_FLEET_PERMISSION_REQUIRED',
      'Confirma datos demo y cooperativa esperada antes de cargar.',
    );
  const { user } = await client.request(BASE + '/auth/me');
  if (
    user?.role !== 'COOPERATIVE_ADMIN' ||
    user.cooperative_id !== permit.expectedCooperativeId ||
    (original && (user.id !== original.id || user.cooperative_id !== original.cooperative_id))
  )
    throw new DemoFleetError(
      'DEMO_FLEET_ACTOR_CHANGED',
      'La sesión no corresponde a la cooperativa autorizada o cambió de identidad.',
    );
  return { id: user.id, cooperative_id: user.cooperative_id };
}
async function inventory(client) {
  const [{ busGroups }, { seatLayouts }, { buses }] = await Promise.all([
    client.request(BASE + '/bus-groups'),
    client.request(BASE + '/seat-layouts'),
    client.request(BASE + '/buses'),
  ]);
  const details = await Promise.all(
    buses.map(async (bus) => (await client.request(BASE + '/buses/' + bus.id)).bus),
  );
  return { groups: busGroups, layouts: seatLayouts, buses: details };
}
function expectedLayout(group, layouts) {
  const custom = customLayouts().find((layout) => layout.key === group.layoutKey);
  const matches = custom
    ? layouts.filter((layout) => layout.name === custom.name)
    : layouts.filter((layout) => layout.id === group.layoutKey);
  if (matches.length > 1)
    conflict('Hay plantillas demo duplicadas; no se elige una arbitrariamente.');
  const found = matches[0];
  if (custom && found && !equal(found.decks, custom.decks))
    conflict('La plantilla demo existente tiene otro diseño.');
  if (!custom && !found) conflict('La plantilla base requerida no está disponible.');
  return found;
}
function findExisting(bus, existing) {
  const matches = existing.filter(
    (row) => row.plate === bus.plate || row.vin === bus.vin || row.unitNumber === bus.unitNumber,
  );
  if (matches.length > 1)
    conflict('Los identificadores demo coinciden con distintos buses existentes.');
  return matches[0];
}
function assertBus(row, bus, group, layout, brand, chassisOption) {
  const vipCount = group?.category === 'LONG_ROUTE' ? 2 : 0;
  if (
    !row ||
    row.plate !== bus.plate ||
    row.vin !== bus.vin ||
    row.unitNumber !== bus.unitNumber ||
    row.color !== bus.color ||
    row.bodyworkBrand !== brand ||
    (Object.hasOwn(row, 'chassisOption') && row.chassisOption !== chassisOption) ||
    row.status !== 'ACTIVE' ||
    row.busGroup.id !== group?.id ||
    row.seatLayout.id !== layout?.id ||
    row.seatLayout.version !== layout?.version ||
    row.capacity !== layout.capacity ||
    row.photos.length < 1 ||
    !equal(row.seatLayout.snapshot.decks, layout.decks) ||
    row.seats.length !== layout.capacity ||
    !row.seats.every((seat) => seat.offered) ||
    row.seats.filter((seat) => seat.category === 'VIP').length !== vipCount
  )
    conflict(
      'Un bus demo ya existe con datos, estado, grupo, plantilla, asientos o imagen incompatibles. No se modificó.',
    );
}
function preflight(data, current) {
  for (const group of data.groups) {
    const matches = current.groups.filter((row) => row.name === group.name);
    if (matches.length > 1 || (matches[0] && matches[0].category !== group.category))
      conflict('Un nombre de grupo demo ya tiene otra categoría o está duplicado.');
    expectedLayout(group, current.layouts);
    for (const bus of data.buses.filter((row) => row.groupKey === group.key)) {
      const existing = findExisting(bus, current.buses);
      if (existing)
        assertBus(
          existing,
          bus,
          matches[0],
          expectedLayout(group, current.layouts),
          data.bodyworkBrand,
          group.chassisOption,
        );
    }
  }
}
async function verifyDemoFleet({ client, permit, manifest }) {
  const data = prepareDemoFleet(manifest);
  await actorFor(client, permit);
  const current = await inventory(client);
  preflight(data, current);
  for (const bus of data.buses)
    if (!findExisting(bus, current.buses))
      conflict('Faltan unidades demo; la carga aún no está completa.');
  return {
    id: data.id,
    groups: data.groups.map((group) => {
      const stored = current.groups.find((row) => row.name === group.name);
      const planned = data.buses.filter((bus) => bus.groupKey === group.key);
      for (const bus of planned)
        assertBus(
          findExisting(bus, current.buses),
          bus,
          stored,
          expectedLayout(group, current.layouts),
          data.bodyworkBrand,
          group.chassisOption,
        );
      return {
        key: group.key,
        id: stored.id,
        name: group.name,
        base: group.baseCount,
        additional: group.extraCount,
        activeDemoBuses: planned.length,
        totalVisibleBuses: current.buses.filter((bus) => bus.busGroup.id === stored.id).length,
        busIds: planned.map((bus) => findExisting(bus, current.buses).id),
      };
    }),
    totalDemoBuses: data.buses.length,
    verified: true,
  };
}
async function loadDemoFleet({
  client,
  permit,
  catalogMode,
  manifest,
  photoFactory = createDemoPhoto,
}) {
  const created = { layouts: 0, groups: 0, buses: 0 };
  try {
    const data = prepareDemoFleet(manifest);
    const actor = await actorFor(client, permit);
    if (!['legacy', 'required'].includes(catalogMode))
      throw new DemoFleetError(
        'DEMO_FLEET_MODE_REQUIRED',
        'Indica modo legacy antes de C-15 o required después de su integración.',
      );
    let bindings;
    if (catalogMode === 'required') {
      const [{ entries: brands }, { entries: chassis }] = await Promise.all([
        client.request(BASE + '/bus-catalogs/brands'),
        client.request(BASE + '/bus-catalogs/chassis-options'),
      ]);
      bindings = catalogBindings(data, { brands, chassis });
    }
    const { seatTypes } = await client.request(BASE + '/seat-types?status=ACTIVE');
    if (!['NORMAL', 'VIP'].every((code) => seatTypes.some((type) => type.systemCode === code)))
      conflict('Se requieren los tipos activos Normal y VIP; no se reactivaron automáticamente.');
    const current = await inventory(client);
    preflight(data, current);
    // La imagen se prepara antes de crear recursos para evitar una carga parcial por un activo ilegible.
    const image = await photoFactory();
    const write = async (path, options) => {
      await actorFor(client, permit, actor);
      return client.request(path, options);
    };
    for (const layout of customLayouts()) {
      if (!current.layouts.some((row) => row.name === layout.name)) {
        const { key, ...payload } = layout;
        const { seatLayout } = await write(BASE + '/seat-layouts', {
          method: 'POST',
          data: payload,
        });
        current.layouts.push(seatLayout);
        created.layouts++;
      }
    }
    for (const group of data.groups) {
      let stored = current.groups.find((row) => row.name === group.name);
      if (!stored) {
        stored = (
          await write(BASE + '/bus-groups', {
            method: 'POST',
            data: { name: group.name, category: group.category },
          })
        ).busGroup;
        current.groups.push(stored);
        created.groups++;
      }
      const layout = expectedLayout(group, current.layouts);
      for (const bus of data.buses.filter((row) => row.groupKey === group.key)) {
        if (findExisting(bus, current.buses)) continue;
        const { groupKey, purpose, ...identity } = bus;
        const payload = {
          ...identity,
          bodyworkBrand: data.bodyworkBrand,
          busGroupId: stored.id,
          seatLayoutId: layout.id,
          seatLayoutVersion: layout.version,
          disabledSeatKeys: [],
          ...(group.category === 'LONG_ROUTE' && { vipSeatKeys: ['deck-1-1-0', 'deck-1-1-1'] }),
          ...(bindings && { chassisOptionId: bindings[group.key] }),
        };
        const formData = new globalThis.FormData();
        formData.set('data', JSON.stringify(payload));
        formData.append(
          'photos',
          new globalThis.Blob([image], { type: 'image/png' }),
          'unidad-ficticia-c55.png',
        );
        await write(BASE + '/buses', { method: 'POST', formData });
        created.buses++;
      }
    }
    await actorFor(client, permit, actor);
    return { ...(await verifyDemoFleet({ client, permit, manifest: data })), created, catalogMode };
  } catch (cause) {
    const error = new DemoFleetError(
      cause.code || 'DEMO_FLEET_LOAD_FAILED',
      `La carga demo no terminó (${cause.code || 'DEMO_FLEET_LOAD_FAILED'}).${cause instanceof DemoFleetError ? ' ' + cause.message : ''} Revisa los cambios confirmados antes de reintentar; no se borraron registros.`,
    );
    error.confirmedChanges = { ...created };
    throw error;
  }
}
module.exports = { loadDemoFleet, verifyDemoFleet };
