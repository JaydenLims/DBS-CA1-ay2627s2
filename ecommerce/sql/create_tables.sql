-- =====================================
-- DBS CA1: Database Tables
-- =====================================

-- Review Table
CREATE TABLE IF NOT EXISTS review (
    id SERIAL PRIMARY KEY,

    member_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,

    rating INTEGER NOT NULL
        CHECK (rating BETWEEN 1 AND 5),

    review_text TEXT NOT NULL
        CHECK (LENGTH(TRIM(review_text)) > 0),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (member_id) REFERENCES member(id),
    FOREIGN KEY (product_id) REFERENCES product(id)
);


-- Comment Table
CREATE TABLE IF NOT EXISTS comment (
    id SERIAL PRIMARY KEY,

    review_id INTEGER NOT NULL,
    member_id INTEGER NOT NULL,

    parent_comment_id INTEGER,

    comment_text TEXT NOT NULL
        CHECK (LENGTH(TRIM(comment_text)) > 0),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (review_id) REFERENCES review(id),
    FOREIGN KEY (member_id) REFERENCES member(id),
    FOREIGN KEY (parent_comment_id) REFERENCES comment(id)
);