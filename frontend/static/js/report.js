
document.addEventListener("DOMContentLoaded", () => {

    const elements = {
        total: document.getElementById("reportTotalExpenses"),
        receipts: document.getElementById("reportTotalReceipts"),
        average: document.getElementById("reportAverageExpense"),
        unconverted: document.getElementById("reportUnconverted"),
        status: document.getElementById("reportStatus"),
        pdf: document.getElementById("downloadPdf"),
        csv: document.getElementById("downloadCsv")
    };

    // ------------------------------------------
    // HELPERS
    // ------------------------------------------

    function money(value) {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 2
        }).format(Number(value) || 0);
    }

    function setStatus(message, type = "") {
        elements.status.textContent = message;
        elements.status.className = "report-status";

        if (type) {
            elements.status.classList.add(type);
        }
    }

    // ------------------------------------------
    // LOAD REPORT SUMMARY
    // ------------------------------------------

    async function loadReportSummary() {

        setStatus("Loading your financial report summary...");

        try {
            const response = await fetch(
                "/api/analytics?period=all",
                {
                    headers: {
                        "Accept": "application/json"
                    }
                }
            );

            const data = await response.json();

            if (!response.ok || data.success === false) {
                throw new Error(
                    data.error || "Unable to load report summary."
                );
            }

            const summary = data.summary || {};

            elements.total.textContent =
                money(summary.total_expenses);

            elements.receipts.textContent =
                Number(summary.total_receipts || 0)
                    .toLocaleString("en-IN");

            elements.average.textContent =
                money(summary.average_expense);

            elements.unconverted.textContent =
                Number(summary.unconverted_receipts || 0)
                    .toLocaleString("en-IN");

            setStatus(
                "Report summary loaded successfully.",
                "success"
            );

        } catch (error) {
            console.error("Report summary error:", error);

            setStatus(
                error.message || "Unable to load report summary.",
                "error"
            );
        }
    }

    // ------------------------------------------
    // DOWNLOAD FEEDBACK
    // ------------------------------------------

    function handleDownload(format) {
        setStatus(
            `${format} report download requested. Check your browser downloads.`
        );
    }

    elements.pdf.addEventListener("click", () => {
        handleDownload("PDF");
    });

    elements.csv.addEventListener("click", () => {
        handleDownload("CSV");
    });

    // ------------------------------------------
    // INITIAL LOAD
    // ------------------------------------------

    loadReportSummary();

});
