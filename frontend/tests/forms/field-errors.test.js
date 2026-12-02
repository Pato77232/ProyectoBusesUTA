// VALID-01 (CRF-000011): el mensaje se coloca bajo el campo y se enlaza con aria-describedby.
import test from "node:test";
import assert from "node:assert/strict";
import {
  clearFieldErrors,
  showFieldError,
} from "../../src/forms/field-errors.js";

function fakeElement(document, attributes = {}) {
  const attrs = new Map(Object.entries(attributes));
  return {
    ownerDocument: document,
    dataset: {},
    textContent: "",
    hidden: false,
    get id() {
      return attrs.get("id") ?? "";
    },
    set id(value) {
      attrs.set("id", value);
      document.byId.set(value, this);
    },
    getAttribute: (name) => (attrs.has(name) ? attrs.get(name) : null),
    setAttribute: (name, value) => attrs.set(name, String(value)),
    removeAttribute: (name) => attrs.delete(name),
    hasAttribute(name) {
      return name === "data-help-describedby"
        ? this.dataset.helpDescribedby !== undefined
        : attrs.has(name);
    },
    insertAdjacentElement(position, element) {
      document.inserted.push([position, this.id, element.id]);
    },
  };
}

function setup(attributes) {
  const document = {
    byId: new Map(),
    inserted: [],
    getElementById(id) {
      return this.byId.get(id) ?? null;
    },
    createElement() {
      return fakeElement(document);
    },
  };
  const input = fakeElement(document, attributes);
  document.byId.set(input.id, input);
  const root = {
    querySelectorAll: () =>
      input.getAttribute("aria-invalid") === null ? [] : [input],
  };
  return { document, input, root };
}

test("crea el mensaje debajo del campo y lo enlaza", () => {
  const { document, input } = setup({ id: "admin-ruc" });
  showFieldError(input, "RUC inválido.");
  const error = document.getElementById("admin-ruc-error");
  assert.equal(error.textContent, "RUC inválido.");
  assert.deepEqual(document.inserted, [
    ["afterend", "admin-ruc", "admin-ruc-error"],
  ]);
  assert.equal(input.getAttribute("aria-invalid"), "true");
  assert.equal(input.getAttribute("aria-describedby"), "admin-ruc-error");
});

test("conserva la ayuda previa del campo y la restaura al limpiar", () => {
  const { document, input, root } = setup({
    id: "admin-password",
    "aria-describedby": "admin-password-help",
  });
  showFieldError(input, "Muy corta.");
  showFieldError(input, "Sigue corta.");
  assert.equal(
    input.getAttribute("aria-describedby"),
    "admin-password-help admin-password-error",
  );
  assert.equal(document.inserted.length, 1);
  clearFieldErrors(root);
  assert.equal(input.getAttribute("aria-invalid"), null);
  assert.equal(input.getAttribute("aria-describedby"), "admin-password-help");
  const error = document.getElementById("admin-password-error");
  assert.equal(error.hidden, true);
  assert.equal(error.textContent, "");
});

test("al limpiar quita aria-describedby si el campo no tenía ayuda", () => {
  const { input, root } = setup({ id: "admin-phone" });
  showFieldError(input, "Teléfono inválido.");
  clearFieldErrors(root);
  assert.equal(input.getAttribute("aria-describedby"), null);
});
