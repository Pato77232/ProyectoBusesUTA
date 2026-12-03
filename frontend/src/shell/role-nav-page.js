import { createApiClient } from "../api/api-client.js";
import { mountRoleNav } from "./role-nav.js";

mountRoleNav({
  client: createApiClient(),
  nav: document.querySelector("[data-role-nav]"),
  path: document.defaultView.location.pathname,
});
