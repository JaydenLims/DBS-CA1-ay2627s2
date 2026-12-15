let reviewToken;
let selectedReviewId;

document.addEventListener("DOMContentLoaded", loadReview);

async function loadReview() {
  reviewToken = localStorage.getItem("token");
  if (!reviewToken) {
    window.location.href = "/auth/login";
    return;
  }
  document.getElementById("navUsername").textContent = localStorage.getItem("username") || "User";
  selectedReviewId = new URLSearchParams(window.location.search).get("reviewId") || "";

  try {
    const response = await fetch("/api/review/retrieve/all", {
      headers: { Authorization: `Bearer ${reviewToken}` },
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || "Unable to load your reviews.");
    const review = (data.reviews || []).find((item) => String(item.id) === String(selectedReviewId));
    if (!review) {
      showMessage("This review was not found in your account.", "error");
      document.getElementById("reviewPreview").replaceChildren();
      return;
    }
    document.getElementById("reviewPreview").innerHTML = `
      <h2>${escapeHtml(review.productName)}</h2>
      <p class="review-meta"><strong>Rating:</strong> <span class="review-rating">${"★".repeat(Number(review.rating))}${"☆".repeat(5 - Number(review.rating))}</span></p>
      <p class="review-body"><strong>Review Text:</strong> ${escapeHtml(review.reviewText)}</p>
      <p class="review-meta"><strong>Last Updated:</strong> ${formatDate(review.updatedAt ?? review.updated_at ?? review.createdAt ?? review.created_at)}</p>`;
    document.getElementById("deleteButton").disabled = false;
  } catch (error) {
    showMessage(error.message, "error");
  }
}

document.getElementById("deleteButton").addEventListener("click", async () => {
  if (!window.confirm("Delete this review and all its comments?")) return;
  const button = document.getElementById("deleteButton");
  button.disabled = true;
  try {
    const response = await fetch(`/api/review/delete/${encodeURIComponent(selectedReviewId)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${reviewToken}` },
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || "Unable to delete review.");
    showMessage(data.message || "Review deleted.", "success");
    setTimeout(() => { window.location.href = "/review/retrieve/all"; }, 700);
  } catch (error) {
    showMessage(error.message, "error");
    button.disabled = false;
  }
});

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}
function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("en-US", {
    month: "numeric", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true,
  });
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
