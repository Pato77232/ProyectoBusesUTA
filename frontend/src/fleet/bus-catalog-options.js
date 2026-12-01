export function replaceCatalogOptions(
  select,
  entries,
  { useName = false, placeholder },
) {
  const previous = select.value;
  const options = [new Option(placeholder, "")];
  for (const entry of entries)
    options.push(new Option(entry.name, useName ? entry.name : entry.id));
  select.replaceChildren(...options);
  if (options.some((option) => option.value === previous))
    select.value = previous;
}
export async function loadBusCatalogs(client) {
  const [brands, chassis] = await Promise.all([
    client.request("/api/v1/bus-catalogs/brands"),
    client.request("/api/v1/bus-catalogs/chassis-options"),
  ]);
  return { brands: brands.entries, chassis: chassis.entries };
}
