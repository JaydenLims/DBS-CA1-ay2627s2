document.addEventListener("DOMContentLoaded", loadReviews);

async function loadReviews() {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }
  document.getElementById("navUsername").textContent = localStorage.getItem("username") || "User";
  try {
    const response = await fetch("/api/review/retrieve/all", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || "Unable to retrieve reviews.");
    renderReviews(data.reviews || []);
  } catch (error) {
    showMessage(error.message, "error");
    document.getElementById("reviewsList").replaceChildren();
  }
}

function renderReviews(reviews) {
  const list = document.getElementById("reviewsList");
  if (!reviews.length) {
    list.innerHTML = '<div class="review-empty">You have not written any reviews yet.</div>';
    return;
  }
  list.innerHTML = reviews.map((review) => `
    <article class="review-card">
      <div class="review-card-heading">
        <div>
          <h2>${escapeHtml(review.productName)}</h2>
        </div>
      </div>
      <p class="review-meta"><strong>Rating:</strong> <span class="review-rating" aria-label="${Number(review.rating)} out of 5 stars">${"★".repeat(Number(review.rating))}${"☆".repeat(5 - Number(review.rating))}</span></p>
      <p class="review-body"><strong>Review Text:</strong> ${escapeHtml(review.reviewText)}</p>
      <p class="review-meta"><strong>Last Updated:</strong> ${formatDate(review.updatedAt ?? review.updated_at ?? review.createdAt ?? review.created_at)}</p>
      <div class="review-actions">
        <a class="review-action-link" href="/review/update?reviewId=${encodeURIComponent(review.id)}">Update</a>
        <a class="review-action-link danger" href="/review/delete?reviewId=${encodeURIComponent(review.id)}">Delete</a>
        <a class="review-action-link secondary" href="/product/retrieve/${encodeURIComponent(review.productId)}">View product comments</a>
      </div>
    </article>`).join("");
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
