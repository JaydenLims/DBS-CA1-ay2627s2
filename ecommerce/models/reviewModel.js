const { query, transaction } = require("../config/database");

const createReview = async (memberId, productId, rating, reviewText) => {
  const result = await query(
    `SELECT create_review($1, $2, $3, $4) AS id`,
    [memberId, productId, rating, reviewText]
  );
  return result.rows[0].id;
};

const getReviewsByProduct = async (productId) => {
  const result = await query(
    `SELECT r.id, r.member_id, r.product_id, r.rating, r.review_text,
            r.created_at, r.updated_at, m.username AS member_username
     FROM public.review r
     JOIN public.member m ON m.id = r.member_id
     WHERE r.product_id = $1
     ORDER BY r.created_at DESC, r.id DESC`,
    [productId]
  );
  return result.rows;
};

const getReviewById = async (reviewId) => {
  const result = await query(
    `SELECT id, member_id, product_id, rating, review_text, created_at, updated_at
     FROM public.review WHERE id = $1`,
    [reviewId]
  );
  return result.rows[0];
};

const updateReview = async (reviewId, memberId, rating, reviewText) => {
  const result = await query(
    `UPDATE public.review
     SET rating = $3, review_text = $4, updated_at = CURRENT_TIMESTAMP
     WHERE id = $1 AND member_id = $2
     RETURNING id, member_id, product_id, rating, review_text, created_at, updated_at`,
    [reviewId, memberId, rating, reviewText]
  );
  return result.rows[0];
};

const deleteReview = async (reviewId, memberId) => transaction(async (client) => {
  const owned = await client.query(
    `SELECT id FROM public.review WHERE id = $1 AND member_id = $2 FOR UPDATE`,
    [reviewId, memberId]
  );
  if (!owned.rowCount) return false;

  // Delete leaf comments first because the table has a self-referencing
  // parent_comment_id foreign key without ON DELETE CASCADE.
  const commentResult = await client.query(
    `SELECT id, parent_comment_id FROM public.comment WHERE review_id = $1 FOR UPDATE`,
    [reviewId]
  );
  const remaining = new Map(commentResult.rows.map((comment) => [comment.id, comment.parent_comment_id]));
  while (remaining.size) {
    const parents = new Set([...remaining.values()].filter((parentId) => parentId !== null));
    const leaves = [...remaining.keys()].filter((id) => !parents.has(id));
    if (!leaves.length) throw new Error("Comment thread contains a cycle.");
    await client.query(`DELETE FROM public.comment WHERE id = ANY($1::int[])`, [leaves]);
    leaves.forEach((id) => remaining.delete(id));
  }
  await client.query(`DELETE FROM public.review WHERE id = $1`, [reviewId]);
  return true;
});

const getCommentsByReviewIds = async (reviewIds) => {
  if (!reviewIds.length) return [];
  const result = await query(
    `SELECT c.id, c.review_id, c.member_id, c.parent_comment_id,
            c.comment_text, c.created_at, c.updated_at,
            m.username AS member_username
     FROM public.comment c
     JOIN public.member m ON m.id = c.member_id
     WHERE c.review_id = ANY($1::int[])
     ORDER BY c.created_at ASC, c.id ASC`,
    [reviewIds]
  );
  return result.rows;
};

const createComment = async (reviewId, memberId, parentCommentId, commentText) => {
  if (parentCommentId !== null) {
    const parent = await query(
      `SELECT id FROM public.comment WHERE id = $1 AND review_id = $2`,
      [parentCommentId, reviewId]
    );
    if (!parent.rowCount) {
      const err = new Error("Parent comment does not belong to this review.");
      err.code = "P0001";
      throw err;
    }
  }
  const result = await query(
    `INSERT INTO public.comment (review_id, member_id, parent_comment_id, comment_text)
     VALUES ($1, $2, $3, $4)
     RETURNING id, review_id, member_id, parent_comment_id, comment_text, created_at, updated_at`,
    [reviewId, memberId, parentCommentId, commentText]
  );
  return result.rows[0];
};

const deleteComment = async (commentId, memberId) => {
  const result = await query(
    `DELETE FROM public.comment WHERE id = $1 AND member_id = $2 RETURNING id`,
    [commentId, memberId]
  );
  return Boolean(result.rowCount);
};

module.exports = {
  createReview,
  getReviewsByProduct,
  getReviewById,
  updateReview,
  deleteReview,
  getCommentsByReviewIds,
  createComment,
  deleteComment,
};
