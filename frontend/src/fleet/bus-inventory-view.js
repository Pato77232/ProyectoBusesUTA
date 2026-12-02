import {
  busStatus,
  nextStatus,
  statusChange,
  statusLabel,
} from "./bus-status.js";

const PHOTO_BASE = "/api/v1/buses";

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createBusInventoryView(
  root = document.querySelector("#bus-inventory"),
) {
  const statusNode = document.querySelector("#inventory-status");
  const retryNode = document.querySelector("#inventory-retry");
  const titleNode = document.querySelector("#inventory-title");
  const filtersNode = document.querySelector("#inventory-filters");
  const groupNode = document.querySelector("#inventory-group");
  const countNode = document.querySelector("#inventory-count");
  let onStatusChange = null;
  let selectedGroupName = "";
  let totalBuses = 0;
  let emptyMessage = "";

  function hideInventory() {
    clear();
    filtersNode.hidden = true;
    groupNode.disabled = true;
  }

  function filters(groups, selectedId, total) {
    totalBuses = total;
    selectedGroupName =
      groups.find((group) => group.id === selectedId)?.name ?? "";
    const all = makeElement("option", "", "Todos");
    all.value = "";
    groupNode.replaceChildren(all);
    for (const group of groups) {
      const option = makeElement("option", "", group.name);
      option.value = group.id;
      groupNode.append(option);
    }
    groupNode.value = selectedId;
    groupNode.disabled = total === 0 && !selectedId;
    filtersNode.hidden = false;
  }

  function clear() {
    root.replaceChildren();
  }

  function status(message, tone = "info", retry = false) {
    statusNode.textContent = message;
    statusNode.dataset.tone = tone;
    statusNode.hidden = false;
    retryNode.hidden = !retry;
    retryNode.onclick = retry ? () => globalThis.location.reload() : null;
  }

  function showList(buses) {
    clear();
    titleNode.textContent = "Buses de tu cooperativa";
    statusNode.hidden = true;
    retryNode.hidden = true;
    countNode.textContent = selectedGroupName
      ? `${buses.length} de ${totalBuses} buses · Grupo: ${selectedGroupName}`
      : `${buses.length} buses · Todos los grupos`;
    emptyMessage =
      buses.length === 0
        ? selectedGroupName
          ? `No hay buses en el grupo «${selectedGroupName}». Elige «Todos» para ver la flota completa.`
          : "Todavía no hay buses registrados en tu cooperativa."
        : "";
    if (emptyMessage) {
      status(emptyMessage, "info");
      return;
    }
    const list = makeElement("div", "row g-3");
    for (const bus of buses) {
      const column = makeElement("div", "col-12 col-md-6");
      const card = makeElement("article", "card h-100");
      const body = makeElement("div", "card-body");
      const heading = makeElement(
        "h2",
        "h5 card-title",
        `Unidad ${bus.unitNumber}`,
      );
      const plate = makeElement("p", "mb-2", `Placa: ${bus.plate}`);
      const group = makeElement("p", "mb-2", `Grupo: ${bus.busGroupName}`);
      const capacity = makeElement(
        "p",
        "mb-3",
        `Capacidad ofrecida: ${bus.capacity}`,
      );
      const photos = makeElement("p", "mb-3", `Fotografías: ${bus.photoCount}`);
      const link = makeElement(
        "a",
        "btn btn-outline-dark",
        "Ver detalle del bus",
      );
      link.href = `/pages/buses.html?id=${encodeURIComponent(bus.id)}`;
      link.setAttribute(
        "aria-label",
        `Ver detalle de la unidad ${bus.unitNumber}, ${bus.plate}`,
      );
      const actions = makeElement("div", "d-flex flex-wrap gap-2");
      actions.append(link, statusControl(bus, body));
      body.append(
        heading,
        statusBadge(bus),
        plate,
        group,
        capacity,
        photos,
        actions,
      );
      if (busStatus(bus) === "INACTIVE") card.classList.add("border-secondary");
      card.append(body);
      column.append(card);
      list.append(column);
    }
    root.append(list);
  }

  function statusBadge(bus) {
    const status = busStatus(bus);
    const badge = makeElement(
      "p",
      `badge mb-2 ${status === "INACTIVE" ? "text-bg-secondary" : "text-bg-success"}`,
      `Estado: ${statusLabel(status)}`,
    );
    return badge;
  }

  // Confirmación dentro de la tarjeta: el visor no admite confirm() y así se lee con lector de pantalla.
  function statusControl(bus, body) {
    const target = nextStatus(busStatus(bus));
    const texts = statusChange(bus, target);
    const toggle = makeElement(
      "button",
      target === "INACTIVE"
        ? "btn btn-outline-danger"
        : "btn btn-outline-success",
      texts.action,
    );
    toggle.type = "button";
    toggle.setAttribute(
      "aria-label",
      `${texts.action} la unidad ${bus.unitNumber}, ${bus.plate}`,
    );
    toggle.addEventListener("click", () => {
      if (body.querySelector(".bus-status-confirm")) return;
      const panel = makeElement(
        "div",
        "bus-status-confirm alert alert-warning mt-3 mb-0",
      );
      panel.setAttribute("role", "group");
      panel.setAttribute("aria-label", texts.question);
      const question = makeElement("p", "fw-semibold mb-1", texts.question);
      const detail = makeElement("p", "mb-2", texts.detail);
      const yes = makeElement("button", "btn btn-dark btn-sm", texts.confirm);
      const no = makeElement("button", "btn btn-link btn-sm", "Cancelar");
      yes.type = "button";
      no.type = "button";
      yes.addEventListener("click", async () => {
        yes.disabled = true;
        no.disabled = true;
        yes.textContent = "Guardando…";
        await onStatusChange?.(bus, target);
      });
      no.addEventListener("click", () => {
        panel.remove();
        toggle.focus();
      });
      const buttons = makeElement("div", "d-flex flex-wrap gap-2");
      buttons.append(yes, no);
      panel.append(question, detail, buttons);
      body.append(panel);
      yes.focus();
    });
    return toggle;
  }

  function addValue(container, label, value) {
    const item = makeElement("div", "col-12 col-sm-6");
    item.append(
      makeElement("dt", "fw-semibold", label),
      makeElement("dd", "mb-2", String(value)),
    );
    container.append(item);
  }

  function showDetails(bus) {
    hideInventory();
    titleNode.textContent = `Detalle del bus · unidad ${bus.unitNumber}`;
    statusNode.hidden = true;
    retryNode.hidden = true;
    const back = makeElement(
      "a",
      "btn btn-link px-0 mb-3",
      "Volver al inventario de buses",
    );
    back.href = "/pages/buses.html";
    const summary = makeElement("dl", "row");
    addValue(summary, "Estado", statusLabel(busStatus(bus)));
    addValue(summary, "Placa", bus.plate);
    addValue(summary, "Número de chasis / VIN", bus.vin);
    addValue(
      summary,
      "Modelo / opción de chasis",
      bus.chassisOption || "Sin catálogo (registro anterior)",
    );
    addValue(summary, "Número de unidad", bus.unitNumber);
    addValue(summary, "Marca de carrocería", bus.bodyworkBrand);
    addValue(summary, "Color", bus.color);
    addValue(summary, "Grupo", bus.busGroup.name);
    addValue(summary, "Capacidad ofrecida", bus.capacity);
    addValue(
      summary,
      "Plantilla",
      `${bus.seatLayout.id}, versión ${bus.seatLayout.version}`,
    );
    root.append(back, makeElement("h2", "h4 mt-3", "Datos del bus"), summary);

    const photosTitle = makeElement("h2", "h4 mt-4", "Fotografías");
    const photos = makeElement("div", "row g-3");
    if (bus.photos.length === 0)
      photos.append(makeElement("p", "", "No hay fotografías disponibles."));
    for (const [index, photo] of bus.photos.entries()) {
      const column = makeElement("div", "col-12 col-sm-6 col-lg-4");
      const image = makeElement("img", "img-fluid rounded border");
      image.src = `${PHOTO_BASE}/${encodeURIComponent(bus.id)}/photos/${encodeURIComponent(photo.id)}`;
      image.alt = `Fotografía ${index + 1} del bus unidad ${bus.unitNumber}`;
      image.loading = "lazy";
      column.append(image);
      photos.append(column);
    }
    root.append(photosTitle, photos);

    const seatsTitle = makeElement(
      "h2",
      "h4 mt-4",
      "Configuración de asientos",
    );
    const seatTable = makeElement("div", "table-responsive");
    const table = makeElement("table", "table table-striped align-middle");
    const head = makeElement("thead");
    const header = makeElement("tr");
    for (const label of ["Asiento", "Piso", "Categoría", "Oferta"])
      header.append(makeElement("th", "", label));
    head.append(header);
    const body = makeElement("tbody");
    for (const seat of bus.seats) {
      const row = makeElement("tr");
      row.append(
        makeElement("th", "", `Asiento ${seat.label}`),
        makeElement("td", "", String(seat.deck)),
        makeElement(
          "td",
          "",
          seat.category === "ACCESSIBLE" ? "Accesible" : seat.category,
        ),
        makeElement("td", "", seat.offered ? "Ofrecido" : "No ofrecido"),
      );
      body.append(row);
    }
    table.append(head, body);
    seatTable.append(table);
    root.append(seatsTitle, seatTable);
  }

  return {
    loading: (message) => {
      hideInventory();
      status(message, "info");
    },
    signedOut: (message) => {
      hideInventory();
      status(message, "error");
      root.replaceChildren(makeElement("a", "btn btn-dark", "Iniciar sesión"));
      root.firstElementChild.href = "/pages/login.html";
    },
    blocked: (message) => {
      hideInventory();
      status(message, "error");
    },
    notFound: (message) => {
      hideInventory();
      status(message, "error");
      const link = makeElement(
        "a",
        "btn btn-dark mt-2",
        "Volver al inventario",
      );
      link.href = "/pages/buses.html";
      root.replaceChildren(link);
    },
    failed: (message) => {
      hideInventory();
      status(message, "error", true);
    },
    notice: (message) =>
      status([message, emptyMessage].filter(Boolean).join(" "), "success"),
    // El inventario se conserva: solo se informa el fallo y se reactivan los botones.
    statusFailed: (message) => {
      status(message, "error");
      for (const panel of root.querySelectorAll(".bus-status-confirm"))
        panel.remove();
    },
    onStatusChange: (handler) => {
      onStatusChange = handler;
    },
    onGroupChange: (handler) => {
      groupNode.addEventListener("change", () => handler(groupNode.value));
    },
    filters,
    showList,
    showDetails,
  };
}

export { createBusInventoryView };
