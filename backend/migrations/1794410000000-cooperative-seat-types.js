exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE seat_types (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      cooperative_id uuid NOT NULL REFERENCES cooperatives(id) ON DELETE RESTRICT,
      name text NOT NULL CHECK (name=btrim(name) AND char_length(name) BETWEEN 1 AND 50),
      name_key text NOT NULL,
      color text NOT NULL CHECK (color ~ '^#[0-9A-F]{6}$'),
      pricing_category text NOT NULL CHECK (pricing_category IN ('NORMAL','VIP')),
      status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','INACTIVE')),
      system_code text CHECK (system_code IN ('NORMAL','VIP')),
      created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT seat_types_name_unique UNIQUE (cooperative_id,name_key),
      CONSTRAINT seat_types_system_unique UNIQUE (cooperative_id,system_code),
      CONSTRAINT seat_types_id_tenant_unique UNIQUE (id,cooperative_id),
      CONSTRAINT seat_types_normal_active CHECK (system_code IS DISTINCT FROM 'NORMAL' OR status='ACTIVE'),
      CONSTRAINT seat_types_system_pricing CHECK (system_code IS NULL OR system_code=pricing_category)
    );
    INSERT INTO seat_types(cooperative_id,name,name_key,color,pricing_category,system_code)
      SELECT c.id,d.name,d.name_key,d.color,d.code,d.code FROM cooperatives c CROSS JOIN
      (VALUES ('Normal','normal','#2563EB','NORMAL'),('VIP','vip','#7C3AED','VIP')) AS d(name,name_key,color,code);
    -- También cubre altas legítimas de infraestructura/importaciones en la misma transacción.
    CREATE FUNCTION initialize_cooperative_seat_types() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      INSERT INTO seat_types(cooperative_id,name,name_key,color,pricing_category,system_code)
      VALUES(NEW.id,'Normal','normal','#2563EB','NORMAL','NORMAL'),(NEW.id,'VIP','vip','#7C3AED','VIP','VIP');
      RETURN NEW;
    END; $$;
    CREATE TRIGGER cooperative_seat_types AFTER INSERT ON cooperatives
      FOR EACH ROW EXECUTE FUNCTION initialize_cooperative_seat_types();
    CREATE FUNCTION protect_seat_type_identity() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.id IS DISTINCT FROM OLD.id OR NEW.cooperative_id IS DISTINCT FROM OLD.cooperative_id
        OR NEW.system_code IS DISTINCT FROM OLD.system_code OR NEW.pricing_category IS DISTINCT FROM OLD.pricing_category THEN
        RAISE EXCEPTION 'Identidad y tratamiento del tipo son inmutables.' USING ERRCODE='23001';
      END IF;
      RETURN NEW;
    END; $$;
    CREATE TRIGGER seat_type_identity BEFORE UPDATE ON seat_types FOR EACH ROW EXECUTE FUNCTION protect_seat_type_identity();
    ALTER TABLE bus_seats ADD CONSTRAINT bus_seats_id_tenant_unique UNIQUE(id,cooperative_id);
    CREATE TRIGGER seat_delete_protected BEFORE DELETE ON bus_seats FOR EACH ROW EXECUTE FUNCTION protect_bus_seats();
    CREATE TABLE bus_seat_type_assignments (
      seat_id uuid PRIMARY KEY,
      cooperative_id uuid NOT NULL,
      seat_type_id uuid NOT NULL,
      name text NOT NULL,
      color text NOT NULL CHECK (color ~ '^#[0-9A-F]{6}$'),
      pricing_category text NOT NULL CHECK (pricing_category IN ('NORMAL','VIP')),
      CONSTRAINT assignment_seat_tenant_fk FOREIGN KEY(seat_id,cooperative_id) REFERENCES bus_seats(id,cooperative_id) ON DELETE RESTRICT,
      CONSTRAINT assignment_type_tenant_fk FOREIGN KEY(seat_type_id,cooperative_id) REFERENCES seat_types(id,cooperative_id) ON DELETE RESTRICT
    );
    INSERT INTO bus_seat_type_assignments(seat_id,cooperative_id,seat_type_id,name,color,pricing_category)
      SELECT s.id,s.cooperative_id,t.id,t.name,t.color,t.pricing_category FROM bus_seats s
      JOIN seat_types t ON t.cooperative_id=s.cooperative_id AND t.system_code=s.category
      WHERE s.category IN ('NORMAL','VIP');
    CREATE FUNCTION validate_seat_type_assignment() RETURNS trigger LANGUAGE plpgsql AS $$
    DECLARE source_category text; chosen seat_types%ROWTYPE;
    BEGIN
      SELECT category INTO source_category FROM bus_seats WHERE id=NEW.seat_id AND cooperative_id=NEW.cooperative_id;
      SELECT * INTO chosen FROM seat_types WHERE id=NEW.seat_type_id AND cooperative_id=NEW.cooperative_id FOR SHARE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Tipo ajeno o inexistente.' USING ERRCODE='23503'; END IF;
      IF source_category IS DISTINCT FROM NEW.pricing_category OR chosen.pricing_category IS DISTINCT FROM NEW.pricing_category
        OR chosen.name IS DISTINCT FROM NEW.name OR chosen.color IS DISTINCT FROM NEW.color OR chosen.status <> 'ACTIVE' THEN
        RAISE EXCEPTION 'Asignación de tipo incoherente.' USING ERRCODE='23514';
      END IF;
      RETURN NEW;
    END; $$;
    CREATE TRIGGER assignment_integrity BEFORE INSERT ON bus_seat_type_assignments FOR EACH ROW EXECUTE FUNCTION validate_seat_type_assignment();
    CREATE TRIGGER assignment_immutable AFTER UPDATE OR DELETE ON bus_seat_type_assignments
      FOR EACH ROW EXECUTE FUNCTION protect_bus_seats();
  `);
};
exports.down = (pgm) => {
  pgm.sql(`
    DO $$ BEGIN
      IF EXISTS (SELECT 1 FROM seat_types WHERE system_code IS NULL OR status <> 'ACTIVE'
        OR (system_code='NORMAL' AND (name<>'Normal' OR color<>'#2563EB'))
        OR (system_code='VIP' AND (name<>'VIP' OR color<>'#7C3AED')))
        OR EXISTS (
          SELECT 1 FROM bus_seat_type_assignments a JOIN seat_types t
            ON t.id=a.seat_type_id AND t.cooperative_id=a.cooperative_id
          WHERE t.system_code IS NULL OR a.name<>t.name OR a.color<>t.color OR a.pricing_category<>t.pricing_category
        )
        OR EXISTS (
          SELECT 1 FROM route_sheet_commercial_inventories i,
            LATERAL jsonb_array_elements(i.snapshot->'seats') s
          WHERE s ? 'seatType' AND s->'seatType' <> 'null'::jsonb AND
            (NOT EXISTS (SELECT 1 FROM seat_types t WHERE t.id::text=s#>>'{seatType,id}' AND t.system_code=s->>'category'
              AND t.name=s#>>'{seatType,name}' AND t.color=s#>>'{seatType,color}' AND t.pricing_category=s#>>'{seatType,pricingCategory}'))
        ) OR EXISTS (
          SELECT 1 FROM bookings b,LATERAL jsonb_array_elements(b.summary->'passengers') p
          WHERE p ? 'seatType' AND p->'seatType' <> 'null'::jsonb AND
            (NOT EXISTS (SELECT 1 FROM seat_types t WHERE t.id::text=p#>>'{seatType,id}' AND t.system_code=p->>'seatCategory'
              AND t.name=p#>>'{seatType,name}' AND t.color=p#>>'{seatType,color}' AND t.pricing_category=p#>>'{seatType,pricingCategory}'))
        ) THEN
        RAISE EXCEPTION 'Reversión incompatible: conservar tipos e historia; requiere respaldo y plan explícito.';
      END IF;
    END $$;
    DROP TABLE bus_seat_type_assignments;
    DROP TRIGGER seat_delete_protected ON bus_seats;
    ALTER TABLE bus_seats DROP CONSTRAINT bus_seats_id_tenant_unique;
    DROP FUNCTION validate_seat_type_assignment();
    DROP TRIGGER seat_type_identity ON seat_types;
    DROP FUNCTION protect_seat_type_identity();
    DROP TRIGGER cooperative_seat_types ON cooperatives;
    DROP FUNCTION initialize_cooperative_seat_types();
    DROP TABLE seat_types;
  `);
};
