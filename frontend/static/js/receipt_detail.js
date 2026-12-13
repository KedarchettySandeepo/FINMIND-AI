
document.addEventListener("DOMContentLoaded", () => {

    // ==========================================
    // CONFIGURATION
    // ==========================================

    const receiptId = document.body.dataset.receiptId;

    const API_URL = `/api/receipts/${encodeURIComponent(receiptId)}`;

    let receiptData = null;

    const $ = (id) => document.getElementById(id);

    const loadingState = $("loadingState");
    const errorState = $("errorState");
    const receiptContent = $("receiptContent");
    const itemsTableBody = $("itemsTableBody");

    const saveButtons = [
        $("saveReceiptBtn"),
        $("bottomSaveBtn")
    ];

    // ==========================================
    // HELPERS
    // ==========================================

    function refreshIcons() {
        if (window.lucide) {
            window.lucide.createIcons();
        }
    }

    function showToast(message, type = "success") {
        const toast = $("toast");
        const toastMessage = $("toastMessage");

        toastMessage.textContent = message;

        toast.style.background = type === "error"
            ? "#351b24"
            : "#1b3028";

        toast.style.color = type === "error"
            ? "#ff647c"
            : "#39d98a";

        toast.classList.remove("hidden");

        clearTimeout(window.toastTimer);

        window.toastTimer = setTimeout(() => {
            toast.classList.add("hidden");
        }, 3500);

    }

    function formatMoney(amount, currency) {
        if (amount === null || amount === undefined || amount === "") {
            return "--";
        }

        const value = Number(amount);

        if (!Number.isFinite(value)) {
            return "--";
        }

        try {
            return new Intl.NumberFormat("en-US", {
                style: "currency",
                currency: currency || "USD"
            }).format(value);
        } catch {
            return `${currency || ""} ${value.toFixed(2)}`;
        }
    }

    function formatDateForInput(dateValue) {

        if (!dateValue) {
            return "";
        }

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "";
        }

        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    function formatDisplayDate(dateValue) {

        if (!dateValue) {
            return "Not available";
        }

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "Not available";
        }

        return date.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }

    function showError(message) {
        loadingState.classList.add("hidden");
        receiptContent.classList.add("hidden");
        errorState.classList.remove("hidden");

        $("errorMessage").textContent = message;
        refreshIcons();
    }

    function getNumber(value) {
        if (value === null || value === undefined || value === "") {
            return null;
        }

        const number = Number(value);

        return Number.isFinite(number) ? number : null;
    }

    // ==========================================
    // LOAD RECEIPT
    // ==========================================

    async function loadReceipt() {

        try {

            const response = await fetch(API_URL);

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.error || "Unable to load receipt."
                );
            }

            receiptData = result.receipt;

            renderReceipt(receiptData);

            loadingState.classList.add("hidden");
            errorState.classList.add("hidden");
            receiptContent.classList.remove("hidden");

            refreshIcons();

        } catch (error) {

            console.error("Receipt loading error:", error);

            showError(error.message);

        }
    }

    // ==========================================
    // RENDER RECEIPT
    // ==========================================

    function renderReceipt(receipt) {

        // SUMMARY

        $("summaryTotal").textContent = formatMoney(
            receipt.total_amount,
            receipt.currency
        );

        $("summaryMerchant").textContent =
            receipt.merchant_name || "Unknown";

        $("summaryItems").textContent =
            (receipt.items || []).length;

        $("summaryDate").textContent =
            formatDisplayDate(receipt.transaction_date);


        // TRANSACTION INFORMATION

        $("merchantName").value =
            receipt.merchant_name || "";

        $("transactionDate").value =
            formatDateForInput(receipt.transaction_date);

        $("category").value =
            receipt.category || "Other";

        $("currency").value =
            receipt.currency || "";

        $("paymentMethod").value =
            receipt.payment_method || "";


        // FINANCIAL INFORMATION

        $("subtotal").value =
            receipt.subtotal ?? "";

        $("taxAmount").value =
            receipt.tax_amount ?? "";

        $("totalAmount").value =
            receipt.total_amount ?? "";


        // RECEIPT IMAGE

        const imageUrl = receipt.image_url || "";

        $("receiptImage").src = imageUrl;

        $("openOriginalImage").href = imageUrl;

        $("receiptImage").classList.remove("hidden");
        $("imageError").classList.add("hidden");

        $("receiptImage").onerror = () => {
            $("receiptImage").classList.add("hidden");
            $("imageError").classList.remove("hidden");
        };


        // METADATA

        $("receiptIdDisplay").textContent =
            receipt.receipt_id || "--";

        $("filenameDisplay").textContent =
            receipt.filename || "--";

        $("createdAtDisplay").textContent =
            formatDisplayDate(receipt.created_at);


        // ITEMS

        renderItems(receipt.items || []);

        updateItemCount();
        updateFinancialWarning();

    }

    // ==========================================
    // RENDER ITEMS
    // ==========================================

    function renderItems(items) {

        itemsTableBody.innerHTML = "";

        if (!items.length) {

            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 5;
            cell.textContent = "No items found. Add an item below.";
            cell.style.textAlign = "center";
            cell.style.color = "#9292a9";
            cell.style.padding = "25px";

            row.appendChild(cell);
            itemsTableBody.appendChild(row);

            updateItemCount();
            return;
        }

        items.forEach((item, index) => {

            const row = document.createElement("tr");

            row.dataset.index = index;

            row.innerHTML = `
                <td>
                    <input
                        type="text"
                        class="item-name"
                        aria-label="Item name"
                        placeholder="Item name"
                    >
                </td>

                <td>
                    <input
                        type="number"
                        class="item-quantity"
                        aria-label="Item quantity"
                        min="0.01"
                        step="0.01"
                    >
                </td>

                <td>
                    <input
                        type="number"
                        class="item-price"
                        aria-label="Item line amount"
                        min="0"
                        step="0.01"
                    >
                </td>

                <td>
                    <span class="item-amount">--</span>
                </td>

                <td>
                    <button
                        type="button"
                        class="remove-item-button"
                        data-action="remove"
                        aria-label="Remove item"
                    >
                        <i data-lucide="trash-2"></i>
                    </button>
                </td>
            `;

            const nameInput = row.querySelector(".item-name");
            const quantityInput = row.querySelector(".item-quantity");
            const priceInput = row.querySelector(".item-price");

            nameInput.value = item.item_name || "";
            quantityInput.value = item.quantity ?? 1;
            priceInput.value = item.price ?? "";

            updateItemRow(row);

            itemsTableBody.appendChild(row);

        });

        updateItemCount();
        refreshIcons();

    }

    // ==========================================
    // ITEM CALCULATIONS
    // ==========================================

    function updateItemRow(row) {

        const price = getNumber(
            row.querySelector(".item-price").value
        );

        const amountElement = row.querySelector(".item-amount");

        // The database stores the receipt's line amount
        // in price. Do not multiply it by quantity again.

        amountElement.textContent = formatMoney(
            price,
            $("currency").value.toUpperCase()
        );

        updateItemsTotal();

    }

    function getItemsFromForm() {

        const rows = [...itemsTableBody.querySelectorAll("tr")]
            .filter(row => row.querySelector(".item-name"));

        return rows.map(row => ({

            item_name: row.querySelector(".item-name").value.trim(),

            quantity: Number(
                row.querySelector(".item-quantity").value
            ),

            price: Number(
                row.querySelector(".item-price").value
            )

        }));

    }

    function updateItemCount() {

        const rows = [...itemsTableBody.querySelectorAll("tr")]
            .filter(row => row.querySelector(".item-name"));

        $("itemCount").textContent =
            `${rows.length} item${rows.length !== 1 ? "s" : ""}`;

        $("summaryItems").textContent = rows.length;

    }

    function updateItemsTotal() {

        const items = getItemsFromForm();

        const total = items.reduce(
            (sum, item) => sum + (
                Number.isFinite(item.price) ? item.price : 0
            ),
            0
        );

        $("itemsTotal").textContent = formatMoney(
            total,
            $("currency").value.toUpperCase()
        );

    }

    // ==========================================
    // ADD ITEM
    // ==========================================

    $("addItemBtn").addEventListener("click", () => {

        const items = getItemsFromForm();

        items.push({
            item_name: "",
            quantity: 1,
            price: 0
        });

        renderItems(items);

        const lastRow = itemsTableBody.lastElementChild;

        if (lastRow) {
            lastRow.querySelector(".item-name").focus();
        }

    });

    // ==========================================
    // REMOVE ITEM
    // ==========================================

    itemsTableBody.addEventListener("click", (event) => {

        const button = event.target.closest(
            '[data-action="remove"]'
        );

        if (!button) return;

        const row = button.closest("tr");

        if (row) {
            row.remove();
        }

        updateItemCount();
        updateItemsTotal();

    });

    // ==========================================
    // LIVE ITEM UPDATES
    // ==========================================

    itemsTableBody.addEventListener("input", (event) => {

        const row = event.target.closest("tr");

        if (!row) return;

        if (
            event.target.classList.contains("item-price") ||
            event.target.classList.contains("item-name") ||
            event.target.classList.contains("item-quantity")
        ) {
            updateItemRow(row);
            updateItemCount();
        }

    });

    // ==========================================
    // FINANCIAL VALIDATION WARNING
    // ==========================================

    function updateFinancialWarning() {

        const subtotal = getNumber($("subtotal").value);
        const tax = getNumber($("taxAmount").value);
        const total = getNumber($("totalAmount").value);

        if (
            subtotal === null ||
            tax === null ||
            total === null
        ) {
            $("calculationWarning").classList.add("hidden");
            return;
        }

        const calculated = subtotal + tax;

        const mismatch = Math.abs(calculated - total) > 0.02;

        $("calculationWarning").classList.toggle(
            "hidden",
            !mismatch
        );

    }

    ["subtotal", "taxAmount", "totalAmount"].forEach(id => {

        $(id).addEventListener("input", updateFinancialWarning);

    });

    $("currency").addEventListener("input", () => {

        updateItemsTotal();

        document.querySelectorAll(".items-table tbody tr").forEach(row => {
            if (row.querySelector(".item-price")) {
                updateItemRow(row);
            }
        });

    });

    // ==========================================
    // VALIDATE FORM
    // ==========================================

    function validateForm() {

        const merchant = $("merchantName").value.trim();
        const category = $("category").value;

        if (!merchant) {
            throw new Error("Merchant name is required.");
        }

        if (![
            "Food", "Travel", "Shopping",
            "Office", "Healthcare", "Other"
        ].includes(category)) {
            throw new Error("Please select a valid category.");
        }

        const currency = $("currency").value.trim().toUpperCase();

        if (currency && !/^[A-Z]{3}$/.test(currency)) {
            throw new Error(
                "Currency must be a 3-letter code, such as INR or USD."
            );
        }

        const subtotal = getNumber($("subtotal").value);
        const tax = getNumber($("taxAmount").value);
        const total = getNumber($("totalAmount").value);

        for (const [name, value] of [
            ["Subtotal", subtotal],
            ["Tax amount", tax],
            ["Total amount", total]
        ]) {
            if (value !== null && value < 0) {
                throw new Error(`${name} cannot be negative.`);
            }
        }

        const items = getItemsFromForm();

        for (const item of items) {

            if (!item.item_name) {
                throw new Error("Every item needs a name.");
            }

            if (
                !Number.isFinite(item.quantity) ||
                item.quantity <= 0
            ) {
                throw new Error(
                    `Enter a valid quantity for ${item.item_name}.`
                );
            }

            if (
                !Number.isFinite(item.price) ||
                item.price < 0
            ) {
                throw new Error(
                    `Enter a valid amount for ${item.item_name}.`
                );
            }

        }

        return {
            merchant_name: merchant,

            transaction_date:
                $("transactionDate").value || null,

            category,

            currency: currency || null,

            payment_method:
                $("paymentMethod").value.trim() || null,

            subtotal,
            tax_amount: tax,
            total_amount: total,

            items
        };

    }

    // ==========================================
    // SAVE RECEIPT
    // ==========================================

    async function saveReceipt() {

        try {

            const payload = validateForm();

            saveButtons.forEach(button => {
                button.disabled = true;
                button.dataset.originalText = button.innerHTML;
                button.textContent = "Saving...";
            });

            const response = await fetch(API_URL, {

                method: "PUT",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(payload)

            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.error || "Unable to save receipt."
                );
            }

            showToast("Receipt updated successfully!");

            await loadReceipt();

        } catch (error) {

            console.error("Receipt save error:", error);

            showToast(error.message, "error");

        } finally {

            saveButtons.forEach(button => {
                button.disabled = false;

                if (button.dataset.originalText) {
                    button.innerHTML = button.dataset.originalText;
                    delete button.dataset.originalText;
                }
            });

            refreshIcons();

        }

    }

    saveButtons.forEach(button => {
        button.addEventListener("click", saveReceipt);
    });

    // ==========================================
    // INITIALIZE
    // ==========================================

    if (!receiptId) {
        showError("Receipt ID is missing.");
        return;
    }

    loadReceipt();

});
