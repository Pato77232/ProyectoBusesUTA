import { createApiClient } from "../api/api-client.js";
import { createBusInventoryController } from "./bus-inventory-controller.js";
import { createBusInventoryView } from "./bus-inventory-view.js";

const view = createBusInventoryView();
const controller = createBusInventoryController({
  client: createApiClient(),
  view,
});
view.onStatusChange(controller.changeStatus);
controller.start();
