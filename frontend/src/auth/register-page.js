import { createApiClient } from "../api/api-client.js";
import { createRegisterController } from "./register-controller.js";
import { createRegisterView } from "./register-view.js";
import {
  loginPath,
  readReservationReturn,
  saveRegistrationEmail,
} from "./registration-navigation.js";
import { latestAdultBirthDate, localToday } from "./customer-profile.js";
import { markBillingStep } from "./billing-step.js";

const next = readReservationReturn(document.defaultView.location.search);
document.querySelector("#register-birth-date").max =
  latestAdultBirthDate(localToday());

const controller = createRegisterController({
  client: createApiClient(),
  view: createRegisterView(document),
  onRegistered(email) {
    try {
      saveRegistrationEmail(document.defaultView.sessionStorage, email);
      // CRF-000023: tras iniciar sesión se ofrece el paso 2 (facturación).
      markBillingStep(document.defaultView.sessionStorage);
    } catch {
      // El navegador puede bloquear sessionStorage; el login sigue disponible.
    }
    document.defaultView.location.assign(loginPath(next));
  },
});

document.querySelector("form").addEventListener("submit", (event) => {
  event.preventDefault();
  controller.submit({
    profile: {
      fullName: document.querySelector("#register-full-name").value,
      identificationNumber: document.querySelector("#register-identification")
        .value,
      birthDate: document.querySelector("#register-birth-date").value,
    },
    email: document.querySelector("#register-email").value,
    password: document.querySelector("#register-password").value,
    confirmation: document.querySelector("#register-confirmation").value,
  });
});
