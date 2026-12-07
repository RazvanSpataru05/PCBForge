BEGIN;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'bom_items')
       AND EXISTS (SELECT 1 FROM bom_items) THEN
        RAISE EXCEPTION 'bom_items is not empty, nothing was dropped';
    END IF;
END $$;

DROP TABLE IF EXISTS bom_items;

COMMIT;
