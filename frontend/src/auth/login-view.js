const destinations = {
  SYSTEM_ADMIN: {
    href: "/pages/cooperativas.html",
    label: "Administrar cooperativas",
  },
  COOPERATIVE_ADMIN: {
    href: "/pages/operaciones-cooperativa.html",
    label: "Operaciones de cooperativa",
  },
  // FRONT-02 T9: cada rol tiene un punto de entrada dentro de la aplicación.
  CLERK: {
    href: "/pages/comprobantes.html",
    label: "Comprobantes pendientes",
  },
  // CRF-000030 T2: el chofer entra a sus viajes asignados.
  DRIVER: {
    href: "/pages/viajes-chofer.html",
    label: "Mis viajes",
  },
  // T10: el panel tiene su propio cierre de sesión, así que también se entra
  // directamente cuando la sesión ya estaba abierta.
  CUSTOMER: {
    href: "/pages/mi-cuenta.html",
    label: "Mi cuenta",
    withActiveSession: true,
  },
};

export function createLoginView(root) {
  const form = root.querySelector("form");
  const fields = form.querySelector("fieldset");
  const status = root.querySelector("#login-status");
  const email = root.querySelector("#login-email");
  const password = root.querySelector("#login-password");
  const check = root.querySelector("#check-session");
  const identity = root.querySelector("#session-email");
  const administration = root.querySelector("#administration-link");
  const change = root.querySelector("#change-account");
  function render({ mode, message, email: userEmail, role, errorField }) {
    const wasHidden = form.hidden;
    const lostFocus =
      form.contains(root.activeElement) ||
      check === root.activeElement ||
      change === root.activeElement;
    const busy =
      mode === "checking" || mode === "submitting" || mode === "signing-out";
    const showForm = mode === "form" || mode === "submitting";
    status.textContent = message;
    form.hidden = !showForm;
    fields.disabled = mode !== "form";
    form.querySelector("button").disabled = mode !== "form";
    check.hidden = mode !== "uncertain";
    identity.hidden = mode !== "session";
    identity.textContent = mode === "session" ? userEmail : "";
    change.hidden = mode !== "session" && mode !== "signing-out";
    change.disabled = mode !== "session";
    const destination = mode === "session" ? loginDestination(role) : null;
    administration.hidden = !destination;
    if (destination) {
      administration.href = destination.href;
      administration.textContent = destination.label;
    } else administration.removeAttribute("href");
    root.querySelector("main").setAttribute("aria-busy", String(busy));
    for (const input of [email, password]) {
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
    }
    if (errorField) {
      const input = errorField === "email" ? email : password;
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", "login-status");
      input.focus();
    } else if (mode === "submitting" || mode === "signing-out") status.focus();
    else if (mode === "form" && wasHidden) email.focus();
    else if (!busy && lostFocus) {
      (mode === "uncertain" ? check : status).focus();
    }
  }

  return {
    render,
    clearCredentials: () => {
      email.value = "";
      password.value = "";
    },
    clearPassword: () => {
      password.value = "";
    },
  };
}

export function loginDestination(role) {
  return destinations[role] ?? null;
}
