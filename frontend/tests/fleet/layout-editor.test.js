import test from "node:test";
import assert from "node:assert/strict";
import {
  blankLayout,
  createLayoutEditor,
} from "../../src/fleet/layout-editor-state.js";
const seat = (state, key) =>
  state
    .snapshot()
    .decks.flatMap((d) => d.elements)
    .find((e) => e.key === key);
test("cuatro asientos regulares, quinto solo al fondo y servicios no son asientos", () => {
  const state = createLayoutEditor(blankLayout(2));
  for (const column of [1, 3, 4]) state.place(1, 0, column, "SEAT");
  assert.throws(() => state.place(1, 0, 2, "SEAT"), /última fila/);
  for (const column of [0, 1, 2, 3, 4]) state.place(1, 1, column, "SEAT");
  assert.equal(
    state.snapshot().decks[0].elements.filter((e) => e.kind === "SEAT").length,
    9,
  );
  state.place(1, 0, 0, "BATHROOM");
  assert.equal(
    state
      .snapshot()
      .decks[0].elements.find((e) => e.column === 0 && e.row === 0).kind,
    "BATHROOM",
  );
});
test("mover entre pisos conserva identidad y número, y rechaza destino ocupado sin mutar", () => {
  const state = createLayoutEditor(blankLayout(3, 2));
  const source = { deck: 2, row: 0, column: 0 };
  state.move(source, { deck: 1, row: 2, column: 2 });
  assert.equal(seat(state, "first-2").label, 1);
  assert.equal(seat(state, "first-2").row, 2);
  const before = state.snapshot();
  assert.throws(
    () =>
      state.move(
        { deck: 1, row: 2, column: 2 },
        { deck: 1, row: 0, column: 0 },
      ),
    /ocupado/,
  );
  assert.deepEqual(state.snapshot(), before);
});
test("quitar y renumerar produce secuencia única entre pisos, intercambia número manual", () => {
  const state = createLayoutEditor(blankLayout(3, 2));
  state.place(2, 0, 1, "SEAT");
  state.remove(2, 0, 0);
  state.renumberAll();
  assert.equal(seat(state, "first-1").label, 2);
  state.renumber(1, 0, 0, 1);
  assert.equal(seat(state, "first-1").label, 1);
  assert.deepEqual(
    state
      .snapshot()
      .decks.flatMap((d) => d.elements)
      .filter((e) => e.kind === "SEAT")
      .map((e) => e.label)
      .sort(),
    [1, 2],
  );
});
test("guardar/cargar y colocar en un origen movido no duplica claves", () => {
  const state = createLayoutEditor(blankLayout(3));
  state.place(1, 0, 1, "SEAT");
  const key = state.element(1, 0, 1).key;
  state.move({ deck: 1, row: 0, column: 1 }, { deck: 1, row: 1, column: 1 });
  const loaded = createLayoutEditor(state.snapshot());
  loaded.place(1, 0, 1, "SEAT");
  assert.equal(seat(loaded, key).row, 1);
  const keys = loaded
    .snapshot()
    .decks.flatMap((d) => d.elements.map((e) => e.key));
  assert.equal(new Set(keys).size, keys.length);
});
test("copias de lectura no mutan editor y límites se comprueban antes de crear", () => {
  const state = createLayoutEditor(blankLayout());
  const copy = state.snapshot();
  copy.decks[0].elements = [];
  assert.ok(state.snapshot().decks[0].elements.length > 0);
  for (const rows of [0, 31, 1.5]) assert.throws(() => blankLayout(rows));
});
