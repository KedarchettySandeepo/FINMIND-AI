
document.addEventListener("DOMContentLoaded", () => {

    // ==========================================
    // 1. CONFIGURATION
    // ==========================================

    const API_URL = "/api/anomalies";

    const elements = {
        refreshBtn: document.getElementById("refreshBtn"),
        status: document.getElementById("analysisStatus"),

        receiptsAnalyzed: document.getElementById("receiptsAnalyzed"),
        totalAnomalies: document.getElementById("totalAnomalies"),
        highRiskCount: document.getElementById("highRiskCount"),
        mediumRiskCount: document.getElementById("mediumRiskCount"),

        resultCount: document.getElementById("resultCount"),
        container: document.getElementById("anomaliesContainer"),

        severityFilter: document.getElementById("severityFilter"),
        typeFilter: document.getElementById("typeFilter"),
        searchInput: document.getElementById("searchInput"),
        resetFiltersBtn: document.getElementById("resetFiltersBtn")
    };

    let allAnomalies = [];
    let isLoading = false;

    // ==========================================
    // 2. VERIFY HTML ELEMENTS
    // ==========================================

    if (Object.values(elements).some(element => !element)) {
        console.error(
            "FINMIND AI: Missing anomaly dashboard HTML elements."
        );
        return;
    }

    // ==========================================
    // 3. FORMAT CURRENCY
    // ==========================================

    function formatMoney(value) {

        const amount = Number(value);

        if (!Number.isFinite(amount)) {
            return "Not available";
        }

        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 2
        }).format(amount);

    }

    // ==========================================
    // 4. FORMAT DATE
    // ==========================================

    function formatDate(value) {

        if (!value) return "Date unavailable";

        const match = String(value).match(
            /^(\d{4})-(\d{2})-(\d{2})/
        );

        if (!match) return "Date unavailable";

        const [, year, month, day] = match;

        const date = new Date(
            Date.UTC(
                Number(year),
                Number(month) - 1,
                Number(day)
            )
        );

        return date.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            timeZone: "UTC"
        });

    }

    // ==========================================
    // 5. LABEL DETECTION TYPES
    // ==========================================

    function getTypeLabel(type) {

        const labels = {
            high_expense: "Unusually High Expense",
            possible_duplicate: "Possible Duplicate",
            repeated_merchant: "Repeated Merchant",
            total_mismatch: "Receipt Total Mismatch",
            item_total_mismatch: "Item Total Mismatch"
        };

        return labels[type] || "Expense Anomaly";

    }

    // ==========================================
    // 6. UPDATE STATUS
    // ==========================================

    function showStatus(message, type = "loading") {

        elements.status.textContent = message;

        elements.status.className = "analysis-status";

        if (type === "error") {
            elements.status.classList.add("error");
        }

        if (type === "success") {
            elements.status.classList.add("success");
        }

    }

    // ==========================================
    // 7. UPDATE SUMMARY CARDS
    // ==========================================

    function updateSummary(data) {

        elements.receiptsAnalyzed.textContent =
            Number(data.total_receipts_analyzed || 0);

        elements.totalAnomalies.textContent =
            Number(data.total_anomalies || 0);

        elements.highRiskCount.textContent =
            Number(data.high_risk_count || 0);

        elements.mediumRiskCount.textContent =
            Number(data.medium_risk_count || 0);

    }

    // ==========================================
    // 8. LOAD ANOMALIES FROM FLASK
    // ==========================================

    async function loadAnomalies() {

        if (isLoading) return;

        isLoading = true;

        elements.refreshBtn.disabled = true;
        elements.refreshBtn.textContent = "Analyzing...";

        showStatus(
            "Analyzing your expense records...",
            "loading"
        );

        elements.container.replaceChildren();

        const loading = document.createElement("div");

        loading.className = "empty-anomalies";
        loading.textContent = "Running anomaly detection...";

        elements.container.appendChild(loading);

        try {

            const response = await fetch(API_URL, {
                method: "GET",
                headers: {
                    "Accept": "application/json"
                }
            });

            let data;

            try {
                data = await response.json();
            } catch {
                throw new Error("Invalid response from server.");
            }

            if (!response.ok || !data.success) {

                throw new Error(
                    data.error || "Unable to analyze expenses."
                );

            }

            allAnomalies = Array.isArray(data.anomalies)
                ? data.anomalies
                : [];

            updateSummary(data);

            applyFilters();

            showStatus(
                `Analysis completed. ${data.total_receipts_analyzed || 0} receipts examined.`,
                "success"
            );

        } catch (error) {

            console.error(
                "FINMIND AI anomaly error:",
                error
            );

            allAnomalies = [];

            showStatus(
                error.message || "Unable to load anomaly results.",
                "error"
            );

            showEmptyState(
                "Unable to load results",
                "Check your Flask server and try refreshing."
            );

        } finally {

            isLoading = false;

            elements.refreshBtn.disabled = false;
            elements.refreshBtn.textContent = "↻ Refresh Analysis";

        }

    }

    // ==========================================
    // 9. FILTER ANOMALIES
    // ==========================================

    function applyFilters() {

        const severity = elements.severityFilter.value;
        const type = elements.typeFilter.value;

        const search = elements.searchInput.value
            .trim()
            .toLowerCase();

        const filtered = allAnomalies.filter(item => {

            const matchesSeverity =
                severity === "all" ||
                item.severity === severity;

            const matchesType =
                type === "all" ||
                item.type === type;

            const merchant = String(
                item.merchant || ""
            ).toLowerCase();

            const message = String(
                item.message || ""
            ).toLowerCase();

            const matchesSearch =
                merchant.includes(search) ||
                message.includes(search);

            return (
                matchesSeverity &&
                matchesType &&
                matchesSearch
            );

        });

        elements.resultCount.textContent =
            `${filtered.length} of ${allAnomalies.length} findings`;

        renderAnomalies(filtered);

    }

    // ==========================================
    // 10. CREATE METRIC
    // ==========================================

    function createMetric(label, value) {

        const wrapper = document.createElement("div");

        wrapper.className = "anomaly-metric";

        const title = document.createElement("span");

        title.textContent = label;

        const content = document.createElement("strong");

        content.textContent = value;

        wrapper.append(title, content);

        return wrapper;

    }

    // ==========================================
    // 11. CREATE ANOMALY CARD
    // ==========================================

    function createAnomalyCard(item) {

        const card = document.createElement("article");

        const severity = [
            "high",
            "medium",
            "low"
        ].includes(item.severity)
            ? item.severity
            : "low";

        card.className =
            `anomaly-card severity-${severity}`;

        // Card header.
        const header = document.createElement("div");

        header.className = "anomaly-card-header";

        const titleWrapper = document.createElement("div");

        const merchant = document.createElement("h3");

        merchant.className = "anomaly-merchant";

        merchant.textContent =
            item.merchant || "Unknown merchant";

        const type = document.createElement("p");

        type.className = "anomaly-type";

        type.textContent = getTypeLabel(item.type);

        titleWrapper.append(merchant, type);

        const badge = document.createElement("span");

        badge.className = `severity-badge ${severity}`;

        badge.textContent = `${severity} risk`;

        header.append(titleWrapper, badge);

        // Metrics.
        const metrics = document.createElement("div");

        metrics.className = "anomaly-metrics";

        if (item.amount_inr !== undefined && item.amount_inr !== null) {

            metrics.appendChild(
                createMetric(
                    "Transaction Amount",
                    formatMoney(item.amount_inr)
                )
            );

        }

        if (item.expected_amount_inr !== undefined) {

            metrics.appendChild(
                createMetric(
                    "Historical Median",
                    formatMoney(item.expected_amount_inr)
                )
            );

        }

        if (item.multiplier !== undefined) {

            metrics.appendChild(
                createMetric(
                    "Compared to Median",
                    `${Number(item.multiplier).toFixed(2)}×`
                )
            );

        }

        if (item.date) {

            metrics.appendChild(
                createMetric(
                    "Transaction Date",
                    formatDate(item.date)
                )
            );

        }

        if (item.category) {

            metrics.appendChild(
                createMetric(
                    "Category",
                    item.category
                )
            );

        }

        if (item.transaction_count !== undefined) {

            metrics.appendChild(
                createMetric(
                    "Transaction Count",
                    String(item.transaction_count)
                )
            );

        }

        if (item.item_total !== undefined) {

            metrics.appendChild(
                createMetric(
                    "Item Total",
                    formatMoney(item.item_total)
                )
            );

        }

        if (item.subtotal !== undefined) {

            metrics.appendChild(
                createMetric(
                    "Receipt Subtotal",
                    formatMoney(item.subtotal)
                )
            );

        }

        // Explanation.
        const explanation = document.createElement("p");

        explanation.className = "anomaly-message";

        explanation.textContent =
            item.message || "This transaction requires review.";

        // Actions.
        const actions = document.createElement("div");

        actions.className = "anomaly-actions";

        if (item.receipt_id) {

            const receiptLink = document.createElement("a");

            receiptLink.className = "receipt-link";

            receiptLink.href =
                `/receipt/${encodeURIComponent(item.receipt_id)}`;

            receiptLink.textContent = "View Receipt →";

            actions.appendChild(receiptLink);

        }

        card.append(
            header,
            metrics,
            explanation
        );

        if (actions.childElementCount > 0) {
            card.appendChild(actions);
        }

        return card;

    }

    // ==========================================
    // 12. RENDER ANOMALIES
    // ==========================================

    function renderAnomalies(items) {

        elements.container.replaceChildren();

        if (!items.length) {

            showEmptyState(
                allAnomalies.length
                    ? "No matching anomalies"
                    : "No anomalies detected",
                allAnomalies.length
                    ? "Try changing your filters."
                    : "Your recorded receipts have no detected anomalies."
            );

            return;

        }

        const fragment = document.createDocumentFragment();

        items.forEach(item => {

            fragment.appendChild(
                createAnomalyCard(item)
            );

        });

        elements.container.appendChild(fragment);

    }

    // ==========================================
    // 13. EMPTY STATE
    // ==========================================

    function showEmptyState(title, message) {

        elements.container.replaceChildren();

        const wrapper = document.createElement("div");

        wrapper.className = "empty-anomalies";

        const heading = document.createElement("strong");

        heading.textContent = title;

        const description = document.createElement("p");

        description.textContent = message;

        wrapper.append(heading, description);

        elements.container.appendChild(wrapper);

    }

    // ==========================================
    // 14. FILTER EVENTS
    // ==========================================

    elements.severityFilter.addEventListener(
        "change",
        applyFilters
    );

    elements.typeFilter.addEventListener(
        "change",
        applyFilters
    );

    elements.searchInput.addEventListener(
        "input",
        applyFilters
    );

    // ==========================================
    // 15. RESET FILTERS
    // ==========================================

    elements.resetFiltersBtn.addEventListener("click", () => {

        elements.severityFilter.value = "all";
        elements.typeFilter.value = "all";
        elements.searchInput.value = "";

        applyFilters();

    });

    // ==========================================
    // 16. REFRESH ANALYSIS
    // ==========================================

    elements.refreshBtn.addEventListener(
        "click",
        loadAnomalies
    );

    // ==========================================
    // 17. INITIAL LOAD
    // ==========================================

    loadAnomalies();

    console.log(
        "FINMIND AI Expense Intelligence initialized."
    );

});
