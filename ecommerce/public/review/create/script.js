let reviewToken;
let selectedProductId;

document.addEventListener("DOMContentLoaded", async () => {
  reviewToken = localStorage.getItem("token");
  if (!reviewToken) {
    window.location.href = "/auth/login";
    return;
  }

  document.getElementById("navUsername").textContent = localStorage.getItem("username") || "User";
  const params = new URLSearchParams(window.location.search);
  selectedProductId = params.get("productId") || localStorage.getItem("selectedProductId") || "";
  const savedProductName = localStorage.getItem("selectedProductName");
  if (savedProductName) document.getElementById("productName").textContent = savedProductName;
  if (selectedProductId) {
    document.getElementById("cancelLink").href = `/product/retrieve/${encodeURIComponent(selectedProductId)}`;
    await loadProductName(selectedProductId);
  }
});

async function loadProductName(productId) {
  try {
    const response = await fetch(`/api/product/retrieve/${encodeURIComponent(productId)}`, {
      headers: { Authorization: `Bearer ${reviewToken}` },
    });
    const data = await response.json();
    if (response.ok && data.success && data.product) {
      document.getElementById("productName").textContent = data.product.name;
      localStorage.setItem("selectedProductName", data.product.name);
    }
  } catch (error) {
    // The create_review database function reports validation errors on submit.
  }
}

document.getElementById("reviewForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.currentTarget.querySelector("button[type='submit']");
  button.disabled = true;
  try {
    const response = await fetch("/api/review/create", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${reviewToken}` },
      body: JSON.stringify({
        productId: selectedProductId,
        rating: document.getElementById("rating").value,
        reviewText: document.getElementById("reviewText").value,
      }),
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || "Unable to create review.");
    showMessage(data.message || "Review created.", "success");
    const destination = selectedProductId
      ? `/product/retrieve/${encodeURIComponent(selectedProductId)}`
      : "/review/retrieve/all";
    setTimeout(() => { window.location.href = destination; }, 700);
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
