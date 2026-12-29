-- Tests create_comment, get_comments, and delete_comment.
-- Run the whole file in pgAdmin. The final ROLLBACK removes test comments.

BEGIN;

DO $$
DECLARE
    v_review_id INTEGER;
    v_member_id INTEGER;
    v_product_id INTEGER;
    v_other_member_id INTEGER;
    v_parent_comment_id INTEGER;
    v_reply_comment_id INTEGER;
    v_deleted BOOLEAN;
    v_error_message TEXT;
    v_expected_delete_error TEXT;
BEGIN
    -- Use existing member/product rows to make a temporary review fixture.
    SELECT m.id
      INTO v_member_id
      FROM public.member m
     ORDER BY m.id
     LIMIT 1;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Comment tests need at least one member in the database.';
    END IF;

    SELECT p.id
      INTO v_product_id
      FROM public.product p
     ORDER BY p.id
     LIMIT 1;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Comment tests need at least one product in the database.';
    END IF;

    INSERT INTO public.review (member_id, product_id, rating, review_text)
    VALUES (v_member_id, v_product_id, 5, 'Temporary review for comment tests')
    RETURNING id INTO v_review_id;

    -- Test create_comment for a top-level comment and a reply.
    v_parent_comment_id := public.create_comment(
        v_member_id, v_review_id, NULL, 'Temporary parent comment test'
    );
    v_reply_comment_id := public.create_comment(
        v_member_id, v_review_id, v_parent_comment_id, 'Temporary reply test'
    );

    IF v_parent_comment_id IS NULL OR v_reply_comment_id IS NULL THEN
        RAISE EXCEPTION 'create_comment test failed.';
    END IF;

    -- Test get_comments returns both comments with the right parent link.
    IF NOT EXISTS (
        SELECT 1
          FROM public.get_comments(v_review_id)
         WHERE id = v_parent_comment_id
           AND comment_text = 'Temporary parent comment test'
           AND parent_comment_id IS NULL
    ) OR NOT EXISTS (
        SELECT 1
          FROM public.get_comments(v_review_id)
         WHERE id = v_reply_comment_id
           AND comment_text = 'Temporary reply test'
           AND parent_comment_id = v_parent_comment_id
    ) THEN
        RAISE EXCEPTION 'get_comments test failed.';
    END IF;

    -- Test that blank comment text is rejected.
    v_error_message := NULL;
    BEGIN
        PERFORM public.create_comment(v_member_id, v_review_id, NULL, '   ');
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_error_message = MESSAGE_TEXT;
    END;

    IF v_error_message IS DISTINCT FROM 'Comment text cannot be empty.' THEN
        RAISE EXCEPTION 'Blank comment test failed. Received: %',
            COALESCE(v_error_message, 'no error');
    END IF;

    -- Test that a parent comment from another/nonexistent ID is rejected.
    v_error_message := NULL;
    BEGIN
        PERFORM public.create_comment(
            v_member_id, v_review_id, 2147483647, 'Invalid parent test'
        );
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_error_message = MESSAGE_TEXT;
    END;

    IF v_error_message IS DISTINCT FROM 'Parent comment does not belong to this review.' THEN
        RAISE EXCEPTION 'Invalid parent test failed. Received: %',
            COALESCE(v_error_message, 'no error');
    END IF;

    -- Test delete_comment rejects a member who does not own the comment.
    SELECT m.id
      INTO v_other_member_id
      FROM public.member m
     WHERE m.id <> v_member_id
     ORDER BY m.id
     LIMIT 1;

    v_error_message := NULL;
    IF FOUND THEN
        v_expected_delete_error := 'Comment was not found or does not belong to this member.';
        BEGIN
            PERFORM public.delete_comment(v_other_member_id, v_parent_comment_id);
        EXCEPTION WHEN OTHERS THEN
            GET STACKED DIAGNOSTICS v_error_message = MESSAGE_TEXT;
        END;
    ELSE
        v_expected_delete_error := 'Member does not exist.';
        BEGIN
            PERFORM public.delete_comment(2147483647, v_parent_comment_id);
        EXCEPTION WHEN OTHERS THEN
            GET STACKED DIAGNOSTICS v_error_message = MESSAGE_TEXT;
        END;
    END IF;

    IF v_error_message IS DISTINCT FROM v_expected_delete_error THEN
        RAISE EXCEPTION 'delete_comment error test failed. Received: %',
            COALESCE(v_error_message, 'no error');
    END IF;

    -- Test deleting the parent preserves the reply and makes it top-level.
    v_deleted := public.delete_comment(v_member_id, v_parent_comment_id);
    IF NOT v_deleted THEN
        RAISE EXCEPTION 'delete_comment parent test failed.';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.get_comments(v_review_id)
         WHERE id = v_parent_comment_id
    ) OR NOT EXISTS (
        SELECT 1 FROM public.get_comments(v_review_id)
         WHERE id = v_reply_comment_id
           AND parent_comment_id IS NULL
    ) THEN
        RAISE EXCEPTION 'Deleting a parent comment did not preserve its reply correctly.';
    END IF;

    -- Test deleting the remaining reply.
    v_deleted := public.delete_comment(v_member_id, v_reply_comment_id);
    IF NOT v_deleted OR EXISTS (
        SELECT 1 FROM public.get_comments(v_review_id)
         WHERE id = v_reply_comment_id
    ) THEN
        RAISE EXCEPTION 'delete_comment reply test failed.';
    END IF;

    RAISE NOTICE 'All comment function tests passed.';
END;
$$;

ROLLBACK;
