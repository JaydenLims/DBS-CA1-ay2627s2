-- Admin dashboard summary function.
-- Run after the base schema and seed data have been installed.
-- Supported age groups: under_18, 18_25, 26_35, 36_45, 46_60, over_60.

CREATE OR REPLACE FUNCTION public.get_sale_order_summary(
    p_start_date DATE DEFAULT NULL,
    p_end_date DATE DEFAULT NULL,
    p_product_type TEXT DEFAULT NULL,
    p_gender TEXT DEFAULT NULL,
    p_status TEXT DEFAULT NULL,
    p_sort_by TEXT DEFAULT 'order_date',
    p_age_group TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    v_product_type TEXT := NULLIF(BTRIM(p_product_type), '');
    v_gender TEXT := UPPER(NULLIF(BTRIM(p_gender), ''));
    v_status TEXT := UPPER(NULLIF(BTRIM(p_status), ''));
    v_sort_by TEXT := LOWER(COALESCE(NULLIF(BTRIM(p_sort_by), ''), 'order_date'));
    v_age_group TEXT := LOWER(NULLIF(BTRIM(p_age_group), ''));
    v_result JSONB;
BEGIN
    IF p_start_date IS NOT NULL AND p_end_date IS NOT NULL AND p_start_date > p_end_date THEN
        RAISE EXCEPTION 'Start date must be on or before end date.' USING ERRCODE = 'P0001';
    END IF;

    IF v_gender IS NOT NULL AND v_gender NOT IN ('M', 'F') THEN
        RAISE EXCEPTION 'Gender filter must be M or F.' USING ERRCODE = 'P0001';
    END IF;

    IF v_status IS NOT NULL AND v_status NOT IN ('COMPLETED', 'PACKING', 'CANCELLED') THEN
        RAISE EXCEPTION 'Status filter is not valid.' USING ERRCODE = 'P0001';
    END IF;

    IF v_sort_by NOT IN ('order_date', 'total_amount', 'customer_name', 'status', 'order_count', 'spending') THEN
        RAISE EXCEPTION 'Sort option is not valid.' USING ERRCODE = 'P0001';
    END IF;

    IF v_age_group IS NOT NULL AND v_age_group NOT IN ('under_18', '18_25', '26_35', '36_45', '46_60', 'over_60') THEN
        RAISE EXCEPTION 'Age group filter is not valid.' USING ERRCODE = 'P0001';
    END IF;

    WITH filtered_lines AS (
        SELECT
            so.id AS order_id,
            so.order_datetime AS order_date,
            so.status,
            m.id AS customer_id,
            m.username AS customer_name,
            m.gender::TEXT AS gender,
            p.name AS product_name,
            p.product_type,
            soi.quantity,
            p.unit_price,
            (soi.quantity * p.unit_price)::NUMERIC AS line_total
        FROM public.sale_order so
        JOIN public.member m ON m.id = so.member_id
        JOIN public.sale_order_item soi ON soi.sale_order_id = so.id
        JOIN public.product p ON p.id = soi.product_id
        WHERE (p_start_date IS NULL OR so.order_datetime >= p_start_date::TIMESTAMP)
          AND (p_end_date IS NULL OR so.order_datetime < (p_end_date + 1)::TIMESTAMP)
          AND (v_product_type IS NULL OR p.product_type = v_product_type)
          AND (v_gender IS NULL OR m.gender::TEXT = v_gender)
          AND (v_status IS NULL OR so.status = v_status)
          AND (
              v_age_group IS NULL
              OR CASE
                  WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) < 18 THEN 'under_18'
                  WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 18 AND 25 THEN '18_25'
                  WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 26 AND 35 THEN '26_35'
                  WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 36 AND 45 THEN '36_45'
                  WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 46 AND 60 THEN '46_60'
                  ELSE 'over_60'
              END = v_age_group
          )
    ),
    order_totals AS (
        SELECT order_id, customer_id, status, SUM(line_total)::NUMERIC AS order_total
        FROM filtered_lines
        GROUP BY order_id, customer_id, status
    ),
    member_metrics AS (
        SELECT customer_id, COUNT(*)::BIGINT AS order_count,
               SUM(order_total)::NUMERIC AS total_spending
        FROM order_totals
        GROUP BY customer_id
    ),
    summary AS (
        SELECT COUNT(*)::BIGINT AS total_orders,
               COALESCE(SUM(order_total), 0)::NUMERIC AS total_revenue,
               COUNT(DISTINCT customer_id)::BIGINT AS total_customers,
               COALESCE(AVG(order_total), 0)::NUMERIC AS average_order_value
        FROM order_totals
    )
    SELECT jsonb_build_object(
        'rows', COALESCE((
            SELECT jsonb_agg(
                jsonb_build_object(
                    'orderId', fl.order_id,
                    'orderDate', fl.order_date,
                    'customerId', fl.customer_id,
                    'customerName', fl.customer_name,
                    'gender', fl.gender,
                    'productName', fl.product_name,
                    'productType', fl.product_type,
                    'quantity', fl.quantity,
                    'unitPrice', fl.unit_price,
                    'totalAmount', fl.line_total,
                    'status', fl.status
                )
                ORDER BY
                    CASE WHEN v_sort_by = 'order_date' THEN fl.order_date END DESC NULLS LAST,
                    CASE WHEN v_sort_by = 'total_amount' THEN ot.order_total END DESC NULLS LAST,
                    CASE WHEN v_sort_by = 'customer_name' THEN LOWER(fl.customer_name) END ASC NULLS LAST,
                    CASE WHEN v_sort_by = 'status' THEN fl.status END ASC NULLS LAST,
                    CASE WHEN v_sort_by = 'order_count' THEN mm.order_count END DESC NULLS LAST,
                    CASE WHEN v_sort_by = 'spending' THEN mm.total_spending END DESC NULLS LAST,
                    fl.order_date DESC, fl.order_id, fl.product_name
            )
            FROM filtered_lines fl
            JOIN order_totals ot ON ot.order_id = fl.order_id
            JOIN member_metrics mm ON mm.customer_id = fl.customer_id
        ), '[]'::JSONB),
        'summary', (
            SELECT jsonb_build_object(
                'totalOrders', total_orders,
                'totalRevenue', total_revenue,
                'totalCustomers', total_customers,
                'averageOrderValue', average_order_value
            )
            FROM summary
        )
    ) INTO v_result;

    RETURN v_result;
END;
$$;
