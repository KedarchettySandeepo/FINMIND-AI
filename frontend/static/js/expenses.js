
document.addEventListener("DOMContentLoaded", () => {

    const API_URL = "/api/receipts";

    const receiptCount = document.getElementById("receiptCount");
    const resultCount = document.getElementById("resultCount");
    const searchInput = document.getElementById("searchInput");
    const categoryFilter = document.getElementById("categoryFilter");
    const startDate = document.getElementById("startDate");
    const endDate = document.getElementById("endDate");
    const filterBtn = document.getElementById("filterBtn");
    const resetBtn = document.getElementById("resetBtn");
    const tableBody = document.getElementById("expensesTableBody");
    const tableStatus = document.getElementById("tableStatus");

    let allReceipts = [];

    // --------------------------------------------------
    // HTML SECURITY
    // --------------------------------------------------

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    // --------------------------------------------------
    // DATE HANDLING
    // Prevent timezone-related date shifts
    // --------------------------------------------------

    function getDateKey(value) {
        if (!value) return "";

        const text = String(value).trim();

        // ISO / MySQL date: YYYY-MM-DD
        const isoMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})/);

        if (isoMatch) {
            return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
        }

        // Python / Flask date:
        // Sun, 13 Dec 2026 00:00:00 GMT
        const match = text.match(
            /^[A-Za-z]{3},?\s+(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})/
        );

        if (match) {
            const months = {
                Jan: "01", Feb: "02", Mar: "03",
                Apr: "04", May: "05", Jun: "06",
                Jul: "07", Aug: "08", Sep: "09",
                Oct: "10", Nov: "11", Dec: "12"
            };

            const month = months[match[2]];

            if (!month) return "";

            return `${match[3]}-${month}-${match[1].padStart(2, "0")}`;
        }

        return "";
    }

    function formatDate(value) {
        const dateKey = getDateKey(value);

        if (!dateKey) return "N/A";

        const [year, month, day] = dateKey.split("-");

        const date = new Date(
            Number(year),
            Number(month) - 1,
            Number(day)
        );

        return date.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }

    // --------------------------------------------------
    // CURRENCY FORMATTING
    // --------------------------------------------------

    function formatMoney(amount, currency = "INR") {
        const value = Number(amount);

        if (!Number.isFinite(value)) return "N/A";

        try {
            return new Intl.NumberFormat("en-IN", {
                style: "currency",
                currency: currency,
                maximumFractionDigits: 2
            }).format(value);

        } catch {
            return `${currency} ${value.toFixed(2)}`;
        }
    }

    // --------------------------------------------------
    // TABLE MESSAGES
    // --------------------------------------------------

    function showMessage(message) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    ${escapeHTML(message)}
                </td>
            </tr>
        `;
    }

    // --------------------------------------------------
    // LOAD RECEIPTS
    // --------------------------------------------------

    async function loadExpenses() {
        tableStatus.textContent = "Loading expenses...";
        showMessage("Loading expenses...");

        try {
            const response = await fetch(API_URL);

            if (!response.ok) {
                throw new Error(`Server returned ${response.status}`);
            }

            const data = await response.json();

            if (!data.success) {
                throw new Error(
                    data.error || "Unable to load receipts"
                );
            }

            allReceipts = Array.isArray(data.receipts)
                ? data.receipts
                : [];

            receiptCount.textContent = allReceipts.length;

            applyFilters();

        } catch (error) {
            console.error("Expenses loading error:", error);

            tableStatus.textContent = "Failed to load";
            receiptCount.textContent = "0";
            resultCount.textContent = "0";

            showMessage(
                "Unable to load expenses. Please refresh the page."
            );
        }
    }

    // --------------------------------------------------
    // SEARCH AND FILTERS
    // --------------------------------------------------

    function applyFilters() {
        const search = searchInput.value.trim().toLowerCase();
        const category = categoryFilter.value;
        const start = startDate.value;
        const end = endDate.value;

        const filtered = allReceipts.filter(receipt => {

            const merchant = String(
                receipt.merchant_name || ""
            ).toLowerCase();

            const matchesSearch = merchant.includes(search);

            const matchesCategory =
                !category || receipt.category === category;

            const date = getDateKey(receipt.transaction_date);

            const matchesStart =
                !start || (date && date >= start);

            const matchesEnd =
                !end || (date && date <= end);

            return (
                matchesSearch &&
                matchesCategory &&
                matchesStart &&
                matchesEnd
            );
        });

        resultCount.textContent = filtered.length;

        tableStatus.textContent =
            `${filtered.length} transactions`;

        renderExpenses(filtered);
    }

    // --------------------------------------------------
    // RENDER EXPENSE TABLE
    // --------------------------------------------------

    function renderExpenses(receipts) {

        if (!receipts.length) {
            showMessage(
                "No expenses found. Try changing your filters."
            );
            return;
        }

        tableBody.innerHTML = receipts.map(receipt => {

            const receiptId = String(
                receipt.receipt_id || ""
            );

            const imageUrl = receiptId
                ? `/receipt-images/${encodeURIComponent(receiptId)}`
                : "";

            const viewButton = imageUrl
                ? `
                    <a
                        href="${escapeHTML(imageUrl)}"
                        class="action-button view-button"
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="View receipt">
                        View Receipt
                    </a>
                `
                : `
                    <span class="missing-receipt">
                        Image unavailable
                    </span>
                `;

            // Original currency
            const currency = receipt.currency || null;

            const originalAmount = currency
                ? formatMoney(receipt.total_amount, currency)
                : "Unknown currency";

            // INR conversion
            const hasConversion =
                receipt.total_amount_inr !== null &&
                receipt.total_amount_inr !== undefined &&
                receipt.total_amount_inr !== "";

            const isINR = currency === "INR";

            const convertedAmount = hasConversion
                ? formatMoney(receipt.total_amount_inr, "INR")
                : (!currency
                    ? "Currency unknown"
                    : "Conversion pending");

            const conversionStatus = hasConversion
                ? "Converted to INR"
                : "Needs attention";

            const conversionColor = hasConversion
                ? "#34d399"
                : "#fbbf24";

            return `
                <tr>

                    <td>
                        <strong>
                            ${escapeHTML(
                                receipt.merchant_name || "Unknown Merchant"
                            )}
                        </strong>
                    </td>

                    <td>
                        ${escapeHTML(
                            formatDate(receipt.transaction_date)
                        )}
                    </td>

                    <td>
                        <span class="category-badge">
                            ${escapeHTML(receipt.category || "Other")}
                        </span>
                    </td>

                    <td>
                        ${escapeHTML(
                            receipt.payment_method || "N/A"
                        )}
                    </td>

                    <td>
                        <strong>
                            ${escapeHTML(originalAmount)}
                        </strong>

                        <br>

                        <small style="color:#a78bfa">
                            ${escapeHTML(
                                isINR && hasConversion
                                    ? "Base currency"
                                    : convertedAmount
                            )}
                        </small>

                        <br>

                        <small style="color:${conversionColor}">
                            ${escapeHTML(conversionStatus)}
                        </small>
                    </td>

                    <td class="action-cell">

                        ${viewButton}

                        <button
                            class="action-button delete-button"
                            data-action="delete"
                            data-id="${escapeHTML(receiptId)}"
                            type="button">
                            Delete
                        </button>

                    </td>

                </tr>
            `;

        }).join("");
    }

    // --------------------------------------------------
    // FILTER EVENT LISTENERS
    // --------------------------------------------------

    filterBtn.addEventListener("click", applyFilters);

    searchInput.addEventListener("input", applyFilters);

    categoryFilter.addEventListener(
        "change",
        applyFilters
    );

    startDate.addEventListener(
        "change",
        applyFilters
    );

    endDate.addEventListener(
        "change",
        applyFilters
    );

    resetBtn.addEventListener("click", () => {

        searchInput.value = "";
        categoryFilter.value = "";
        startDate.value = "";
        endDate.value = "";

        applyFilters();
    });

    // --------------------------------------------------
    // DELETE RECEIPT
    // --------------------------------------------------

    tableBody.addEventListener("click", async event => {

        const button = event.target.closest(
            'button[data-action="delete"]'
        );

        if (!button) return;

        const receiptId = button.dataset.id;

        if (!receiptId) return;

        const confirmed = window.confirm(
            "Are you sure you want to delete this receipt and its image?"
        );

        if (!confirmed) return;

        button.disabled = true;
        button.textContent = "Deleting...";

        try {
            const response = await fetch(
                `${API_URL}/${encodeURIComponent(receiptId)}`,
                {
                    method: "DELETE"
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.error || "Delete failed"
                );
            }

            allReceipts = allReceipts.filter(
                receipt => receipt.receipt_id !== receiptId
            );

            receiptCount.textContent = allReceipts.length;

            applyFilters();

        } catch (error) {

            console.error("Delete error:", error);

            alert(
                error.message || "Unable to delete receipt."
            );

            button.disabled = false;
            button.textContent = "Delete";
        }
    });

    // --------------------------------------------------
    // INITIALIZE
    // --------------------------------------------------

    loadExpenses();

});
