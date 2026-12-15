const { query } = require("../config/database");

// PostgreSQL returns the SQL functions' snake_case column names. Convert them
// at the model boundary so API responses match the frontend's camelCase fields.
const toApiRow = (row) => Object.fromEntries(
  Object.entries(row).map(([key, value]) => [
    key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase()),
    value,
  ])
);

const createReview = async (memberId, productId, rating, reviewText) => {
  const result = await query(
    "SELECT public.create_review($1::INTEGER, $2::INTEGER, $3::INTEGER, $4::TEXT) AS id",
    [memberId, productId, rating, reviewText]
  );
  return result.rows[0].id;
};

const getReviewsForMember = async (memberId) => {
  const result = await query("SELECT * FROM public.get_reviews($1::INTEGER)", [memberId]);
  return result.rows.map(toApiRow);
};

const updateReview = async (memberId, reviewId, rating, reviewText) => {
  const result = await query(
    "SELECT public.update_review($1::INTEGER, $2::INTEGER, $3::INTEGER, $4::TEXT) AS id",
    [memberId, reviewId, rating, reviewText]
  );
  return result.rows[0].id;
};

const deleteReview = async (memberId, reviewId) => {
  const result = await query(
    "SELECT public.delete_review($1::INTEGER, $2::INTEGER) AS deleted",
    [memberId, reviewId]
  );
  return result.rows[0].deleted;
};

const getProductReviews = async (productId) => {
  const result = await query("SELECT * FROM public.get_product_reviews($1::INTEGER)", [productId]);
  return result.rows.map(toApiRow);
};

const getComments = async (reviewId) => {
  const result = await query("SELECT * FROM public.get_comments($1::INTEGER)", [reviewId]);
  return result.rows.map(toApiRow);
};

const createComment = async (memberId, reviewId, parentCommentId, commentText) => {
  const result = await query(
    "SELECT public.create_comment($1::INTEGER, $2::INTEGER, $3::INTEGER, $4::TEXT) AS id",
    [memberId, reviewId, parentCommentId, commentText]
  );
  return result.rows[0].id;
};

const deleteComment = async (memberId, commentId) => {
  const result = await query(
    "SELECT public.delete_comment($1::INTEGER, $2::INTEGER) AS deleted",
    [memberId, commentId]
  );
  return result.rows[0].deleted;
};

module.exports = {
  createReview,
  getReviewsForMember,
  updateReview,
  deleteReview,
  getProductReviews,
  getComments,
  createComment,
  deleteComment,
};
