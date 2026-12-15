-- =====================================
-- DBS CA1: Database Tables
-- =====================================

-- Review Table
CREATE TABLE IF NOT EXISTS public.review (
    id SERIAL PRIMARY KEY,

    member_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,

    rating INTEGER NOT NULL
        CHECK (rating BETWEEN 1 AND 5),

    review_text TEXT NOT NULL
        CHECK (LENGTH(TRIM(review_text)) > 0),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (member_id) REFERENCES public.member(id),
    FOREIGN KEY (product_id) REFERENCES public.product(id)
);

-- Add timestamp columns to databases created before the review feature was updated.
ALTER TABLE public.review
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
UPDATE public.review
   SET created_at = COALESCE(created_at, CURRENT_TIMESTAMP),
       updated_at = COALESCE(updated_at, created_at, CURRENT_TIMESTAMP)
 WHERE created_at IS NULL OR updated_at IS NULL;


-- Comment Table
CREATE TABLE IF NOT EXISTS public.comment (
    id SERIAL PRIMARY KEY,

    review_id INTEGER NOT NULL,
    member_id INTEGER NOT NULL,

    parent_comment_id INTEGER,

    comment_text TEXT NOT NULL
        CHECK (LENGTH(TRIM(comment_text)) > 0),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (review_id) REFERENCES public.review(id),
    FOREIGN KEY (member_id) REFERENCES public.member(id),
    FOREIGN KEY (parent_comment_id) REFERENCES public.comment(id)
);

ALTER TABLE public.comment
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
UPDATE public.comment
   SET created_at = COALESCE(created_at, CURRENT_TIMESTAMP),
       updated_at = COALESCE(updated_at, created_at, CURRENT_TIMESTAMP)
 WHERE created_at IS NULL OR updated_at IS NULL;

-- Reviews remove all their comments. Removing a parent comment preserves its
-- replies and promotes them to top-level comments.
ALTER TABLE public.comment
    DROP CONSTRAINT IF EXISTS comment_review_id_fkey;
ALTER TABLE public.comment
    DROP CONSTRAINT IF EXISTS comment_parent_comment_id_fkey;
ALTER TABLE public.comment
    ADD CONSTRAINT comment_review_id_fkey
        FOREIGN KEY (review_id) REFERENCES public.review(id) ON DELETE CASCADE;
ALTER TABLE public.comment
    ADD CONSTRAINT comment_parent_comment_id_fkey
        FOREIGN KEY (parent_comment_id) REFERENCES public.comment(id) ON DELETE SET NULL;
