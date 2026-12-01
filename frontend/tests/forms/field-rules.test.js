// VALID-01 (CRF-000011): reglas de la interfaz idénticas a las del servidor.
import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidEcuadorianRuc,
  isValidEmail,
  normalizeEcuadorianPhone,
} from "../../src/forms/field-rules.js";

test("acepta RUC válidos de cada tipo", () => {
  for (const ruc of [
    "1790010937001",
    "0990004196001",
    "1760001550001",
    "1710034065001",
    "1791000013001",
  ])
    assert.equal(isValidEcuadorianRuc(ruc), true, ruc);
});

test("rechaza RUC con verificador, provincia, tipo o establecimiento inválidos", () => {
  for (const ruc of [
    "1790010938001",
    "1710034066001",
    "1760001560001",
    "1790010937000",
    "0012345678901",
    "2590010937001",
    "1770010937001",
    "179001093700",
    "",
    null,
  ])
    assert.equal(isValidEcuadorianRuc(ruc), false, String(ruc));
});

test("normaliza celulares y fijos ecuatorianos", () => {
  assert.equal(normalizeEcuadorianPhone("099 123 4567"), "0991234567");
  assert.equal(normalizeEcuadorianPhone("(03) 242-1234"), "032421234");
  for (const phone of [
    "099123456",
    "0812345678",
    "012345678",
    "+593991234567",
    "abc",
  ])
    assert.equal(normalizeEcuadorianPhone(phone), null, phone);
});

test("valida el formato y el largo del correo", () => {
  assert.equal(isValidEmail(" persona@example.ec "), true);
  for (const email of [
    "persona",
    "persona@",
    "a b@example.ec",
    `${"a".repeat(250)}@x.ec`,
  ])
    assert.equal(isValidEmail(email), false, email);
});
