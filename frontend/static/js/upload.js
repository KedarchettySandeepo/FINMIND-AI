
document.addEventListener("DOMContentLoaded", () => {

    // ==========================================
    // 1. ELEMENT REFERENCES
    // ==========================================

    const dropZone = document.getElementById("dropZone");
    const receiptInput = document.getElementById("receiptInput");

    const previewSection = document.getElementById("previewSection");
    const receiptPreview = document.getElementById("receiptPreview");
    const selectedFilename = document.getElementById("selectedFilename");

    const analyzeBtn = document.getElementById("analyzeBtn");
    const uploadStatus = document.getElementById("uploadStatus");

    const resultSection = document.getElementById("resultSection");
    const itemsContainer = document.getElementById("itemsContainer");
    const warningsContainer = document.getElementById("warningsContainer");

    const addItemBtn = document.getElementById("addItemBtn");
    const confirmSaveBtn = document.getElementById("confirmSaveBtn");
    const cancelReviewBtn = document.getElementById("cancelReviewBtn");

    const successSection = document.getElementById("successSection");
    const successMessage = document.getElementById("successMessage");
    const uploadAnotherBtn = document.getElementById("uploadAnotherBtn");

    // ==========================================
    // 2. CONFIGURATION
    // ==========================================

    const MAX_FILE_SIZE = 10 * 1024 * 1024;

    const ALLOWED_TYPES = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    const ALLOWED_CATEGORIES = [
        "Food",
        "Travel",
        "Shopping",
        "Office",
        "Healthcare",
        "Other"
    ];

    let selectedFile = null;
    let previewUrl = null;
    let uploadToken = null;

    let isBusy = false;
    let isSaved = false;

    // ==========================================
    // 3. SAFETY CHECK
    // ==========================================

    const requiredElements = [
        dropZone,
        receiptInput,
        previewSection,
        receiptPreview,
        analyzeBtn,
        uploadStatus,
        resultSection,
        itemsContainer,
        addItemBtn,
        confirmSaveBtn,
        cancelReviewBtn,
        successSection,
        uploadAnotherBtn
    ];

    if (requiredElements.some(element => !element)) {
        console.error(
            "FINMIND AI: Required upload HTML elements are missing."
        );
        return;
    }

    // ==========================================
    // 4. FILE SELECTION
    // ==========================================

    dropZone.addEventListener("click", () => {
        if (!isBusy && !isSaved) {
            receiptInput.click();
        }
    });

    receiptInput.addEventListener("change", event => {
        const file = event.target.files[0];
        handleFile(file);
    });

    // ==========================================
    // 5. DRAG AND DROP
    // ==========================================

    dropZone.addEventListener("dragover", event => {
        event.preventDefault();

        if (!isBusy && !isSaved) {
            dropZone.classList.add("drag-over");
        }
    });

    dropZone.addEventListener("dragleave", () => {
        dropZone.classList.remove("drag-over");
    });

    dropZone.addEventListener("drop", event => {
        event.preventDefault();

        dropZone.classList.remove("drag-over");

        if (isBusy || isSaved) return;

        const file = event.dataTransfer.files[0];
        handleFile(file);
    });

    // ==========================================
    // 6. FILE VALIDATION AND PREVIEW
    // ==========================================

    function handleFile(file) {

        if (!file) return;

        if (isBusy) return;

        if (!ALLOWED_TYPES.includes(file.type)) {
            showStatus(
                "Invalid file. Upload JPG, PNG or WEBP.",
                "error"
            );
            return;
        }

        if (file.size === 0) {
            showStatus(
                "The selected file is empty.",
                "error"
            );
            return;
        }

        if (file.size > MAX_FILE_SIZE) {
            showStatus(
                "File size exceeds the 10 MB limit.",
                "error"
            );
            return;
        }

        // Clear any previous review.
        uploadToken = null;
        isSaved = false;

        resultSection.hidden = true;
        successSection.hidden = true;

        // Release previous image preview.
        releasePreview();

        selectedFile = file;
        previewUrl = URL.createObjectURL(file);

        receiptPreview.src = previewUrl;

        selectedFilename.textContent = file.name;

        previewSection.hidden = false;

        analyzeBtn.hidden = false;
        analyzeBtn.disabled = false;

        analyzeBtn.textContent = "Analyze with Gemini AI";

        showStatus("", "success");

    }

    // ==========================================
    // 7. ANALYZE RECEIPT WITH GEMINI
    // ==========================================

    analyzeBtn.addEventListener("click", async () => {

        if (isBusy || isSaved) return;

        if (!selectedFile) {
            showStatus(
                "Please select a receipt first.",
                "error"
            );
            return;
        }

        const formData = new FormData();

        formData.append("receipt", selectedFile);

        setBusy(true, "analyze");

        showStatus(
            "Analyzing receipt with Gemini AI...",
            "loading"
        );

        try {

            const response = await fetch(
                "/api/receipts/analyze",
                {
                    method: "POST",
                    body: formData
                }
            );

            const result = await parseResponse(response);

            if (!response.ok || !result.success) {

                throw new Error(
                    result.error ||
                    result.message ||
                    "Receipt analysis failed."
                );
            }

            if (!result.upload_token) {
                throw new Error(
                    "Upload token was not returned by the server."
                );
            }

            if (
                !result.extracted_data ||
                typeof result.extracted_data !== "object"
            ) {
                throw new Error(
                    "Gemini did not return valid receipt information."
                );
            }

            uploadToken = result.upload_token;

            displayResults(result.extracted_data);

            resultSection.hidden = false;
            successSection.hidden = true;

            showStatus(
                "Analysis completed. Review the details before saving.",
                "success"
            );

            resultSection.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

            console.log(
                "FINMIND AI analysis:",
                result
            );

        } catch (error) {

            console.error(
                "Receipt analysis error:",
                error
            );

            showStatus(
                error.message || "Unable to analyze receipt.",
                "error"
            );

        } finally {

            setBusy(false);

        }

    });

    // ==========================================
    // 8. DISPLAY EXTRACTED RECEIPT INFORMATION
    // ==========================================

    function displayResults(data) {

        setValue("merchantName", data.merchant_name);

        setValue(
            "transactionDate",
            formatDate(data.transaction_date)
        );

        setValue(
            "category",
            normalizeCategory(data.category)
        );

        setValue(
            "currency",
            String(data.currency || "INR").toUpperCase()
        );

        setValue("subtotal", data.subtotal);
        setValue("taxAmount", data.tax_amount);
        setValue("totalAmount", data.total_amount);

        setValue(
            "paymentMethod",
            data.payment_method
        );

        displayItems(
            data.items || []
        );

        displayWarnings(
            data.warnings || []
        );

    }

    // ==========================================
    // 9. SAFE INPUT VALUE ASSIGNMENT
    // ==========================================

    function setValue(id, value) {

        const element = document.getElementById(id);

        if (!element) return;

        element.value = value ?? "";

    }

    // ==========================================
    // 10. DATE NORMALIZATION
    // ==========================================

    function formatDate(value) {

        if (!value) return "";

        const dateString = String(value).trim();

        // Already ISO format.
        let match = dateString.match(
            /^(\d{4})-(\d{2})-(\d{2})/
        );

        if (match) {
            return `${match[1]}-${match[2]}-${match[3]}`;
        }

        // DD-MM-YYYY
        match = dateString.match(
            /^(\d{2})-(\d{2})-(\d{4})$/
        );

        if (match) {
            return `${match[3]}-${match[2]}-${match[1]}`;
        }

        // DD/MM/YYYY
        match = dateString.match(
            /^(\d{2})\/(\d{2})\/(\d{4})$/
        );

        if (match) {
            return `${match[3]}-${match[2]}-${match[1]}`;
        }

        return "";

    }

    // ==========================================
    // 11. CATEGORY NORMALIZATION
    // ==========================================

    function normalizeCategory(category) {

        if (!category) return "Other";

        const normalized = String(category).trim();

        const match = ALLOWED_CATEGORIES.find(
            item => item.toLowerCase() === normalized.toLowerCase()
        );

        return match || "Other";

    }

    // ==========================================
    // 12. DISPLAY EDITABLE RECEIPT ITEMS
    // ==========================================

    function displayItems(items) {

        itemsContainer.replaceChildren();

        if (!Array.isArray(items) || items.length === 0) {

            const message = document.createElement("p");

            message.textContent =
                "No individual items were detected. You can add them manually.";

            itemsContainer.appendChild(message);

            return;
        }

        items.forEach(item => {

            createItemRow(
                item.name || "",
                item.quantity ?? 1,
                item.price ?? 0
            );

        });

    }

    // ==========================================
    // 13. CREATE EDITABLE ITEM ROW
    // ==========================================

    function createItemRow(
        itemName = "",
        quantity = 1,
        price = 0
    ) {

        const row = document.createElement("div");

        row.className = "receipt-item-row";

        // Item name.
        const nameInput = document.createElement("input");

        nameInput.type = "text";
        nameInput.className = "item-name";
        nameInput.placeholder = "Item name";
        nameInput.value = itemName;
        nameInput.maxLength = 255;
        nameInput.setAttribute("aria-label", "Item name");

        // Quantity.
        const quantityInput = document.createElement("input");

        quantityInput.type = "number";
        quantityInput.className = "item-quantity";
        quantityInput.placeholder = "Quantity";
        quantityInput.min = "0.01";
        quantityInput.step = "any";
        quantityInput.value = quantity;

        quantityInput.setAttribute("aria-label", "Item quantity");

        // Price.
        const priceInput = document.createElement("input");

        priceInput.type = "number";
        priceInput.className = "item-price";
        priceInput.placeholder = "Line amount";
        priceInput.min = "0";
        priceInput.step = "0.01";
        priceInput.value = price;

        priceInput.setAttribute(
            "aria-label",
            "Item line amount"
        );

        // Remove button.
        const removeButton = document.createElement("button");

        removeButton.type = "button";
        removeButton.className = "remove-item-btn";
        removeButton.textContent = "Remove";

        removeButton.addEventListener("click", () => {

            if (!isBusy) {
                row.remove();
            }

        });

        row.append(
            nameInput,
            quantityInput,
            priceInput,
            removeButton
        );

        itemsContainer.appendChild(row);

    }

    // ==========================================
    // 14. ADD NEW ITEM
    // ==========================================

    addItemBtn.addEventListener("click", () => {

        if (isBusy || isSaved) return;

        createItemRow("", 1, 0);

        const inputs = itemsContainer.querySelectorAll(
            ".item-name"
        );

        if (inputs.length > 0) {
            inputs[inputs.length - 1].focus();
        }

    });

    // ==========================================
    // 15. DISPLAY AI WARNINGS
    // ==========================================

    function displayWarnings(warnings) {

        warningsContainer.replaceChildren();

        if (!Array.isArray(warnings)) return;

        warnings.forEach(warning => {

            const message = document.createElement("p");

            message.className = "receipt-warning";
            message.textContent = String(warning);

            warningsContainer.appendChild(message);

        });

    }

    // ==========================================
    // 16. COLLECT REVIEWED RECEIPT DATA
    // ==========================================

    function collectReceiptData() {

        const merchantName =
            document.getElementById("merchantName").value.trim();

        const transactionDate =
            document.getElementById("transactionDate").value;

        const category =
            document.getElementById("category").value;

        const currency =
            document.getElementById("currency").value.trim().toUpperCase();

        const subtotal = readAmount("subtotal");
        const taxAmount = readAmount("taxAmount");
        const totalAmount = readAmount("totalAmount");

        const paymentMethod =
            document.getElementById("paymentMethod").value.trim();

        const items = [];

        const rows = itemsContainer.querySelectorAll(
            ".receipt-item-row"
        );

        rows.forEach(row => {

            const name = row.querySelector(".item-name").value.trim();

            const quantity = Number(
                row.querySelector(".item-quantity").value
            );

            const price = Number(
                row.querySelector(".item-price").value
            );

            items.push({
                name,
                quantity,
                price
            });

        });

        return {
            merchant_name: merchantName,
            transaction_date: transactionDate || null,
            category,
            currency,
            subtotal,
            tax_amount: taxAmount,
            total_amount: totalAmount,
            payment_method: paymentMethod || null,
            items
        };

    }

    // ==========================================
    // 17. READ FINANCIAL AMOUNTS
    // ==========================================

    function readAmount(id) {

        const element = document.getElementById(id);

        if (!element || element.value.trim() === "") {
            return null;
        }

        const value = Number(element.value);

        if (!Number.isFinite(value) || value < 0) {
            throw new Error(
                `Please enter a valid ${id.replace(/([A-Z])/g, " $1").toLowerCase()}.`
            );
        }

        return value;

    }

    // ==========================================
    // 18. VALIDATE REVIEWED INFORMATION
    // ==========================================

    function validateReceipt(data) {

        if (!data.merchant_name) {
            throw new Error("Merchant name is required.");
        }

        if (data.merchant_name.length > 255) {
            throw new Error("Merchant name is too long.");
        }

        if (
            data.currency.length !== 3 ||
            !/^[A-Z]{3}$/.test(data.currency)
        ) {
            throw new Error(
                "Enter a valid three-letter currency code."
            );
        }

        if (!ALLOWED_CATEGORIES.includes(data.category)) {
            throw new Error("Please select a valid category.");
        }

        if (
            data.transaction_date &&
            !isValidDate(data.transaction_date)
        ) {
            throw new Error("Please enter a valid transaction date.");
        }

        if (data.total_amount === null) {
            throw new Error("Total amount is required.");
        }

        if (data.subtotal === null) {
            throw new Error("Subtotal is required.");
        }

        if (data.tax_amount === null) {
            throw new Error("Tax amount is required.");
        }

        data.items.forEach((item, index) => {

            if (!item.name) {
                throw new Error(
                    `Please enter the name of item ${index + 1}.`
                );
            }

            if (
                !Number.isFinite(item.quantity) ||
                item.quantity <= 0
            ) {
                throw new Error(
                    `Invalid quantity for item ${index + 1}.`
                );
            }

            if (
                !Number.isFinite(item.price) ||
                item.price < 0
            ) {
                throw new Error(
                    `Invalid price for item ${index + 1}.`
                );
            }

        });

        // Check whether item line amounts match subtotal.
        const itemTotal = data.items.reduce(
            (sum, item) => sum + item.price,
            0
        );

        if (data.items.length > 0) {

            const difference = Math.abs(
                itemTotal - data.subtotal
            );

            if (difference > 0.02) {

                const proceed = window.confirm(
                    `Warning: Item amounts total ${itemTotal.toFixed(2)}, ` +
                    `but the receipt subtotal is ${data.subtotal.toFixed(2)}.\n\n` +
                    "There may be discounts or missing items. Do you want to continue?"
                );

                if (!proceed) {
                    throw new Error(
                        "Please review the item amounts before saving."
                    );
                }

            }

        }

        // Check subtotal + tax against total.
        const expectedTotal =
            data.subtotal + data.tax_amount;

        if (Math.abs(expectedTotal - data.total_amount) > 0.02) {

            const proceed = window.confirm(
                `Warning: Subtotal + tax is ${expectedTotal.toFixed(2)}, ` +
                `but total amount is ${data.total_amount.toFixed(2)}.\n\n` +
                "Check the receipt for discounts or other adjustments. Continue?"
            );

            if (!proceed) {
                throw new Error(
                    "Please review the receipt totals before saving."
                );
            }

        }

    }

    // ==========================================
    // 19. VALIDATE ISO DATE
    // ==========================================

    function isValidDate(value) {

        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
            return false;
        }

        const [year, month, day] = value.split("-").map(Number);

        const date = new Date(
            Date.UTC(year, month - 1, day)
        );

        return (
            date.getUTCFullYear() === year &&
            date.getUTCMonth() === month - 1 &&
            date.getUTCDate() === day
        );

    }

    // ==========================================
    // 20. CONFIRM AND SAVE RECEIPT
    // ==========================================

    confirmSaveBtn.addEventListener("click", async () => {

        if (isBusy || isSaved) return;

        if (!uploadToken) {
            showStatus(
                "Please analyze a receipt before saving.",
                "error"
            );
            return;
        }

        let receiptData;

        try {

            receiptData = collectReceiptData();

            validateReceipt(receiptData);

        } catch (error) {

            showStatus(error.message, "error");

            return;

        }

        const confirmed = window.confirm(
            "Save this reviewed receipt to FINMIND AI?"
        );

        if (!confirmed) return;

        setBusy(true, "save");

        showStatus(
            "Saving receipt...",
            "loading"
        );

        try {

            const response = await fetch(
                "/api/receipts/confirm",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        upload_token: uploadToken,
                        extracted_data: receiptData
                    })
                }
            );

            const result = await parseResponse(response);

            if (!response.ok || !result.success) {

                throw new Error(
                    result.error ||
                    result.message ||
                    "Could not save receipt."
                );

            }

            // Receipt has been saved.
            isSaved = true;
            uploadToken = null;

            // Hide Analyze button after saving.
            analyzeBtn.hidden = true;

            // Clear the duplicate status message.
            showStatus("", "success");

            // Hide review form.
            resultSection.hidden = true;

            // Display success only once.
            successSection.hidden = false;

            if (successMessage) {

                const receiptId = result.receipt_id || "";

                successMessage.textContent = receiptId
                    ? `Receipt saved successfully. Receipt ID: ${receiptId}`
                    : "Receipt saved successfully.";

            }

            successSection.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });

            console.log(
                "FINMIND AI saved receipt:",
                result
            );

        } catch (error) {

            console.error(
                "Receipt save error:",
                error
            );

            showStatus(
                error.message || "Unable to save receipt.",
                "error"
            );

        } finally {

            setBusy(false);

        }

    });

    // ==========================================
    // 21. CANCEL REVIEW
    // ==========================================

    cancelReviewBtn.addEventListener("click", () => {

        if (isBusy) return;

        const confirmed = window.confirm(
            "Cancel this receipt review and choose another receipt?"
        );

        if (!confirmed) return;

        resetUpload();

    });

    // ==========================================
    // 22. UPLOAD ANOTHER RECEIPT
    // ==========================================

    uploadAnotherBtn.addEventListener("click", () => {

        if (isBusy) return;

        resetUpload();

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });

    });

    // ==========================================
    // 23. RESET UPLOAD PAGE
    // ==========================================

    function resetUpload() {

        selectedFile = null;
        uploadToken = null;
        isSaved = false;

        releasePreview();

        receiptInput.value = "";

        selectedFilename.textContent = "";

        receiptPreview.removeAttribute("src");

        previewSection.hidden = true;
        resultSection.hidden = true;
        successSection.hidden = true;

        analyzeBtn.hidden = false;
        analyzeBtn.disabled = false;

        analyzeBtn.textContent = "Analyze with Gemini AI";

        itemsContainer.replaceChildren();
        warningsContainer.replaceChildren();

        clearReviewFields();

        showStatus("", "success");

    }

    // ==========================================
    // 24. CLEAR REVIEW FIELDS
    // ==========================================

    function clearReviewFields() {

        const fields = [
            "merchantName",
            "transactionDate",
            "currency",
            "subtotal",
            "taxAmount",
            "totalAmount",
            "paymentMethod"
        ];

        fields.forEach(id => setValue(id, ""));

        setValue("category", "Other");

    }

    // ==========================================
    // 25. LOADING STATE
    // ==========================================

    function setBusy(busy, action = "") {

        isBusy = busy;

        analyzeBtn.disabled = busy;
        confirmSaveBtn.disabled = busy;
        cancelReviewBtn.disabled = busy;
        addItemBtn.disabled = busy;

        if (dropZone) {
            dropZone.style.pointerEvents =
                busy || isSaved ? "none" : "auto";
        }

        if (busy && action === "analyze") {

            analyzeBtn.textContent =
                "Analyzing with Gemini AI...";

        } else if (busy && action === "save") {

            confirmSaveBtn.textContent =
                "Saving Receipt...";

        } else {

            analyzeBtn.textContent =
                "Analyze with Gemini AI";

            confirmSaveBtn.textContent =
                "Confirm & Save Receipt";

        }

    }

    // ==========================================
    // 26. API RESPONSE HANDLING
    // ==========================================

    async function parseResponse(response) {

        const text = await response.text();

        let result;

        try {

            result = JSON.parse(text);

        } catch (error) {

            console.error(
                "Invalid API response:",
                text
            );

            throw new Error(
                "The server returned an invalid response. Please try again."
            );

        }

        if (!result || typeof result !== "object") {
            throw new Error("Invalid server response.");
        }

        return result;

    }

    // ==========================================
    // 27. STATUS MESSAGES
    // ==========================================

    function showStatus(message, type = "loading") {

        uploadStatus.textContent = message;

        const colors = {
            success: "#34d399",
            error: "#fb7185",
            loading: "#a78bfa"
        };

        uploadStatus.style.color =
            colors[type] || colors.loading;

    }

    // ==========================================
    // 28. IMAGE PREVIEW CLEANUP
    // ==========================================

    function releasePreview() {

        if (previewUrl) {

            URL.revokeObjectURL(previewUrl);

            previewUrl = null;

        }

    }

    // ==========================================
    // 29. CLEANUP ON PAGE EXIT
    // ==========================================

    window.addEventListener("beforeunload", () => {

        releasePreview();

    });

    // ==========================================
    // 30. INITIAL PAGE STATE
    // ==========================================

    resultSection.hidden = true;
    successSection.hidden = true;
    previewSection.hidden = true;

    analyzeBtn.hidden = false;

    showStatus("", "success");

    console.log(
        "FINMIND AI Upload System Initialized."
    );

});
