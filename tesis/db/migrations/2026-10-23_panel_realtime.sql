-- Transactional invalidations: emitted only on COMMIT, containing identifiers only.
-- Idempotent. Applied by scripts/levantar.ps1; no workflow exports need modification.
CREATE OR REPLACE FUNCTION public.marketflow_panel_notify() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE row_data record; message jsonb; lead_reference text; entity_id text;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW IS NOT DISTINCT FROM OLD THEN RETURN NEW; END IF;
  IF TG_OP = 'TRUNCATE' THEN
    message := jsonb_build_object('resource', TG_ARGV[0], 'operation', TG_OP);
  ELSE
    IF TG_OP = 'DELETE' THEN row_data := OLD; ELSE row_data := NEW; END IF;
    entity_id := row_data.id::text;
    IF TG_ARGV[0] = 'leads' THEN lead_reference := entity_id;
    ELSIF TG_TABLE_NAME IN ('lead_events', 'lead_interactions', 'seguimientos') THEN lead_reference := row_data.lead_id::text;
    END IF;
    IF TG_TABLE_NAME = 'propiedad_fotos' THEN entity_id := row_data.propiedad_id::text; END IF;
    message := jsonb_build_object('resource', TG_ARGV[0], 'operation', TG_OP,
       'id', entity_id, 'lead_id', lead_reference);
  END IF;
  PERFORM pg_notify('marketflow_panel_events', message::text);
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF TG_OP = 'TRUNCATE' THEN RETURN NULL; END IF;
  RETURN NEW;
END $$;

DO $$
DECLARE item record;
BEGIN
  FOR item IN SELECT * FROM (VALUES
    ('leads','leads'), ('lead_events','lead-detail'), ('lead_interactions','lead-detail'),
    ('seguimientos','lead-detail'), ('wa_mensajes','lead-detail'), ('propiedades','propiedades'), ('propiedad_fotos','propiedades'), ('agentes','agentes')
  ) AS mapping(table_name, resource)
  LOOP
    IF to_regclass('public.' || item.table_name) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS marketflow_panel_change ON public.%I', item.table_name);
      EXECUTE format('CREATE TRIGGER marketflow_panel_change AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.marketflow_panel_notify(%L)', item.table_name, item.resource);
      EXECUTE format('DROP TRIGGER IF EXISTS marketflow_panel_truncate ON public.%I', item.table_name);
      EXECUTE format('CREATE TRIGGER marketflow_panel_truncate AFTER TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.marketflow_panel_notify(%L)', item.table_name, item.resource);
    END IF;
  END LOOP;
END $$;
