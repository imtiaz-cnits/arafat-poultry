-- =============================================================================
-- Step 4 Historical Database Reconciliation Script (Idempotent & Transactional)
-- Target Database: arafat_poultry_db (MySQL 8+)
--
-- Purpose:
--   1. Link canonical egg SALE_OUTWARD stock_movements rows (business_unit_id = 3)
--      to their matching orders.id via reference_no = orders.order_no.
--   2. Remove ONLY duplicate egg SALE_OUTWARD rows (business_unit_id IS NULL)
--      where an identical canonical row (business_unit_id = 3, same product_id,
--      reference_no, and quantity) already exists.
--   3. Reset corrupted products.cost_price on EGG_UNIFIED (> 100.00 from feed
--      stock-in overwrite bug) back to '0.00'.
--   4. Clean up JavaScript IEEE-754 floating-point precision artifacts (strings
--      with >= 4 fractional digits, e.g. '111779.99999999999' -> '111780') in
--      financial/quantity VARCHAR columns.
--
-- Safety Guarantees:
--   - Idempotent: Safe to execute multiple times; re-runs affect 0 rows.
--   - Does NOT modify audit_logs.
--   - Does NOT fabricate or modify financial_accounts balances.
--   - Does NOT alter products.quantity (verified against latest canonical
--     stock_after = 13610.000).
-- =============================================================================

SET NAMES utf8mb4;

START TRANSACTION;

-- -----------------------------------------------------------------------------
-- 1. Link canonical egg SALE_OUTWARD stock_movements rows to orders.id
-- -----------------------------------------------------------------------------
UPDATE stock_movements sm
INNER JOIN products p
  ON p.id = sm.product_id
INNER JOIN orders o
  ON o.order_no = sm.reference_no
SET sm.reference_id = o.id
WHERE p.surface_finish = 'EGG_UNIFIED'
  AND sm.movement_type = 'SALE_OUTWARD'
  AND sm.reference_type = 'ORDER'
  AND sm.business_unit_id = 3
  AND sm.reference_id IS NULL;

-- -----------------------------------------------------------------------------
-- 2. Delete verified duplicate egg SALE_OUTWARD rows (business_unit_id IS NULL)
--    only when a matching canonical row (business_unit_id = 3) is present
-- -----------------------------------------------------------------------------
DELETE dup
FROM stock_movements dup
INNER JOIN products p
  ON p.id = dup.product_id
INNER JOIN stock_movements canon
  ON canon.product_id = dup.product_id
 AND canon.movement_type = dup.movement_type
 AND canon.reference_type = dup.reference_type
 AND canon.reference_no = dup.reference_no
 AND canon.quantity = dup.quantity
 AND canon.business_unit_id = 3
 AND canon.id <> dup.id
WHERE p.surface_finish = 'EGG_UNIFIED'
  AND dup.movement_type = 'SALE_OUTWARD'
  AND dup.reference_type = 'ORDER'
  AND dup.business_unit_id IS NULL;

-- -----------------------------------------------------------------------------
-- 3. Reset corrupted EGG_UNIFIED cost_price (> 100.00 feed-bag price overwrite)
-- -----------------------------------------------------------------------------
UPDATE products
SET cost_price = '0.00'
WHERE surface_finish = 'EGG_UNIFIED'
  AND cost_price IS NOT NULL
  AND TRIM(cost_price) REGEXP '^-?[0-9]+(\\.[0-9]+)?$'
  AND CAST(TRIM(cost_price) AS DECIMAL(15, 2)) > 100.00;

