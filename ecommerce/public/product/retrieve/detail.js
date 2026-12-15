let detailToken;
let detailMemberId;
let reviewsContainer;
const productId = window.location.pathname.split("/").filter(Boolean).slice(-1)[0];

document.addEventListener("DOMContentLoaded", () => {
  detailToken = localStorage.getItem("token");
  if (!detailToken) {
    window.location.href = "/auth/login";
    return;
  }
  detailMemberId = Number(localStorage.getItem("memberId"));
  document.getElementById("navUsername").textContent = localStorage.getItem("username") || "User";
  reviewsContainer = document.getElementById("reviewsList");
  reviewsContainer.addEventListener("click", handleReviewClick);
  reviewsContainer.addEventListener("submit", handleCommentSubmit);
  loadProduct();
});

async function loadProduct() {
  try {
    const response = await fetch(`/api/product/retrieve/${encodeURIComponent(productId)}`, {
      headers: { Authorization: `Bearer ${detailToken}` },
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || "Unable to load product.");
    renderProduct(data.product);
    renderReviews(data.reviews || []);
  } catch (error) {
    showMessage(error.message, "error");
    document.getElementById("productDetails").replaceChildren();
    reviewsContainer.replaceChildren();
  }
}

function renderProduct(product) {
  const imageMarkup = product.imageUrl
    ? `<img src="${escapeHtml(product.imageUrl)}" alt="${escapeHtml(product.name)}" onerror="this.parentElement.textContent='🍶'">`
    : "🍶";
  document.title = `${product.name} – HydroMax Shop`;
  document.getElementById("productDetails").innerHTML = `
    <div class="detail-image">${imageMarkup}</div>
    <div class="detail-product-info">
      <h1>${escapeHtml(product.name)}</h1>
      <span class="product-type-badge">${escapeHtml(product.productType || "Bottle")}</span>
      <p class="detail-description">${escapeHtml(product.description || "No description available.")}</p>
      <p class="detail-muted">Made in ${escapeHtml(product.country || "N/A")}</p>
      <p class="detail-price">S$${Number(product.unitPrice).toFixed(2)}</p>
      <div class="detail-actions">
        <a href="/review/create?productId=${encodeURIComponent(product.id)}">Write a Review</a>
        <a class="secondary" href="/review/retrieve/all">My Reviews</a>
      </div>
    </div>`;
}

function renderReviews(reviews) {
  document.getElementById("reviewCount").textContent = `${reviews.length} review${reviews.length === 1 ? "" : "s"}`;
  if (!reviews.length) {
    reviewsContainer.innerHTML = '<div class="detail-empty">No reviews yet. If you have purchased this product, write the first review.</div>';
    return;
  }

  reviewsContainer.innerHTML = reviews.map((review) => `
    <article class="detail-review-card">
      <div class="detail-review-heading">
        <h3>${escapeHtml(review.memberUsername)}</h3>
      </div>
      <p class="detail-review-fact"><strong>Rating:</strong> <span class="detail-rating" aria-label="${Number(review.rating)} out of 5 stars">${"★".repeat(Number(review.rating))}${"☆".repeat(5 - Number(review.rating))}</span></p>
      <p class="detail-review-text"><strong>Review Text:</strong> ${escapeHtml(review.reviewText)}</p>
      <p class="detail-review-meta"><strong>Last Updated:</strong> ${formatDate(review.updatedAt ?? review.updated_at ?? review.createdAt ?? review.created_at)}</p>
      ${Number(review.memberId) === detailMemberId ? `<div class="detail-review-actions"><a href="/review/update?reviewId=${Number(review.id)}">Update review</a><a href="/review/delete?reviewId=${Number(review.id)}">Delete review</a></div>` : ""}
      <div class="comment-list">${renderCommentTree(review.comments || [])}</div>
      <form class="comment-form" data-review-id="${Number(review.id)}">
        <label for="comment-${Number(review.id)}">Add a comment</label>
        <textarea id="comment-${Number(review.id)}" name="commentText" placeholder="Write a comment"></textarea>
        <button type="submit">Post Comment</button>
      </form>
    </article>`).join("");
}

function renderCommentTree(comments) {
  if (!comments.length) return '<p class="detail-review-meta">No comments yet.</p>';
  const byId = new Map(comments.map((comment) => [Number(comment.id), { ...comment, children: [] }]));
  const roots = [];
  byId.forEach((comment) => {
    const parent = byId.get(Number(comment.parentCommentId));
    if (parent && Number(parent.id) !== Number(comment.id)) parent.children.push(comment);
    else roots.push(comment);
  });

  const renderNode = (comment, depth) => `
    <div class="comment-thread" style="--depth:${Math.min(depth, 4)}">
      <div class="comment-head"><span class="comment-author">${escapeHtml(comment.memberUsername)}</span><span class="comment-meta">${formatDate(comment.createdAt)}</span></div>
      <p class="comment-text">${escapeHtml(comment.commentText)}</p>
      <div class="comment-actions">
        <button class="reply-button" type="button" data-comment-id="${Number(comment.id)}">Reply</button>
        ${Number(comment.memberId) === detailMemberId ? `<button class="delete-comment" type="button" data-comment-id="${Number(comment.id)}">Delete</button>` : ""}
      </div>
      <div class="reply-form-slot"></div>
      <div class="comment-children">${comment.children.map((child) => renderNode(child, depth + 1)).join("")}</div>
    </div>`;
  return roots.map((comment) => renderNode(comment, 0)).join("");
}

function handleReviewClick(event) {
  const replyButton = event.target.closest(".reply-button");
  if (replyButton) {
    const commentNode = replyButton.closest(".comment-thread");
    const slot = commentNode.querySelector(":scope > .reply-form-slot");
    if (slot.firstElementChild) {
      slot.replaceChildren();
      return;
    }
    const reviewId = replyButton.closest(".detail-review-card").querySelector(".comment-form").dataset.reviewId;
    const parentId = replyButton.dataset.commentId;
    slot.innerHTML = `<form class="comment-form reply-form" data-review-id="${reviewId}" data-parent-id="${parentId}"><label>Reply</label><textarea name="commentText" placeholder="Write a reply"></textarea><button type="submit">Post Reply</button></form>`;
    slot.querySelector("textarea").focus();
    return;
  }

  const deleteButton = event.target.closest(".delete-comment");
  if (deleteButton) deleteComment(deleteButton.dataset.commentId);
}

async function handleCommentSubmit(event) {
  if (!event.target.matches("form.comment-form")) return;
  event.preventDefault();
  const form = event.target;
  const button = form.querySelector("button[type='submit']");
  button.disabled = true;
  try {
    const response = await fetch("/api/comment/create", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${detailToken}` },
      body: JSON.stringify({
        reviewId: form.dataset.reviewId,
        parentCommentId: form.dataset.parentId || null,
        commentText: form.elements.commentText.value,
      }),
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || "Unable to post comment.");
    showMessage(data.message || "Comment posted.", "success");
    await loadProduct();
  } catch (error) {
    showMessage(error.message, "error");
  } finally {
    button.disabled = false;
  }
}

async function deleteComment(commentId) {
  if (!window.confirm("Delete this comment? Its replies will remain in the discussion.")) return;
  try {
    const response = await fetch(`/api/comment/delete/${encodeURIComponent(commentId)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${detailToken}` },
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || "Unable to delete comment.");
    showMessage(data.message || "Comment deleted.", "success");
    await loadProduct();
  } catch (error) {
    showMessage(error.message, "error");
  }
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("en-US", {
    month: "numeric", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true,
  });
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}
function showMessage(message, type) {
  const element = document.getElementById("message");
  element.textContent = message;
  element.className = `message ${type}`;
}
function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}
