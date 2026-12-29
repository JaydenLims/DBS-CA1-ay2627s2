BEGIN;

DO $$
DECLARE
    v_review_id INTEGER;
    v_error_message TEXT;
BEGIN
    -- Test create_review
    v_review_id := public.create_review(
        2,
        1,
        5,
        'Temporary review function test'
    );

    IF v_review_id IS NULL THEN
        RAISE EXCEPTION 'create_review test failed.';
    END IF;

    -- Test update_review
    PERFORM public.update_review(
        2,
        v_review_id,
        4,
        'Updated temporary review test'
    );

    -- Test get_reviews
    IF NOT EXISTS (
        SELECT 1
        FROM public.get_reviews(2)
        WHERE id = v_review_id
          AND rating = 4
          AND review_text = 'Updated temporary review test'
          AND updated_at IS NOT NULL
    ) THEN
        RAISE EXCEPTION 'get_reviews test failed.';
    END IF;

    -- Test get_product_reviews
    IF NOT EXISTS (
        SELECT 1
        FROM public.get_product_reviews(1)
        WHERE id = v_review_id
          AND rating = 4
    ) THEN
        RAISE EXCEPTION 'get_product_reviews test failed.';
    END IF;

    -- Test that an invalid rating is rejected
    v_error_message := NULL;

    BEGIN
        PERFORM public.create_review(2, 1, 0, 'Invalid rating test');
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_error_message = MESSAGE_TEXT;
    END;

    IF v_error_message IS DISTINCT FROM 'Rating must be between 1 and 5.' THEN
        RAISE EXCEPTION 'Invalid rating test failed. Received: %',
            COALESCE(v_error_message, 'no error');
    END IF;

    -- Test that blank review text is rejected by update_review
    v_error_message := NULL;

    BEGIN
        PERFORM public.update_review(2, v_review_id, 4, '   ');
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_error_message = MESSAGE_TEXT;
    END;

    IF v_error_message IS DISTINCT FROM 'Review text cannot be empty.' THEN
        RAISE EXCEPTION 'Blank review text test failed. Received: %',
            COALESCE(v_error_message, 'no error');
    END IF;

    -- Test delete_review
    PERFORM public.delete_review(2, v_review_id);

    IF EXISTS (
        SELECT 1
        FROM public.get_reviews(2)
        WHERE id = v_review_id
    ) THEN
        RAISE EXCEPTION 'delete_review test failed.';
    END IF;

    RAISE NOTICE 'All review function tests passed.';
END;
$$;

ROLLBACK;