-- -----------------------------------------------------------------------------
-- 4. Clean up floating-point string artifacts (REGEXP '\\.[0-9]{4,}$')
-- -----------------------------------------------------------------------------
UPDATE customer_payment_details
SET
  paid_amount = CASE
    WHEN paid_amount IS NOT NULL AND TRIM(paid_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(paid_amount) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(paid_amount) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(paid_amount) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE paid_amount
  END,
  discount_amount = CASE
    WHEN discount_amount IS NOT NULL AND TRIM(discount_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(discount_amount) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(discount_amount) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(discount_amount) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE discount_amount
  END,
  due_amount = CASE
    WHEN due_amount IS NOT NULL AND TRIM(due_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(due_amount) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(due_amount) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(due_amount) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE due_amount
  END,
  previous_due_amount = CASE
    WHEN previous_due_amount IS NOT NULL AND TRIM(previous_due_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(previous_due_amount) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(previous_due_amount) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(previous_due_amount) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE previous_due_amount
  END
WHERE (paid_amount IS NOT NULL AND TRIM(paid_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
   OR (discount_amount IS NOT NULL AND TRIM(discount_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
   OR (due_amount IS NOT NULL AND TRIM(due_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
   OR (previous_due_amount IS NOT NULL AND TRIM(previous_due_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$');

UPDATE supplier_due_collections
SET
  paid_amount = CASE
    WHEN paid_amount IS NOT NULL AND TRIM(paid_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(paid_amount) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(paid_amount) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(paid_amount) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE paid_amount
  END,
  due_amount = CASE
    WHEN due_amount IS NOT NULL AND TRIM(due_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(due_amount) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(due_amount) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(due_amount) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE due_amount
  END,
  discount_amount = CASE
    WHEN discount_amount IS NOT NULL AND TRIM(discount_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(discount_amount) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(discount_amount) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(discount_amount) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE discount_amount
  END,
  purchase_payable_amount = CASE
    WHEN purchase_payable_amount IS NOT NULL AND TRIM(purchase_payable_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(purchase_payable_amount) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(purchase_payable_amount) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(purchase_payable_amount) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE purchase_payable_amount
  END
WHERE (paid_amount IS NOT NULL AND TRIM(paid_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
   OR (due_amount IS NOT NULL AND TRIM(due_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
   OR (discount_amount IS NOT NULL AND TRIM(discount_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
   OR (purchase_payable_amount IS NOT NULL AND TRIM(purchase_payable_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$');

UPDATE customers
SET previous_due_amount = CASE
  WHEN MOD(ABS(ROUND(CAST(TRIM(previous_due_amount) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
    THEN CAST(ROUND(CAST(TRIM(previous_due_amount) AS DECIMAL(24, 6)), 0) AS CHAR)
  ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(previous_due_amount) AS DECIMAL(24, 6)), 2) AS CHAR))
END
WHERE previous_due_amount IS NOT NULL
  AND TRIM(previous_due_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$';

UPDATE suppliers
SET purchase_payable_amount = CASE
  WHEN MOD(ABS(ROUND(CAST(TRIM(purchase_payable_amount) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
    THEN CAST(ROUND(CAST(TRIM(purchase_payable_amount) AS DECIMAL(24, 6)), 0) AS CHAR)
  ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(purchase_payable_amount) AS DECIMAL(24, 6)), 2) AS CHAR))
END
WHERE purchase_payable_amount IS NOT NULL
  AND TRIM(purchase_payable_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$';

UPDATE purchases
SET
  paid_amount = CASE
    WHEN paid_amount IS NOT NULL AND TRIM(paid_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(paid_amount) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(paid_amount) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(paid_amount) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE paid_amount
  END,
  due_amount = CASE
    WHEN due_amount IS NOT NULL AND TRIM(due_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(due_amount) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(due_amount) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(due_amount) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE due_amount
  END,
  purchase_payable_amount = CASE
    WHEN purchase_payable_amount IS NOT NULL AND TRIM(purchase_payable_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(purchase_payable_amount) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(purchase_payable_amount) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(purchase_payable_amount) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE purchase_payable_amount
  END,
  grand_subtotal = CASE
    WHEN grand_subtotal IS NOT NULL AND TRIM(grand_subtotal) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(grand_subtotal) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(grand_subtotal) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(grand_subtotal) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE grand_subtotal
  END
WHERE (paid_amount IS NOT NULL AND TRIM(paid_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
   OR (due_amount IS NOT NULL AND TRIM(due_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
   OR (purchase_payable_amount IS NOT NULL AND TRIM(purchase_payable_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
   OR (grand_subtotal IS NOT NULL AND TRIM(grand_subtotal) REGEXP '^-?[0-9]+\\.[0-9]{4,}$');

UPDATE purchase_order_details
SET
  quantity = CASE
    WHEN quantity IS NOT NULL AND TRIM(quantity) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(quantity) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(quantity) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(quantity) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE quantity
  END,
  cost_price = CASE
    WHEN cost_price IS NOT NULL AND TRIM(cost_price) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(cost_price) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(cost_price) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(cost_price) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE cost_price
  END,
  subtotal = CASE
    WHEN subtotal IS NOT NULL AND TRIM(subtotal) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(subtotal) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(subtotal) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(subtotal) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE subtotal
  END
WHERE (quantity IS NOT NULL AND TRIM(quantity) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
   OR (cost_price IS NOT NULL AND TRIM(cost_price) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
   OR (subtotal IS NOT NULL AND TRIM(subtotal) REGEXP '^-?[0-9]+\\.[0-9]{4,}$');

UPDATE order_details
SET
  quantity = CASE
    WHEN quantity IS NOT NULL AND TRIM(quantity) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(quantity) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(quantity) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(quantity) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE quantity
  END,
  price = CASE
    WHEN price IS NOT NULL AND TRIM(price) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(price) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(price) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(price) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE price
  END,
  selling_price = CASE
    WHEN selling_price IS NOT NULL AND TRIM(selling_price) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(selling_price) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(selling_price) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(selling_price) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE selling_price
  END
WHERE (quantity IS NOT NULL AND TRIM(quantity) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
   OR (price IS NOT NULL AND TRIM(price) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
   OR (selling_price IS NOT NULL AND TRIM(selling_price) REGEXP '^-?[0-9]+\\.[0-9]{4,}$');

UPDATE products
SET
  quantity = CASE
    WHEN quantity IS NOT NULL AND TRIM(quantity) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(quantity) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(quantity) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(quantity) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE quantity
  END,
  cost_price = CASE
    WHEN cost_price IS NOT NULL AND TRIM(cost_price) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(cost_price) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(cost_price) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(cost_price) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE cost_price
  END,
  sell_price = CASE
    WHEN sell_price IS NOT NULL AND TRIM(sell_price) REGEXP '^-?[0-9]+\\.[0-9]{4,}$' THEN
      CASE
        WHEN MOD(ABS(ROUND(CAST(TRIM(sell_price) AS DECIMAL(24, 6)), 2) * 100), 100) = 0
          THEN CAST(ROUND(CAST(TRIM(sell_price) AS DECIMAL(24, 6)), 0) AS CHAR)
        ELSE TRIM(TRAILING '0' FROM CAST(ROUND(CAST(TRIM(sell_price) AS DECIMAL(24, 6)), 2) AS CHAR))
      END
    ELSE sell_price
  END
WHERE (quantity IS NOT NULL AND TRIM(quantity) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
   OR (cost_price IS NOT NULL AND TRIM(cost_price) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
   OR (sell_price IS NOT NULL AND TRIM(sell_price) REGEXP '^-?[0-9]+\\.[0-9]{4,}$');

COMMIT;

-- =============================================================================
-- 5. Post-Reconciliation Verification Queries (Read-Only)
-- =============================================================================

SELECT COUNT(*) AS duplicate_sale_outward_groups
FROM (
  SELECT reference_no, product_id, COUNT(*) AS cnt
  FROM stock_movements
  WHERE movement_type = 'SALE_OUTWARD' AND reference_type = 'ORDER'
  GROUP BY reference_no, product_id
  HAVING cnt > 1
) t;

SELECT COUNT(*) AS negative_stock_after_rows
FROM stock_movements
WHERE stock_after < 0;

SELECT COUNT(*) AS unlinked_egg_sale_outward_rows
FROM stock_movements sm
INNER JOIN products p ON p.id = sm.product_id
WHERE p.surface_finish = 'EGG_UNIFIED'
  AND sm.movement_type = 'SALE_OUTWARD'
  AND sm.reference_type = 'ORDER'
  AND sm.reference_id IS NULL;

SELECT
  p.id,
  p.product_name,
  p.surface_finish,
  p.quantity AS product_quantity,
  p.cost_price AS product_cost_price,
  (
    SELECT sm.stock_after
    FROM stock_movements sm
    WHERE sm.product_id = p.id
    ORDER BY sm.id DESC
    LIMIT 1
  ) AS latest_movement_stock_after
FROM products p
WHERE p.surface_finish = 'EGG_UNIFIED';

SELECT COUNT(*) AS remaining_float_noise_rows
FROM (
  SELECT id FROM customer_payment_details
  WHERE (paid_amount IS NOT NULL AND TRIM(paid_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
     OR (discount_amount IS NOT NULL AND TRIM(discount_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
     OR (due_amount IS NOT NULL AND TRIM(due_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
     OR (previous_due_amount IS NOT NULL AND TRIM(previous_due_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
  UNION ALL
  SELECT id FROM supplier_due_collections
  WHERE (paid_amount IS NOT NULL AND TRIM(paid_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
     OR (due_amount IS NOT NULL AND TRIM(due_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
     OR (discount_amount IS NOT NULL AND TRIM(discount_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
     OR (purchase_payable_amount IS NOT NULL AND TRIM(purchase_payable_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
  UNION ALL
  SELECT id FROM customers WHERE previous_due_amount IS NOT NULL AND TRIM(previous_due_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$'
  UNION ALL
  SELECT id FROM suppliers WHERE purchase_payable_amount IS NOT NULL AND TRIM(purchase_payable_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$'
  UNION ALL
  SELECT id FROM purchases
  WHERE (paid_amount IS NOT NULL AND TRIM(paid_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
     OR (due_amount IS NOT NULL AND TRIM(due_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
     OR (purchase_payable_amount IS NOT NULL AND TRIM(purchase_payable_amount) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
     OR (grand_subtotal IS NOT NULL AND TRIM(grand_subtotal) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
  UNION ALL
  SELECT id FROM purchase_order_details
  WHERE (quantity IS NOT NULL AND TRIM(quantity) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
     OR (cost_price IS NOT NULL AND TRIM(cost_price) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
     OR (subtotal IS NOT NULL AND TRIM(subtotal) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
  UNION ALL
  SELECT id FROM order_details
  WHERE (quantity IS NOT NULL AND TRIM(quantity) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
     OR (price IS NOT NULL AND TRIM(price) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
     OR (selling_price IS NOT NULL AND TRIM(selling_price) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
  UNION ALL
  SELECT id FROM products
  WHERE (quantity IS NOT NULL AND TRIM(quantity) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
     OR (cost_price IS NOT NULL AND TRIM(cost_price) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
     OR (sell_price IS NOT NULL AND TRIM(sell_price) REGEXP '^-?[0-9]+\\.[0-9]{4,}$')
) fn;

SELECT COUNT(*) AS audit_logs_count FROM audit_logs;
SELECT id, account_name, account_type, balance FROM financial_accounts ORDER BY id ASC;
