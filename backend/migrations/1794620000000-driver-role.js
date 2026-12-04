// CRF-000030 T1a: el chofer (DRIVER) es personal de una cooperativa.
const ROLE_CHECK = 'users_role_check';
const COOPERATIVE_CHECK = 'users_cooperative_role_check';

function replaceChecks(pgm, internalRoles) {
  const roles = ['SYSTEM_ADMIN', ...internalRoles, 'CUSTOMER'].map((r) => `'${r}'`).join(',');
  const internal = internalRoles.map((r) => `'${r}'`).join(',');
  pgm.sql(`ALTER TABLE users DROP CONSTRAINT ${COOPERATIVE_CHECK}`);
  pgm.sql(`ALTER TABLE users DROP CONSTRAINT ${ROLE_CHECK}`);
  pgm.sql(`ALTER TABLE users ADD CONSTRAINT ${ROLE_CHECK} CHECK (role IN (${roles}))`);
  pgm.sql(
    `ALTER TABLE users ADD CONSTRAINT ${COOPERATIVE_CHECK} CHECK (
      (role IN (${internal}) AND cooperative_id IS NOT NULL)
      OR (role IN ('SYSTEM_ADMIN','CUSTOMER') AND cooperative_id IS NULL))`,
  );
}

exports.up = (pgm) => replaceChecks(pgm, ['COOPERATIVE_ADMIN', 'CLERK', 'DRIVER']);

exports.down = (pgm) => {
  // Revertir no puede borrar cuentas: exige que no existan choferes.
  pgm.sql(`DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM users WHERE role='DRIVER') THEN
      RAISE EXCEPTION 'Existen cuentas de chofer: la reversión requiere un plan sin pérdida de datos.';
    END IF;
  END $$`);
  replaceChecks(pgm, ['COOPERATIVE_ADMIN', 'CLERK']);
};
