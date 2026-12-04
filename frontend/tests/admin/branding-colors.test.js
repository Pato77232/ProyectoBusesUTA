import test from "node:test";
import assert from "node:assert/strict";
import {
  brandingColors,
  textOnColor,
} from "../../src/admin/branding-colors.js";
import { brandingFor } from "../../src/admin/cooperative-profile-core.js";

test("colores oscuros y claros reciben texto legible y los inválidos un tema seguro", () => {
  assert.equal(textOnColor("#ffffff"), "#000000");
  assert.equal(textOnColor("#000000"), "#ffffff");
  assert.equal(textOnColor("#ffff00"), "#000000");
  assert.equal(
    brandingColors({ primaryColor: "url(x)" })["--coop-primary"],
    "#202020",
  );
  assert.equal(
    brandingColors({ secondaryColor: "#003388" })["--coop-on-secondary"],
    "#ffffff",
  );
});

test("el chofer recibe únicamente la identidad de su sesión como el resto del personal", () => {
  const user = { role: "DRIVER", cooperative_id: "coop-a" };
  assert.equal(
    brandingFor(user, { name: "Cooperativa A" }).name,
    "Cooperativa A",
  );
  assert.equal(brandingFor({ role: "CUSTOMER" }, { name: "A" }), null);
});
