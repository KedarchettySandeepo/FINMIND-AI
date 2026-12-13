
document.addEventListener("DOMContentLoaded", () => {

    const STORAGE_KEY = "finmind_settings_v1";

    const defaults = {
        displayName: "",
        preferredCurrency: "INR",
        defaultAnalyticsPeriod: "30"
    };

    const displayName = document.getElementById("displayName");
    const preferredCurrency = document.getElementById("preferredCurrency");
    const defaultAnalyticsPeriod = document.getElementById("defaultAnalyticsPeriod");

    const status = document.getElementById("settingsStatus");
    const saveBtn = document.getElementById("saveSettingsBtn");
    const resetBtn = document.getElementById("resetSettingsBtn");
    const checkBtn = document.getElementById("checkSystemBtn");

    const apiStatus = document.getElementById("apiStatus");
    const anomalyStatus = document.getElementById("anomalyStatus");
    const analyticsStatus = document.getElementById("analyticsStatus");

    function showStatus(message, type = "") {
        status.textContent = message;
        status.className = "settings-status";

        if (type) {
            status.classList.add(type);
        }
    }

    function applySettings(settings) {
        displayName.value = settings.displayName ?? "";
        preferredCurrency.value = "INR";

        const period = String(settings.defaultAnalyticsPeriod ?? "30");

        defaultAnalyticsPeriod.value =
            ["7", "30", "all"].includes(period) ? period : "30";
    }

    function loadSettings() {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);

            if (!stored) {
                applySettings(defaults);
                return;
            }

            const parsed = JSON.parse(stored);

            if (!parsed || typeof parsed !== "object") {
                throw new Error("Invalid saved preferences");
            }

            applySettings({
                ...defaults,
                ...parsed
            });

        } catch (error) {
            console.error("Settings load error:", error);
            applySettings(defaults);
            showStatus("Could not load saved preferences.", "error");
        }
    }

    saveBtn.addEventListener("click", () => {
        const settings = {
            displayName: displayName.value.trim(),
            preferredCurrency: "INR",
            defaultAnalyticsPeriod: defaultAnalyticsPeriod.value
        };

        try {
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(settings)
            );

            showStatus(
                "Preferences saved in this browser.",
                "success"
            );

        } catch (error) {
            console.error("Settings save error:", error);
            showStatus("Unable to save preferences.", "error");
        }
    });

    resetBtn.addEventListener("click", () => {
        if (!confirm("Reset your local preferences?")) {
            return;
        }

        try {
            localStorage.removeItem(STORAGE_KEY);
            applySettings(defaults);

            showStatus(
                "Preferences reset successfully.",
                "success"
            );

        } catch (error) {
            console.error("Settings reset error:", error);
            showStatus("Unable to reset preferences.", "error");
        }
    });

    async function checkEndpoint(url, output, validate) {
        output.textContent = "Checking...";

        try {
            const controller = new AbortController();

            const timeout = setTimeout(() => {
                controller.abort();
            }, 8000);

            try {
                const response = await fetch(url, {
                    method: "GET",
                    cache: "no-store",
                    signal: controller.signal
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                const data = await response.json();

                if (!validate(data)) {
                    throw new Error("Unexpected API response");
                }

                output.textContent = "● Operational";
                output.style.color = "#6ee7b7";

                return true;

            } finally {
                clearTimeout(timeout);
            }

        } catch (error) {
            console.error(`Health check failed: ${url}`, error);

            output.textContent = "● Unavailable";
            output.style.color = "#fda4af";

            return false;
        }
    }

    async function checkSystem() {
        checkBtn.disabled = true;
        checkBtn.textContent = "Checking...";

        try {
            const results = await Promise.all([
                checkEndpoint(
                    "/api/health",
                    apiStatus,
                    data => data && data.success !== false
                ),
                checkEndpoint(
                    "/api/anomalies/health",
                    anomalyStatus,
                    data => data && data.success === true
                ),
                checkEndpoint(
                    "/api/analytics?period=all",
                    analyticsStatus,
                    data => data && data.success === true
                )
            ]);

            const operational = results.filter(Boolean).length;

            showStatus(
                `${operational} of 3 API checks passed.`,
                operational === 3 ? "success" : "error"
            );

        } finally {
            checkBtn.disabled = false;
            checkBtn.textContent = "↻ Check System Status";
        }
    }

    checkBtn.addEventListener("click", checkSystem);

    loadSettings();
    checkSystem();
});
