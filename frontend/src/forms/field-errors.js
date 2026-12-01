// VALID-01 (CRF-000011): el mensaje de error se muestra junto a su campo y se enlaza con
// aria-describedby, conservando las ayudas que el campo ya tenía.
const ERROR_SUFFIX = "-error";

function errorElementFor(input) {
  const id = `${input.id}${ERROR_SUFFIX}`;
  let element = input.ownerDocument.getElementById(id);
  if (!element) {
    element = input.ownerDocument.createElement("div");
    element.id = id;
    element.className = "invalid-feedback d-block";
    input.insertAdjacentElement("afterend", element);
  }
  return element;
}

/** Marca el campo como inválido y muestra `message` justo debajo. */
export function showFieldError(input, message) {
  if (!input?.id) return;
  const element = errorElementFor(input);
  element.textContent = message;
  element.hidden = false;
  if (!input.hasAttribute("data-help-describedby"))
    input.dataset.helpDescribedby =
      input.getAttribute("aria-describedby") ?? "";
  const help = input.dataset.helpDescribedby;
  input.setAttribute("aria-invalid", "true");
  input.setAttribute(
    "aria-describedby",
    [help, element.id].filter(Boolean).join(" "),
  );
}

/** Quita las marcas de error de los campos dentro de `root`. */
export function clearFieldErrors(root) {
  for (const input of root.querySelectorAll("[aria-invalid]")) {
    input.removeAttribute("aria-invalid");
    const help = input.dataset.helpDescribedby;
    if (help) input.setAttribute("aria-describedby", help);
    else if (help !== undefined) input.removeAttribute("aria-describedby");
    const element = input.ownerDocument.getElementById(
      `${input.id}${ERROR_SUFFIX}`,
    );
    if (element) {
      element.textContent = "";
      element.hidden = true;
    }
  }
}
