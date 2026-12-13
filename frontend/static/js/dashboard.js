
let monthlyChartInstance = null;
let categoryChartInstance = null;

function formatCurrency(value, currency = "INR") {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency,
        maximumFractionDigits: 2
    }).format(Number(value || 0));
}

async function loadDashboard() {
    try {
        const response = await fetch("/api/analytics");

        if (!response.ok) {
            throw new Error("Analytics API request failed");
        }

        const data = await response.json();

        if (!data.success) {
            throw new Error(data.error || "Analytics unavailable");
        }

        updateSummary(data.summary);
        updateMonthlyChart(data.monthly_spending);
        updateCategoryChart(data.category_breakdown);
        updateTransactions(data.recent_transactions);
        updateConversionWarning(data.summary);

    } catch (error) {
        console.error("Dashboard error:", error);

        document.getElementById("transactionsTable").innerHTML =
            `<tr><td colspan="4" class="empty-state">
                Unable to load dashboard data.
            </td></tr>`;
    }
}

function updateSummary(summary) {
    document.getElementById("totalExpenses").textContent =
        formatCurrency(summary.total_expenses, "INR");

    document.getElementById("totalReceipts").textContent =
        summary.total_receipts;

    document.getElementById("averageExpense").textContent =
        formatCurrency(summary.average_expense, "INR");

    document.getElementById("totalTax").textContent =
        formatCurrency(summary.total_tax, "INR");
}

function updateConversionWarning(summary) {
    const count = Number(summary.unconverted_receipts || 0);

    let warning = document.getElementById("conversionWarning");

    if (!warning) {
        warning = document.createElement("div");
        warning.id = "conversionWarning";
        warning.style.cssText = `
            margin: 16px 0;
            padding: 14px 18px;
            border-radius: 10px;
            background: rgba(245, 158, 11, 0.12);
            border: 1px solid rgba(245, 158, 11, 0.35);
            color: #fbbf24;
            font-size: 14px;
        `;

        const container =
            document.querySelector("main") ||
            document.querySelector(".dashboard-content") ||
            document.body;

        container.prepend(warning);
    }

    if (count > 0) {
        warning.style.display = "block";
        warning.textContent =
            `Warning: ${count} receipt(s) have missing currency conversions. ` +
            `They are excluded from INR spending totals.`;
    } else {
        warning.style.display = "none";
    }
}

function updateMonthlyChart(data) {
    const labels = data.map(item => item.month);
    const values = data.map(item => Number(item.total_amount));

    if (monthlyChartInstance) {
        monthlyChartInstance.destroy();
    }

    monthlyChartInstance = new Chart(
        document.getElementById("monthlyChart"),
        {
            type: "line",
            data: {
                labels,
                datasets: [{
                    label: "Monthly Expenses (INR)",
                    data: values,
                    borderColor: "#a78bfa",
                    backgroundColor: "rgba(139,92,246,0.15)",
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: "#9292a8" }
                    },
                    tooltip: {
                        callbacks: {
                            label: context =>
                                formatCurrency(context.parsed.y, "INR")
                        }
                    }
                },
                scales: {
                    x: {
                        ticks: { color: "#9292a8" },
                        grid: { color: "#29293a" }
                    },
                    y: {
                        ticks: {
                            color: "#9292a8",
                            callback: value =>
                                "₹" + Number(value).toLocaleString("en-IN")
                        },
                        grid: { color: "#29293a" },
                        beginAtZero: true
                    }
                }
            }
        }
    );
}

function updateCategoryChart(data) {
    const labels = data.map(item => item.category);
    const values = data.map(item => Number(item.total_amount));

    if (categoryChartInstance) {
        categoryChartInstance.destroy();
    }

    categoryChartInstance = new Chart(
        document.getElementById("categoryChart"),
        {
            type: "doughnut",
            data: {
                labels,
                datasets: [{
                    data: values,
                    backgroundColor: [
                        "#8b5cf6",
                        "#34d399",
                        "#f59e0b",
                        "#38bdf8",
                        "#f472b6",
                        "#a3a3a3"
                    ],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: "bottom",
                        labels: {
                            color: "#9292a8",
                            padding: 15
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: context =>
                                `${context.label}: ${formatCurrency(context.parsed, "INR")}`
                        }
                    }
                }
            }
        }
    );
}

function updateTransactions(transactions) {
    const table = document.getElementById("transactionsTable");

    if (!transactions || transactions.length === 0) {
        table.innerHTML = `
            <tr>
                <td colspan="4" class="empty-state">
                    No transactions found.
                </td>
            </tr>`;
        return;
    }

    table.innerHTML = transactions.map(item => {
        const originalAmount = formatCurrency(
            item.total_amount,
            item.currency || "INR"
        );

        const convertedAmount = item.total_amount_inr !== null &&
            item.total_amount_inr !== undefined
            ? formatCurrency(item.total_amount_inr, "INR")
            : "Conversion pending";

        const date = item.transaction_date
            ? new Date(item.transaction_date).toLocaleDateString("en-IN")
            : "—";

        return `
            <tr>
                <td>${escapeHTML(item.merchant_name || "Unknown")}</td>
                <td>${date}</td>
                <td>${escapeHTML(item.category || "Other")}</td>
                <td>
                    <strong>${originalAmount}</strong>
                    <br>
                    <small style="color:#a78bfa">
                        ${convertedAmount}
                    </small>
                </td>
            </tr>
        `;
    }).join("");
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

document.addEventListener("DOMContentLoaded", loadDashboard);
