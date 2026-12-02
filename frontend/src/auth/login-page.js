import { createApiClient } from "../api/api-client.js";
import { createLoginController } from "./login-controller.js";
import { createLoginView, loginDestination } from "./login-view.js";
import {
  readReservationReturn,
  takeRegistrationEmail,
} from "./registration-navigation.js";
import { PROFILE_PATH, profilePagePath } from "./customer-profile.js";
import { takeBillingStep } from "./billing-step.js";

const client = createApiClient();

let registeredEmail = null;
try {
  registeredEmail = takeRegistrationEmail(document.defaultView.sessionStorage);
} catch {
  // El login sigue disponible sin precarga.
}
if (registeredEmail)
  document.querySelector("#login-email").value = registeredEmail;
const next = readReservationReturn(document.defaultView.location.search);

const controller = createLoginController({
  client,
  view: createLoginView(document),
  async onAuthenticated(user, { afterLogin = false } = {}) {
    // CRF-000023 (D4): un cliente completa su perfil antes de seguir; tras registrarse
    // se le ofrece el paso 2 (facturación).
    if (user?.role === "CUSTOMER") {
      const destination = next ?? loginDestination(user.role)?.href;
      let complete = true;
      try {
        complete = (await client.request(PROFILE_PATH))?.complete === true;
      } catch {
        // Si no se puede comprobar, la venta y Mi cuenta lo vuelven a comprobar.
      }
      if (!complete) {
        document.defaultView.location.assign(
          profilePagePath({ next: destination, required: true }),
        );
        return;
      }
      if (takeBillingStep(document.defaultView.sessionStorage)) {
        document.defaultView.location.assign(
          profilePagePath({ next: destination, billing: true }),
        );
        return;
      }
    }
    if (next) {
      document.defaultView.location.assign(next);
      return;
    }
    // Con una sesión previa solo se redirige a destinos que ofrecen su propio
    // cierre de sesión; los demás conservan aquí «Cambiar cuenta».
    const destination = loginDestination(user?.role);
    if (destination && (afterLogin || destination.withActiveSession))
      document.defaultView.location.assign(destination.href);
  },
});
document.querySelector("form").addEventListener("submit", (event) => {
  event.preventDefault();
  controller.submit({
    email: document.querySelector("#login-email").value,
    password: document.querySelector("#login-password").value,
  });
});
document
  .querySelector("#check-session")
  .addEventListener("click", () => controller.checkSession());
document
  .querySelector("#change-account")
  .addEventListener("click", () => controller.changeAccount());
controller.checkSession();
