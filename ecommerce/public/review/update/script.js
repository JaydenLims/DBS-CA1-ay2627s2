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
      document.getElementById("reviewForm").hidden = true;
      return;
    }
    document.getElementById("productName").textContent = `Review for ${review.productName}`;
    document.getElementById("rating").value = String(review.rating);
    document.getElementById("reviewText").value = review.reviewText || "";
  } catch (error) {
    showMessage(error.message, "error");
    document.getElementById("reviewForm").hidden = true;
  }
}

document.getElementById("reviewForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = document.getElementById("saveButton");
  button.disabled = true;
  try {
    const response = await fetch(`/api/review/update/${encodeURIComponent(selectedReviewId)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${reviewToken}` },
      body: JSON.stringify({
        rating: document.getElementById("rating").value,
        reviewText: document.getElementById("reviewText").value,
      }),
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || "Unable to update review.");
    showMessage(data.message || "Review updated.", "success");
    setTimeout(() => { window.location.href = "/review/retrieve/all"; }, 700);
  } catch (error) {
    showMessage(error.message, "error");
  } finally {
    button.disabled = false;
  }
});

function showMessage(message, type) {
  const element = document.getElementById("message");
  element.textContent = message;
  element.className = `message ${type}`;
}
function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}
