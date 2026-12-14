const reviewModel = require("../models/reviewModel");
const blankToNull = (value) => value === "" || value === undefined ? null : value;

const handleError = (res, err) => {
  console.error(err);
  // These messages originate in the SQL functions, which own feature validation.
  if (["P0001", "22P02", "22003", "23503", "23514"].includes(err.code)) {
    return res.status(400).json({ success: false, message: err.message });
  }
  return res.status(500).json({ success: false, message: "Server error." });
};

const create = async (req, res) => {
  const body = req.body || {};
  try {
    const id = await reviewModel.createReview(
      req.user.id,
      blankToNull(body.productId),
      blankToNull(body.rating),
      body.reviewText
    );
    return res.status(201).json({ success: true, message: "Review created.", reviewId: id });
  } catch (err) {
    return handleError(res, err);
  }
};

const retrieveAll = async (req, res) => {
  try {
    const reviews = await reviewModel.getReviewsForMember(req.user.id);
    return res.json({ success: true, reviews });
  } catch (err) {
    return handleError(res, err);
  }
};

const update = async (req, res) => {
  const body = req.body || {};
  try {
    const reviewId = await reviewModel.updateReview(
      req.user.id,
      blankToNull(req.params.id || body.reviewId),
      blankToNull(body.rating),
      body.reviewText
    );
    return res.json({ success: true, message: "Review updated.", reviewId });
  } catch (err) {
    return handleError(res, err);
  }
};

const remove = async (req, res) => {
  const body = req.body || {};
  try {
    await reviewModel.deleteReview(req.user.id, blankToNull(req.params.id || body.reviewId));
    return res.json({ success: true, message: "Review and its comments deleted." });
  } catch (err) {
    return handleError(res, err);
  }
};

const createComment = async (req, res) => {
  const body = req.body || {};
  try {
    const commentId = await reviewModel.createComment(
      req.user.id,
      blankToNull(body.reviewId),
      blankToNull(body.parentCommentId),
      body.commentText
    );
    return res.status(201).json({ success: true, message: "Comment created.", commentId });
  } catch (err) {
    return handleError(res, err);
  }
};

const removeComment = async (req, res) => {
  const body = req.body || {};
  try {
    await reviewModel.deleteComment(req.user.id, blankToNull(req.params.id || body.commentId));
    return res.json({ success: true, message: "Comment deleted." });
  } catch (err) {
    return handleError(res, err);
  }
};

module.exports = { create, retrieveAll, update, remove, createComment, removeComment };
