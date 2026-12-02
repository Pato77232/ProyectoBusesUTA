// CRF-000023: marca de una sola vez para ofrecer el paso 2 (facturación) tras el registro.
const KEY = "transviaje-registration-billing";

export function markBillingStep(storage) {
  try {
    storage.setItem(KEY, "1");
  } catch {
    // Sin almacenamiento el paso 2 sigue disponible desde Mi cuenta.
  }
}

export function takeBillingStep(storage) {
  try {
    const pending = storage.getItem(KEY) === "1";
    storage.removeItem(KEY);
    return pending;
  } catch {
    return false;
  }
}
