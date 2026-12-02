const reviewModel = require("../models/reviewModel");

const positiveId = (value) => Number.isInteger(Number(value)) && Number(value) > 0;
const validReview = (rating, reviewText) =>
  Number.isInteger(Number(rating)) && Number(rating) >= 1 && Number(rating) <= 5 &&
  typeof reviewText === "string" && reviewText.trim().length > 0;

const handleError = (res, err) => {
  console.error(err);
  if (["23503", "23514", "22P02"].includes(err.code) || err.code === "P0001") {
    return res.status(400).json({ success: false, message: err.message });
  }
  return res.status(500).json({ success: false, message: "Server error." });
};

const create = async (req, res) => {
  const { productId, rating, reviewText } = req.body;
  if (!positiveId(productId)) {
    return res.status(400).json({ success: false, message: "A valid product ID is required." });
  }
  if (!validReview(rating, reviewText)) {
    return res.status(400).json({ success: false, message: "Rating must be 1–5 and review text cannot be empty." });
  }
  try {
    const id = await reviewModel.createReview(req.user.id, Number(productId), Number(rating), reviewText.trim());
    return res.status(201).json({ success: true, message: "Review created.", reviewId: id });
  } catch (err) {
    return handleError(res, err);
  }
};

const retrieveAll = async (req, res) => {
  const { productId } = req.query;
  if (!positiveId(productId)) {
    return res.status(400).json({ success: false, message: "A valid productId query parameter is required." });
  }
  try {
    const reviews = await reviewModel.getReviewsByProduct(Number(productId));
    const comments = await reviewModel.getCommentsByReviewIds(reviews.map((review) => review.id));
    const commentsByReview = comments.reduce((grouped, comment) => {
      (grouped[comment.reviewId] ||= []).push(comment);
      return grouped;
    }, {});
    return res.json({
      success: true,
      reviews: reviews.map((review) => ({ ...review, comments: commentsByReview[review.id] || [] })),
    });
  } catch (err) {
    return handleError(res, err);
  }
};

const update = async (req, res) => {
  const id = req.params.id || req.body.reviewId;
  const { rating, reviewText } = req.body;
  if (!positiveId(id)) {
    return res.status(400).json({ success: false, message: "A valid review ID is required." });
  }
  if (!validReview(rating, reviewText)) {
    return res.status(400).json({ success: false, message: "Rating must be 1–5 and review text cannot be empty." });
  }
  try {
    const review = await reviewModel.updateReview(Number(id), req.user.id, Number(rating), reviewText.trim());
    if (!review) return res.status(404).json({ success: false, message: "Review not found or not owned by you." });
    return res.json({ success: true, message: "Review updated.", review });
  } catch (err) {
    return handleError(res, err);
  }
};

const remove = async (req, res) => {
  const id = req.params.id || req.body.reviewId;
  if (!positiveId(id)) {
    return res.status(400).json({ success: false, message: "A valid review ID is required." });
  }
  try {
    const deleted = await reviewModel.deleteReview(Number(id), req.user.id);
    if (!deleted) return res.status(404).json({ success: false, message: "Review not found or not owned by you." });
    return res.json({ success: true, message: "Review and its comments deleted." });
  } catch (err) {
    return handleError(res, err);
  }
};

const createComment = async (req, res) => {
  const { reviewId, parentCommentId = null, commentText } = req.body;
  if (!positiveId(reviewId) || (parentCommentId !== null && !positiveId(parentCommentId))) {
    return res.status(400).json({ success: false, message: "Valid review and parent comment IDs are required." });
  }
  if (typeof commentText !== "string" || !commentText.trim()) {
    return res.status(400).json({ success: false, message: "Comment text cannot be empty." });
  }
  try {
    const comment = await reviewModel.createComment(
      Number(reviewId), req.user.id, parentCommentId === null ? null : Number(parentCommentId), commentText.trim()
    );
    return res.status(201).json({ success: true, message: "Comment created.", comment });
  } catch (err) {
    return handleError(res, err);
  }
};

const removeComment = async (req, res) => {
  const id = req.params.id || req.body.commentId;
  if (!positiveId(id)) {
    return res.status(400).json({ success: false, message: "A valid comment ID is required." });
  }
  try {
    const deleted = await reviewModel.deleteComment(Number(id), req.user.id);
    if (!deleted) return res.status(404).json({ success: false, message: "Comment not found or not owned by you." });
    return res.json({ success: true, message: "Comment deleted." });
  } catch (err) {
    return handleError(res, err);
  }
};

module.exports = { create, retrieveAll, update, remove, createComment, removeComment };
