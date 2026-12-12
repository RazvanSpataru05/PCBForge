-- Prices in EUR for the public demo templates (#19-#30), valid from 2026-12-12.
-- 0 means free: any logged-in user can open the template read-only.
-- Paid templates cost between 0.50 and 20.00 EUR (the limits the API enforces).
-- Safe to run more than once: a template that already has a price is skipped.

BEGIN;

SELECT setval(pg_get_serial_sequence('template_prices', 'id'), (SELECT COALESCE(MAX(id), 1) FROM template_prices));

INSERT INTO template_prices (template_id, price, valid_from)
SELECT t.id, v.price, TIMESTAMPTZ '2026-12-12 00:00:00+02'
FROM (VALUES
    (19, 12.00),
    (20, 6.50),
    (21, 4.00),
    (22, 0.00),
    (23, 9.00),
    (24, 0.00),
    (25, 0.00),
    (26, 11.00),
    (27, 8.50),
    (28, 15.00),
    (29, 7.00),
    (30, 5.50)
) AS v(template_id, price)
JOIN templates t ON t.id = v.template_id
WHERE NOT EXISTS (SELECT 1 FROM template_prices p WHERE p.template_id = t.id);

COMMIT;
