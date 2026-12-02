-- =====================================
-- DBS CA1: Create Review Function
-- =====================================

CREATE OR REPLACE FUNCTION create_review(
    p_member_id INTEGER,
    p_product_id INTEGER,
    p_rating INTEGER,
    p_review_text TEXT
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_review_id INTEGER;
BEGIN

    -- Check if member exists
    IF NOT EXISTS (
        SELECT 1
        FROM member
        WHERE id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Member does not exist';
    END IF;

    -- Check if product exists
    IF NOT EXISTS (
        SELECT 1
        FROM product
        WHERE id = p_product_id
    ) THEN
        RAISE EXCEPTION 'Product does not exist';
    END IF;

    -- Validate rating
    IF p_rating IS NULL
       OR p_rating < 1
       OR p_rating > 5 THEN
        RAISE EXCEPTION 'Rating must be between 1 and 5';
    END IF;

    -- Validate review text
    IF p_review_text IS NULL
       OR LENGTH(TRIM(p_review_text)) = 0 THEN
        RAISE EXCEPTION 'Review text cannot be empty';
    END IF;

    -- Check if member purchased the product
    IF NOT EXISTS (
        SELECT 1
        FROM sale_order so
        JOIN sale_order_item soi
            ON so.id = soi.sale_order_id
        WHERE so.member_id = p_member_id
          AND soi.product_id = p_product_id
          AND so.status = 'COMPLETED'
    ) THEN
        RAISE EXCEPTION
            'Member has not purchased this product in a completed order';
    END IF;

    -- Insert review
    INSERT INTO review (
        member_id,
        product_id,
        rating,
        review_text
    )
    VALUES (
        p_member_id,
        p_product_id,
        p_rating,
        p_review_text
    )
    RETURNING id INTO v_review_id;

    RETURN v_review_id;

END;
$$;