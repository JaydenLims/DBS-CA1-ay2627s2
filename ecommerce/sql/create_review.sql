-- Review and comment business logic for ST0525 DBS CA1.
-- Run sql/create_tables.sql before running this file.

CREATE OR REPLACE FUNCTION public.create_review(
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
    IF p_member_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.member m WHERE m.id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Member does not exist.' USING ERRCODE = 'P0001';
    END IF;

    IF p_product_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.product p WHERE p.id = p_product_id
    ) THEN
        RAISE EXCEPTION 'Product does not exist.' USING ERRCODE = 'P0001';
    END IF;

    IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
        RAISE EXCEPTION 'Rating must be between 1 and 5.' USING ERRCODE = 'P0001';
    END IF;

    IF p_review_text IS NULL OR LENGTH(BTRIM(p_review_text)) = 0 THEN
        RAISE EXCEPTION 'Review text cannot be empty.' USING ERRCODE = 'P0001';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.sale_order so
        JOIN public.sale_order_item soi ON soi.sale_order_id = so.id
        WHERE so.member_id = p_member_id
          AND soi.product_id = p_product_id
          AND so.status = 'COMPLETED'
    ) THEN
        RAISE EXCEPTION 'You can review a product only after purchasing it in a completed order.'
            USING ERRCODE = 'P0001';
    END IF;

    INSERT INTO public.review (member_id, product_id, rating, review_text)
    VALUES (p_member_id, p_product_id, p_rating, BTRIM(p_review_text))
    RETURNING id INTO v_review_id;

    RETURN v_review_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_review(
    p_member_id INTEGER,
    p_review_id INTEGER,
    p_rating INTEGER,
    p_review_text TEXT
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_updated_id INTEGER;
BEGIN
    IF p_member_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.member m WHERE m.id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Member does not exist.' USING ERRCODE = 'P0001';
    END IF;
    IF p_review_id IS NULL THEN
        RAISE EXCEPTION 'Review ID is required.' USING ERRCODE = 'P0001';
    END IF;
    IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
        RAISE EXCEPTION 'Rating must be between 1 and 5.' USING ERRCODE = 'P0001';
    END IF;
    IF p_review_text IS NULL OR LENGTH(BTRIM(p_review_text)) = 0 THEN
        RAISE EXCEPTION 'Review text cannot be empty.' USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.review r
       SET rating = p_rating,
           review_text = BTRIM(p_review_text),
           updated_at = CURRENT_TIMESTAMP
     WHERE r.id = p_review_id AND r.member_id = p_member_id
    RETURNING r.id INTO v_updated_id;

    IF v_updated_id IS NULL THEN
        RAISE EXCEPTION 'Review was not found or does not belong to this member.'
            USING ERRCODE = 'P0001';
    END IF;
    RETURN v_updated_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_review(
    p_member_id INTEGER,
    p_review_id INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_member_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.member m WHERE m.id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Member does not exist.' USING ERRCODE = 'P0001';
    END IF;
    IF p_review_id IS NULL THEN
        RAISE EXCEPTION 'Review ID is required.' USING ERRCODE = 'P0001';
    END IF;

    DELETE FROM public.review r
     WHERE r.id = p_review_id AND r.member_id = p_member_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review was not found or does not belong to this member.'
            USING ERRCODE = 'P0001';
    END IF;
    -- The review_id foreign key on comment cascades the removal to all comments.
    RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_reviews(p_member_id INTEGER)
RETURNS TABLE (
    id INTEGER,
    member_id INTEGER,
    product_id INTEGER,
    product_name CHARACTER VARYING,
    rating INTEGER,
    review_text TEXT,
    created_at TIMESTAMP,
    updated_at TIMESTAMP
)
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_member_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.member m WHERE m.id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Member does not exist.' USING ERRCODE = 'P0001';
    END IF;

    RETURN QUERY
    SELECT r.id, r.member_id, r.product_id, p.name,
           r.rating, r.review_text, r.created_at, r.updated_at
      FROM public.review r
      JOIN public.product p ON p.id = r.product_id
     WHERE r.member_id = p_member_id
     ORDER BY r.created_at DESC, r.id DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_comment(
    p_member_id INTEGER,
    p_review_id INTEGER,
    p_parent_comment_id INTEGER,
    p_comment_text TEXT
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_comment_id INTEGER;
BEGIN
    IF p_member_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.member m WHERE m.id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Member does not exist.' USING ERRCODE = 'P0001';
    END IF;
    IF p_review_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.review r WHERE r.id = p_review_id
    ) THEN
        RAISE EXCEPTION 'Review does not exist.' USING ERRCODE = 'P0001';
    END IF;
    IF p_parent_comment_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.comment c
         WHERE c.id = p_parent_comment_id AND c.review_id = p_review_id
    ) THEN
        RAISE EXCEPTION 'Parent comment does not belong to this review.'
            USING ERRCODE = 'P0001';
    END IF;
    IF p_comment_text IS NULL OR LENGTH(BTRIM(p_comment_text)) = 0 THEN
        RAISE EXCEPTION 'Comment text cannot be empty.' USING ERRCODE = 'P0001';
    END IF;

    INSERT INTO public.comment (review_id, member_id, parent_comment_id, comment_text)
    VALUES (p_review_id, p_member_id, p_parent_comment_id, BTRIM(p_comment_text))
    RETURNING id INTO v_comment_id;
    RETURN v_comment_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_comments(p_review_id INTEGER)
RETURNS TABLE (
    id INTEGER,
    review_id INTEGER,
    member_id INTEGER,
    member_username CHARACTER VARYING,
    parent_comment_id INTEGER,
    comment_text TEXT,
    created_at TIMESTAMP,
    updated_at TIMESTAMP
)
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_review_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.review r WHERE r.id = p_review_id
    ) THEN
        RAISE EXCEPTION 'Review does not exist.' USING ERRCODE = 'P0001';
    END IF;

    RETURN QUERY
    SELECT c.id, c.review_id, c.member_id, m.username,
           c.parent_comment_id, c.comment_text, c.created_at, c.updated_at
      FROM public.comment c
      JOIN public.member m ON m.id = c.member_id
     WHERE c.review_id = p_review_id
     ORDER BY c.created_at ASC, c.id ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_comment(
    p_member_id INTEGER,
    p_comment_id INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_member_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.member m WHERE m.id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Member does not exist.' USING ERRCODE = 'P0001';
    END IF;
    IF p_comment_id IS NULL THEN
        RAISE EXCEPTION 'Comment ID is required.' USING ERRCODE = 'P0001';
    END IF;

    DELETE FROM public.comment c
     WHERE c.id = p_comment_id AND c.member_id = p_member_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Comment was not found or does not belong to this member.'
            USING ERRCODE = 'P0001';
    END IF;
    -- Replies remain visible as top-level comments when their parent is removed.
    RETURN TRUE;
END;
$$;

-- Additional read function used by the product detail page to show all members'
-- reviews for the selected product (get_reviews is reserved for a member's own reviews).
CREATE OR REPLACE FUNCTION public.get_product_reviews(p_product_id INTEGER)
RETURNS TABLE (
    id INTEGER,
    member_id INTEGER,
    member_username CHARACTER VARYING,
    product_id INTEGER,
    rating INTEGER,
    review_text TEXT,
    created_at TIMESTAMP,
    updated_at TIMESTAMP
)
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_product_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.product p WHERE p.id = p_product_id
    ) THEN
        RAISE EXCEPTION 'Product does not exist.' USING ERRCODE = 'P0001';
    END IF;

    RETURN QUERY
    SELECT r.id, r.member_id, m.username, r.product_id,
           r.rating, r.review_text, r.created_at, r.updated_at
      FROM public.review r
      JOIN public.member m ON m.id = r.member_id
     WHERE r.product_id = p_product_id
     ORDER BY r.created_at DESC, r.id DESC;
END;
$$;
