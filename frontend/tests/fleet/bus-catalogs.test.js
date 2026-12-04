import test from "node:test";
import assert from "node:assert/strict";
import {
  loadBusCatalogs,
  replaceCatalogOptions,
} from "../../src/fleet/bus-catalog-options.js";
import { validateBusFields, buildBusData } from "../../src/fleet/bus-form.js";
test("carga ambos catálogos mediante rutas de solo lectura", async () => {
  const paths = [];
  const result = await loadBusCatalogs({
    request: async (path) => {
      paths.push(path);
      return { entries: [{ id: path, name: "QA" }] };
    },
  });
  assert.deepEqual(paths, [
    "/api/v1/bus-catalogs/brands",
    "/api/v1/bus-catalogs/chassis-options",
  ]);
  assert.equal(result.brands[0].name, "QA");
  assert.equal(result.chassis[0].name, "QA");
});
test("conserva selección vigente y retira la desactivada sin elegir otra automáticamente", () => {
  const original = globalThis.Option;
  globalThis.Option = class {
    constructor(text, value) {
      this.text = text;
      this.value = value;
    }
  };
  try {
    const select = {
      value: "a",
      replaceChildren(...options) {
        this.options = options;
        this.value = options[0].value;
      },
    };
    replaceCatalogOptions(select, [{ id: "a", name: "QA" }], {
      placeholder: "Elige",
    });
    assert.equal(select.value, "a");
    replaceCatalogOptions(select, [{ id: "b", name: "Otra" }], {
      placeholder: "Elige",
    });
    assert.equal(select.value, "");
    assert.equal(select.options.length, 2);
  } finally {
    globalThis.Option = original;
  }
});
test("modelo de chasis y VIN son campos distintos; el vacío pide selección", () => {
  const values = {
    plate: "ABC-1234",
    vin: "VIN123",
    unitNumber: "1",
    bodyworkBrand: "Marca",
    color: "Azul",
    busGroupId: "g",
    seatLayoutId: "l",
    chassisOptionId: "",
  };
  assert.equal(
    validateBusFields(values).chassisOptionId,
    "Elige una opción de chasis.",
  );
  values.chassisOptionId = "modelo";
  assert.deepEqual(validateBusFields(values), {});
  const payload = buildBusData(values, { id: "l", version: 1 }, []);
  assert.equal(payload.vin, "VIN123");
  assert.equal(payload.chassisOptionId, "modelo");
});
