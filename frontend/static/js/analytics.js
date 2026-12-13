
document.addEventListener("DOMContentLoaded", () => {
    const API_URL = "/api/analytics";

    const $ = id => document.getElementById(id);

    const elements = {
        period: $("periodFilter"),
        refresh: $("refreshAnalytics"),
        status: $("analyticsStatus"),
        updated: $("analyticsUpdated"),

        total: $("totalExpenses"),
        receipts: $("totalReceipts"),
        average: $("averageExpense"),
        tax: $("totalTax"),

        spendingCanvas: $("spendingChart"),
        categoryCanvas: $("categoryChart"),
        spendingEmpty: $("spendingEmpty"),
        categoryEmpty: $("categoryEmpty"),

        merchants: $("topMerchantsTable"),
        transactions: $("recentTransactionsTable")
    };

    let spendingChart = null;
    let categoryChart = null;
    let loading = false;

    // ------------------------------------------
    // HELPERS
    // ------------------------------------------

    function number(value) {
        const result = Number(value);
        return Number.isFinite(result) ? result : 0;
    }

    function money(value) {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 2
        }).format(number(value));
    }

    function formatMoney(value, currency = "INR") {
        const amount = Number(value);

        if (!Number.isFinite(amount)) return "N/A";

        try {
            return new Intl.NumberFormat("en-IN", {
                style: "currency",
                currency: currency || "INR",
                maximumFractionDigits: 2
            }).format(amount);
        } catch {
            return `${currency} ${amount.toFixed(2)}`;
        }
    }

    // Supports both ISO dates and Flask's RFC date format.
    function formatDate(value) {
        if (!value) return "N/A";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return "N/A";
        }

        return date.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            timeZone: "UTC"
        });
    }

    function setStatus(message, type = "") {
        if (!elements.status) return;

        elements.status.textContent = message;
        elements.status.className = "analytics-status";

        if (type) {
            elements.status.classList.add(type);
        }
    }

    function normalizeArray(value) {
        return Array.isArray(value) ? value : [];
    }

    function createCell(value, className = "") {
        const cell = document.createElement("td");
        cell.textContent = value ?? "N/A";

        if (className) {
            cell.className = className;
        }

        return cell;
    }

    function setEmptyTable(table, columns, message) {
        if (!table) return;

        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = columns;
        cell.className = "empty-cell";
        cell.textContent = message;

        row.appendChild(cell);
        table.replaceChildren(row);
    }

    function firstValue(object, keys, fallback = undefined) {
        for (const key of keys) {
            if (
                object &&
                object[key] !== undefined &&
                object[key] !== null
            ) {
                return object[key];
            }
        }

        return fallback;
    }

    // ------------------------------------------
    // SUMMARY CARDS
    // ------------------------------------------

    function renderSummary(data) {
        const summary = data.summary || data;

        const total = firstValue(summary, [
            "total_expenses",
            "total_spending",
            "total_amount",
            "total"
        ], 0);

        const receiptCount = firstValue(summary, [
            "total_receipts",
            "receipt_count",
            "total_transactions",
            "count"
        ], 0);

        const average = firstValue(summary, [
            "average_expense",
            "average_amount",
            "average"
        ], 0);

        const tax = firstValue(summary, [
            "total_tax",
            "tax_amount",
            "tax"
        ], 0);

        if (elements.total) {
            elements.total.textContent = money(total);
        }

        if (elements.receipts) {
            elements.receipts.textContent =
                number(receiptCount).toLocaleString("en-IN");
        }

        if (elements.average) {
            elements.average.textContent = money(average);
        }

        if (elements.tax) {
            elements.tax.textContent = money(tax);
        }
    }

    // ------------------------------------------
    // MONTHLY SPENDING CHART
    // ------------------------------------------

    function renderSpendingChart(data) {
        const series = normalizeArray(data.monthly_spending);

        if (spendingChart) {
            spendingChart.destroy();
            spendingChart = null;
        }

        if (!elements.spendingCanvas || !elements.spendingEmpty) {
            return;
        }

        elements.spendingCanvas.hidden = series.length === 0;
        elements.spendingEmpty.hidden = series.length !== 0;

        if (!series.length) return;

        const labels = series.map(item => item.month || "Unknown");

        // IMPORTANT: API field is total_amount.
        const values = series.map(item =>
            number(item.total_amount)
        );

        spendingChart = new Chart(elements.spendingCanvas, {
            type: "line",

            data: {
                labels,

                datasets: [{
                    label: "Expenses (INR)",
                    data: values,

                    borderColor: "#a78bfa",
                    backgroundColor: "rgba(139, 92, 246, 0.14)",

                    borderWidth: 3,
                    pointRadius: 4,
                    pointBackgroundColor: "#c4b5fd",

                    tension: 0.35,
                    fill: true
                }]
            },

            options: {
                responsive: true,
                maintainAspectRatio: false,

                plugins: {
                    legend: {
                        labels: {
                            color: "#aaa3bd"
                        }
                    },

                    tooltip: {
                        callbacks: {
                            label: context =>
                                money(context.parsed.y)
                        }
                    }
                },

                scales: {
                    x: {
                        ticks: {
                            color: "#928ba5"
                        },
                        grid: {
                            color: "rgba(255,255,255,0.05)"
                        }
                    },

                    y: {
                        beginAtZero: true,

                        ticks: {
                            color: "#928ba5",
                            callback: value =>
                                "₹" + Number(value).toLocaleString("en-IN")
                        },

                        grid: {
                            color: "rgba(255,255,255,0.07)"
                        }
                    }
                }
            }
        });
    }

    // ------------------------------------------
    // CATEGORY DISTRIBUTION CHART
    // ------------------------------------------

    function renderCategoryChart(data) {
        const categories = normalizeArray(data.category_breakdown);

        if (categoryChart) {
            categoryChart.destroy();
            categoryChart = null;
        }

        if (!elements.categoryCanvas || !elements.categoryEmpty) {
            return;
        }

        elements.categoryCanvas.hidden = categories.length === 0;
        elements.categoryEmpty.hidden = categories.length !== 0;

        if (!categories.length) return;

        const labels = categories.map(item =>
            item.category || "Other"
        );

        // IMPORTANT: API field is total_amount.
        const values = categories.map(item =>
            number(item.total_amount)
        );

        categoryChart = new Chart(elements.categoryCanvas, {
            type: "doughnut",

            data: {
                labels,

                datasets: [{
                    data: values,

                    backgroundColor: [
                        "#8b5cf6",
                        "#34d399",
                        "#f59e0b",
                        "#60a5fa",
                        "#fb7185",
                        "#a78bfa",
                        "#2dd4bf"
                    ],

                    borderColor: "#191624",
                    borderWidth: 3,
                    hoverOffset: 7
                }]
            },

            options: {
                responsive: true,
                maintainAspectRatio: false,

                plugins: {
                    legend: {
                        position: "bottom",

                        labels: {
                            color: "#aaa3bd",
                            padding: 18
                        }
                    },

                    tooltip: {
                        callbacks: {
                            label: context =>
                                `${context.label}: ${money(context.parsed)}`
                        }
                    }
                }
            }
        });
    }

    // ------------------------------------------
    // TOP MERCHANTS TABLE
    // ------------------------------------------

    function renderMerchants(data) {
        if (!elements.merchants) return;

        const merchants = normalizeArray(data.top_merchants);

        elements.merchants.replaceChildren();

        if (!merchants.length) {
            setEmptyTable(
                elements.merchants,
                3,
                "No merchant data available."
            );
            return;
        }

        merchants.forEach(item => {
            const row = document.createElement("tr");

            row.append(
                createCell(item.merchant_name || "Unknown merchant"),
                createCell(String(item.receipt_count ?? 0)),
                createCell(
                    money(item.total_amount),
                    "amount-cell"
                )
            );

            elements.merchants.appendChild(row);
        });
    }

    // ------------------------------------------
    // RECENT TRANSACTIONS TABLE
    // ------------------------------------------

    function renderTransactions(data) {
        if (!elements.transactions) return;

        const transactions = normalizeArray(data.recent_transactions);

        elements.transactions.replaceChildren();

        if (!transactions.length) {
            setEmptyTable(
                elements.transactions,
                4,
                "No recent transactions available."
            );
            return;
        }

        transactions.forEach(item => {
            const row = document.createElement("tr");

            const merchant = item.merchant_name || "Unknown merchant";

            const date = formatDate(item.transaction_date);

            const category = item.category || "Other";

            // Use INR equivalent when available.
            // If conversion is unavailable, display original currency.
            let amount;

            if (item.total_amount_inr !== null &&
                item.total_amount_inr !== undefined) {

                amount = money(item.total_amount_inr);

            } else {
                amount = formatMoney(
                    item.total_amount,
                    item.currency || "INR"
                );
            }

            row.append(
                createCell(merchant),
                createCell(date),
                createCell(category, "category-cell"),
                createCell(amount, "amount-cell")
            );

            elements.transactions.appendChild(row);
        });
    }

    // ------------------------------------------
    // LOAD ANALYTICS
    // ------------------------------------------

    async function loadAnalytics() {
        if (loading) return;

        if (!elements.period || !elements.refresh) {
            console.error("Analytics controls are missing from the page.");
            return;
        }

        loading = true;

        elements.refresh.disabled = true;
        elements.refresh.textContent = "Loading...";

        setStatus("Loading financial analytics...");

        try {
            const period = elements.period.value || "all";

            const response = await fetch(
                `${API_URL}?period=${encodeURIComponent(period)}`,
                {
                    headers: {
                        "Accept": "application/json"
                    }
                }
            );

            let data;

            try {
                data = await response.json();
            } catch {
                throw new Error("Server returned an invalid response.");
            }

            if (!response.ok || data.success === false) {
                throw new Error(
                    data.error || "Unable to load analytics."
                );
            }

            renderSummary(data);
            renderSpendingChart(data);
            renderCategoryChart(data);
            renderMerchants(data);
            renderTransactions(data);

            setStatus(
                "Financial analytics loaded successfully.",
                "success"
            );

            if (elements.updated) {
                elements.updated.textContent =
                    "Last updated: " +
                    new Date().toLocaleString("en-IN");
            }

            console.log("FINMIND Analytics:", data);

        } catch (error) {
            console.error("Analytics error:", error);

            setStatus(
                error.message || "Unable to load analytics.",
                "error"
            );

        } finally {
            loading = false;

            elements.refresh.disabled = false;
            elements.refresh.textContent = "↻ Refresh";
        }
    }

    // ------------------------------------------
    // EVENTS
    // ------------------------------------------

    if (elements.refresh) {
        elements.refresh.addEventListener("click", loadAnalytics);
    }

    if (elements.period) {
        elements.period.addEventListener("change", loadAnalytics);
    }

    // ------------------------------------------
    // INITIAL LOAD
    // ------------------------------------------

    if (typeof Chart === "undefined") {
        setStatus("Chart.js failed to load. Check your internet connection.", "error");
        return;
    }

    loadAnalytics();
});
