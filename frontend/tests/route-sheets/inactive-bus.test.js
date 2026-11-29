// FLEET-11 (CRF-000001): el editor de hojas no programa buses inactivos.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assertActiveAgendaBuses,
  readEditor,
  programmingBody,
  programModel,
} from "../../src/route-sheets/editor-model.js";
import { context, ids } from "./editor-fixture.js";

test("una hoja con un bus luego inactivado se abre, pero no se guarda sin reemplazarlo", () => {
  const raw = context();
  raw.buses[0].status = "INACTIVE";
  const editor = readEditor(raw, ids.sheet, ids.coop);
  const model = programModel(editor);
  assert.ok(programmingBody(model, editor));
  assert.throws(
    () => assertActiveAgendaBuses(model, editor),
    /La unidad 1 está inactiva/,
  );
  raw.buses[0].status = "ACTIVE";
  assert.doesNotThrow(() => assertActiveAgendaBuses(model, raw));
});

test("el editor rechaza un catálogo con un estado de bus desconocido", () => {
  const raw = context();
  raw.buses[0].status = "RETIRED";
  assert.throws(() => readEditor(raw, ids.sheet, ids.coop), /Catálogo de buses/);
});
