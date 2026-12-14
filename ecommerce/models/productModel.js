const { query } = require("../config/database");
const reviewModel = require("./reviewModel");

const getAllProducts = async () => {
  const result = await query("SELECT * FROM public.product ORDER BY id");
  return result.rows;
};

const getProductById = async (id) => {
  const result = await query("SELECT * FROM public.product WHERE id = $1", [id]);
  return result.rows[0];
};

const getProductWithReviews = async (id) => {
  const product = await query("SELECT * FROM public.product WHERE id = $1", [id]);
  if (!product.rows[0]) return { product: undefined, reviews: [] };

  const reviews = await reviewModel.getProductReviews(id);
  const reviewsWithComments = await Promise.all(reviews.map(async (review) => {
    const comments = await reviewModel.getComments(review.id);
    return { ...review, comments };
  }));
  return { product: product.rows[0], reviews: reviewsWithComments };
};

module.exports = { getAllProducts, getProductById, getProductWithReviews };
