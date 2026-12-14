let summaryRows = [];
let activeRequest;

document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  const role = Number(localStorage.getItem("role"));

  if (!token || role !== 1) {
    window.location.href = "/auth/login";
    return;
  }

  document.getElementById("navUsername").textContent = localStorage.getItem("username") || "Admin";

  const today = new Date();
  const sixMonthsAgo = new Date(today);
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  document.getElementById("endDate").value = formatDate(today);
  document.getElementById("startDate").value = formatDate(sixMonthsAgo);

  loadSummary();
});

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

async function loadSummary() {
  const token = localStorage.getItem("token");
  const startDate = document.getElementById("startDate").value;
  const endDate = document.getElementById("endDate").value;

  if (startDate && endDate && startDate > endDate) {
    showMessage(document.getElementById("message"), "Start date must be on or before end date.", "error");
    return;
  }

  const params = new URLSearchParams();
  ["startDate", "endDate", "productCategory", "sortBy", "genderFilter", "statusFilter"]
    .forEach((id) => {
      const value = document.getElementById(id).value;
      if (value) params.set(id, value);
    });

  if (activeRequest) activeRequest.abort();
  const request = new AbortController();
  activeRequest = request;
  setLoading(true);
  hideMessage();

  try {
    const response = await fetch(`/api/admin/salesOrderSummary?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: request.signal,
    });
    const data = await response.json().catch(() => null);

    if (response.status === 401 || response.status === 403) {
      localStorage.clear();
      window.location.href = "/auth/login";
      return;
    }
    if (!response.ok || !data || !data.success) {
      throw new Error((data && data.message) || `Could not load the summary (HTTP ${response.status}).`);
    }

    summaryRows = Array.isArray(data.rows) ? data.rows : [];
    renderTable(summaryRows);
    updateStatCards(data.summary || {});
  } catch (error) {
    if (error.name === "AbortError") return;
    summaryRows = [];
    renderTable([]);
    updateStatCards({});
    showMessage(document.getElementById("message"), error.message || "Unable to load the sales summary.", "error");
  } finally {
    if (activeRequest === request) {
      setLoading(false);
      activeRequest = null;
    }
  }
}

function renderTable(rows) {
  const tbody = document.getElementById("summaryTableBody");
  const countEl = document.getElementById("resultCount");
  countEl.textContent = `${rows.length} record${rows.length === 1 ? "" : "s"}`;

  if (!rows.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="10" class="table-placeholder">
          <div class="placeholder-content">
            <div class="placeholder-icon">📊</div>
            <p>No sales data matches these filters.</p>
          </div>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = rows.map((row) => {
    const status = String(valueOf(row, "status") || "");
    const statusClass = ["COMPLETED", "PACKING", "CANCELLED"].includes(status.toUpperCase())
      ? `status-${status.toLowerCase()}`
      : "";
    const quantity = numberValue(valueOf(row, "quantity", "qty"));
    const unitPrice = numberValue(valueOf(row, "unitPrice", "unit_price"));
    const total = rowTotal(row);

    return `
      <tr>
        <td>${escapeHtml(valueOf(row, "orderId", "order_id"))}</td>
        <td>${escapeHtml(formatDateTime(valueOf(row, "orderDate", "order_datetime", "order_date")))}</td>
        <td>${escapeHtml(valueOf(row, "customerName", "customer_name", "username", "memberUsername"))}</td>
        <td>${escapeHtml(valueOf(row, "gender"))}</td>
        <td>${escapeHtml(valueOf(row, "productName", "product_name"))}</td>
        <td>${escapeHtml(valueOf(row, "productType", "product_type", "productCategory", "product_category"))}</td>
        <td>${escapeHtml(quantity)}</td>
        <td>${formatMoney(unitPrice)}</td>
        <td>${formatMoney(total)}</td>
        <td><span class="status-badge ${statusClass}">${escapeHtml(status)}</span></td>
      </tr>`;
  }).join("");
}

function updateStatCards(summary) {
  document.getElementById("statTotalOrders").textContent = String(numberValue(summary.totalOrders));
  document.getElementById("statTotalRevenue").textContent = formatMoney(summary.totalRevenue);
  document.getElementById("statTotalCustomers").textContent = String(numberValue(summary.totalCustomers));
  document.getElementById("statAvgOrder").textContent = formatMoney(summary.averageOrderValue);
}

function clearTable() {
  summaryRows = [];
  renderTable([]);
  updateStatCards({});
  document.getElementById("resultCount").textContent = "No data loaded";
}

function resetFilters() {
  const today = new Date();
  const sixMonthsAgo = new Date(today);
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

  document.getElementById("endDate").value = formatDate(today);
  document.getElementById("startDate").value = formatDate(sixMonthsAgo);
  document.getElementById("productCategory").value = "";
  document.getElementById("sortBy").value = "order_date";
  document.getElementById("genderFilter").value = "";
  document.getElementById("statusFilter").value = "";
  hideMessage();
  loadSummary();
}

function exportCSV() {
  if (!summaryRows.length) {
    showMessage(document.getElementById("message"), "There are no rows to export.", "error");
    return;
  }

  const headers = ["Order ID", "Order Date", "Customer Name", "Gender", "Product Name", "Category", "Qty", "Unit Price", "Total Amount", "Status"];
  const values = summaryRows.map((row) => [
    valueOf(row, "orderId", "order_id"),
    formatDateTime(valueOf(row, "orderDate", "order_datetime", "order_date")),
    valueOf(row, "customerName", "customer_name", "username", "memberUsername"),
    valueOf(row, "gender"),
    valueOf(row, "productName", "product_name"),
    valueOf(row, "productType", "product_type", "productCategory", "product_category"),
    numberValue(valueOf(row, "quantity", "qty")),
    numberValue(valueOf(row, "unitPrice", "unit_price")).toFixed(2),
    rowTotal(row).toFixed(2),
    valueOf(row, "status"),
  ]);
  const csv = [headers, ...values].map((line) => line.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `sales-order-summary-${formatDate(new Date())}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function valueOf(row, ...keys) {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null) return row[key];
  }
  return "";
}

function numberValue(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function rowTotal(row) {
  const total = valueOf(row, "totalAmount", "total_amount", "lineTotal", "line_total");
  return numberValue(total);
}

function formatMoney(value) {
  return new Intl.NumberFormat("en-SG", { style: "currency", currency: "SGD" }).format(numberValue(value));
}

function formatDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("en-SG");
}

function csvCell(value) {
  let text = String(value ?? "");
  if (/^[=+@\-\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

function setLoading(isLoading) {
  const button = document.querySelector(".btn-search");
  if (!button) return;
  button.disabled = isLoading;
  button.textContent = isLoading ? "Loading…" : "🔍 Search";
}

function showMessage(element, message, type) {
  element.textContent = message;
  element.className = `message ${type}`;
}

function hideMessage() {
  const element = document.getElementById("message");
  element.textContent = "";
  element.className = "message hidden";
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}
