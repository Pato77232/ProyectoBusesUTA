exports.up = (pgm) => {
  pgm.addColumn('advertising_contracts', {
    agreement_reference: { type: 'text' },
  });
};

exports.down = (pgm) => {
  pgm.sql(`DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM advertising_contracts WHERE agreement_reference IS NOT NULL) THEN
      RAISE EXCEPTION 'No se puede eliminar la referencia de acuerdos registrados';
    END IF;
  END $$`);
  pgm.dropColumn('advertising_contracts', 'agreement_reference');
};
