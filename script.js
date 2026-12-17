
/* =====================================
   QR GENERATOR - SUPABASE INTEGRATION
===================================== */

const $ = (id) => document.getElementById(id);

const qrType = $("qrType");
const qrcode = $("qrcode");

let currentUser = null;
let currentQR = null;
let generatedCount = 0;
let html5QrCode = null;
let isScanning = false;


/* =====================================
   GENERAL FUNCTIONS
===================================== */

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function showMessage(element, message) {
    if (element) {
        element.textContent = message;
    }
}

function updateStats() {
    $("totalGenerated").textContent = generatedCount;
}


/* =====================================
   AUTHENTICATION
===================================== */

$("showLogin").addEventListener("click", () => {
    $("loginForm").hidden = false;
    $("registerForm").hidden = true;

    $("showLogin").classList.add("active");
    $("showRegister").classList.remove("active");

    showMessage($("authMessage"), "");
});

$("showRegister").addEventListener("click", () => {
    $("loginForm").hidden = true;
    $("registerForm").hidden = false;

    $("showRegister").classList.add("active");
    $("showLogin").classList.remove("active");

    showMessage($("authMessage"), "");
});


/* REGISTER */

$("registerForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    const name = $("registerName").value.trim();
    const email = $("registerEmail").value.trim();
    const password = $("registerPassword").value;

    if (!name || !email || password.length < 8) {
        showMessage(
            $("authMessage"),
            "Enter your name, email and a password of at least 8 characters."
        );
        return;
    }

    const button = $("registerBtn");

    button.disabled = true;
    button.textContent = "Creating account...";

    try {
        const { data, error } = await supabaseClient.auth.signUp({
            email: email,
            password: password,
            options: {
                data: {
                    full_name: name
                }
            }
        });

        if (error) throw error;

        if (data.session) {
            showMessage(
                $("authMessage"),
                "Account created successfully!"
            );
        } else {
            showMessage(
                $("authMessage"),
                "Registration successful! Check your email to confirm your account before logging in."
            );
        }

        $("registerForm").reset();

    } catch (error) {
        showMessage($("authMessage"), error.message);
    } finally {
        button.disabled = false;
        button.textContent = "Create Account";
    }
});


/* LOGIN */

$("loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = $("loginEmail").value.trim();
    const password = $("loginPassword").value;

    const button = $("loginBtn");

    button.disabled = true;
    button.textContent = "Logging in...";

    try {
        const { error } = await supabaseClient.auth.signInWithPassword({
            email: email,
            password: password
        });

        if (error) throw error;

        $("loginForm").reset();

        showMessage($("authMessage"), "Login successful!");

    } catch (error) {
        showMessage($("authMessage"), error.message);
    } finally {
        button.disabled = false;
        button.textContent = "Login";
    }
});


/* LOGOUT */

$("logoutBtn").addEventListener("click", async () => {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        alert(error.message);
    }
});


/* CHECK CURRENT USER */

async function checkUser() {
    const { data, error } = await supabaseClient.auth.getSession();

    if (error) {
        console.error(error.message);
        return;
    }

    currentUser = data.session ? data.session.user : null;

    updateUserInterface();
}

function updateUserInterface() {
    const authSection = $("authSection");
    const dashboard = $("userDashboard");
    const logoutButton = $("logoutBtn");
    const userEmail = $("userEmail");

    if (currentUser) {
        authSection.hidden = true;
        dashboard.hidden = false;
        logoutButton.hidden = false;

        userEmail.textContent = currentUser.email;

        const name =
            currentUser.user_metadata?.full_name ||
            currentUser.email.split("@")[0];

        $("dashboardName").textContent = name;

        loadHistory();

    } else {
        authSection.hidden = false;
        dashboard.hidden = true;
        logoutButton.hidden = true;

        userEmail.textContent = "";

        $("historyList").innerHTML =
            "<div class='empty-history'>Log in to view your saved QR codes.</div>";

        $("totalSaved").textContent = "0";
    }
}

supabaseClient.auth.onAuthStateChange((event, session) => {
    currentUser = session ? session.user : null;

    updateUserInterface();
});


/* =====================================
   QR CODE INPUT FIELDS
===================================== */

function showFields() {
    const type = qrType.value;

    const fields = {
        url: `
            <label for="qrInput">Website URL</label>
            <input type="text" id="qrInput"
                placeholder="https://example.com">
        `,

        text: `
            <label for="qrInput">Your Text</label>
            <textarea id="qrInput"
                placeholder="Enter your text"></textarea>
        `,

        phone: `
            <label for="qrInput">Phone Number</label>
            <input type="tel" id="qrInput"
                placeholder="+254700000000">
        `,

        email: `
            <label for="qrInput">Email Address</label>
            <input type="email" id="qrInput"
                placeholder="example@email.com">

            <label for="emailSubject">Email Subject</label>
            <input type="text" id="emailSubject"
                placeholder="Enter email subject">
        `,

        wifi: `
            <label for="qrInput">Wi-Fi Network Name</label>
            <input type="text" id="qrInput"
                placeholder="Wi-Fi name">

            <label for="wifiPassword">Wi-Fi Password</label>
            <input type="password" id="wifiPassword"
                placeholder="Wi-Fi password">
        `
    };

    $("dynamicFields").innerHTML = fields[type];
}

qrType.addEventListener("change", showFields);

showFields();


/* =====================================
   GET QR CONTENT
===================================== */

function getQRContent() {
    const type = qrType.value;

    const value = $("qrInput").value.trim();

    if (!value) return "";

    if (type === "url") {
        let url = value;

        if (!/^https?:\/\//i.test(url)) {
            url = "https://" + url;
        }

        try {
            const parsed = new URL(url);

            if (!["http:", "https:"].includes(parsed.protocol)) {
                return "";
            }

            return url;
        } catch {
            return "";
        }
    }

    if (type === "phone") {
        return "tel:" + value;
    }

    if (type === "email") {
        return "mailto:" + value +
            "?subject=" +
            encodeURIComponent($("emailSubject").value.trim());
    }

    if (type === "wifi") {
        const password = $("wifiPassword").value;

        const escapeWifi = text =>
            text.replace(/([\\;,:"])/g, "\\$1");

        return "WIFI:T:WPA;S:" +
            escapeWifi(value) +
            ";P:" +
            escapeWifi(password) +
            ";;";
    }

    return value;
}


/* =====================================
   GENERATE QR CODE
===================================== */

function createQR(content) {
    qrcode.innerHTML = "";

    new QRCode(qrcode, {
        text: content,
        width: Number($("qrSize").value),
        height: Number($("qrSize").value),
        colorDark: $("qrColor").value,
        colorLight: $("bgColor").value,
        correctLevel: QRCode.CorrectLevel.H
    });
}


/* ADD LOGO TO QR CODE */

async function createFinalImage() {
    const qrCanvas = qrcode.querySelector("canvas");

    if (!qrCanvas) {
        alert("Please generate a QR code first.");
        return null;
    }

    const output = document.createElement("canvas");
    const context = output.getContext("2d");

    output.width = qrCanvas.width;
    output.height = qrCanvas.height;

    context.drawImage(qrCanvas, 0, 0);

    const logoFile = $("logoUpload").files[0];

    if (!logoFile) return output;

    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = event => {
            const logo = new Image();

            logo.onload = () => {
                const logoSize = output.width * 0.2;

                const x = (output.width - logoSize) / 2;
                const y = (output.height - logoSize) / 2;

                context.fillStyle = "#ffffff";

                context.fillRect(
                    x - 5,
                    y - 5,
                    logoSize + 10,
                    logoSize + 10
                );

                context.drawImage(
                    logo,
                    x,
                    y,
                    logoSize,
                    logoSize
                );

                resolve(output);
            };

            logo.onerror = reject;
            logo.src = event.target.result;
        };

        reader.onerror = reject;
        reader.readAsDataURL(logoFile);
    });
}


/* GENERATE BUTTON */

async function generateQR() {
    const content = getQRContent();

    if (!content) {
        alert("Please enter valid information.");
        return;
    }

    try {
        createQR(content);

        const canvas = await createFinalImage();

        if (!canvas) return;

        qrcode.innerHTML = "";
        qrcode.appendChild(canvas);

        currentQR = {
            name: $("qrName").value.trim() || "My QR Code",
            type: qrType.value,
            content: content
        };

        generatedCount++;

        updateStats();

        $("previewName").textContent = currentQR.name;

        $("downloadBtn").disabled = false;
        $("copyBtn").disabled = false;
        $("saveBtn").disabled = false;

        showMessage($("message"), "QR code generated successfully!");

    } catch (error) {
        console.error(error);
        alert("Could not generate QR code.");
    }
}

$("generateBtn").addEventListener("click", generateQR);


/* REMOVE LOGO */

$("removeLogo").addEventListener("click", () => {
    $("logoUpload").value = "";

    if (currentQR) {
        createQR(currentQR.content);
    }
});


/* =====================================
   DOWNLOAD QR CODE
===================================== */

async function downloadQR() {
    const canvas = await createFinalImage();

    if (!canvas) return;

    const link = document.createElement("a");

    link.download =
        (currentQR?.name || "qr-code") + ".png";

    link.href = canvas.toDataURL("image/png");

    link.click();
}

$("downloadBtn").addEventListener("click", downloadQR);


/* =====================================
   COPY QR CODE
===================================== */

async function copyQR() {
    const canvas = await createFinalImage();

    if (!canvas) return;

    if (!navigator.clipboard || !window.ClipboardItem) {
        alert("Image copying is not supported here. Download instead.");
        return;
    }

    try {
        const blob = await new Promise(resolve =>
            canvas.toBlob(resolve, "image/png")
        );

        await navigator.clipboard.write([
            new ClipboardItem({ "image/png": blob })
        ]);

        alert("QR code copied!");

    } catch (error) {
        alert("Could not copy the QR code.");
    }
}

$("copyBtn").addEventListener("click", copyQR);


/* =====================================
   SAVE QR CODE ONLINE
===================================== */

async function saveQR() {
    if (!currentUser) {
        alert("Please log in before saving QR codes.");
        return;
    }

    if (!currentQR) {
        alert("Generate a QR code first.");
        return;
    }

    if (currentQR.type === "wifi") {
        alert("Wi-Fi QR codes are not saved online because they contain network passwords.");
        return;
    }

    const button = $("saveBtn");

    button.disabled = true;
    button.textContent = "Saving...";

    try {
        const { error } = await supabaseClient
            .from("qr_history")
            .insert({
                user_id: currentUser.id,
                qr_name: currentQR.name,
                qr_content: currentQR.content,
                qr_type: currentQR.type
            });

        if (error) throw error;

        alert("QR code saved to your online history!");

        await loadHistory();

    } catch (error) {
        console.error(error);
        alert("Could not save QR code: " + error.message);

    } finally {
        button.disabled = false;
        button.textContent = "Save to Online History";
    }
}

$("saveBtn").addEventListener("click", saveQR);


/* =====================================
   LOAD PERSONAL QR HISTORY
===================================== */

async function loadHistory() {
    if (!currentUser) return;

    const container = $("historyList");

    container.innerHTML = "<p>Loading your QR history...</p>";

    try {
        const { data, error } = await supabaseClient
            .from("qr_history")
            .select("*")
            .eq("user_id", currentUser.id)
            .order("created_at", { ascending: false });

        if (error) throw error;

        $("totalSaved").textContent = data.length;

        if (data.length === 0) {
            container.innerHTML =
                "<div class='empty-history'>No saved QR codes yet.</div>";
            return;
        }

        container.innerHTML = "";

        data.forEach(item => {
            const card = document.createElement("div");

            card.className = "history-item";

            card.innerHTML = `
                <h3>${escapeHTML(item.qr_name)}</h3>
                <p>Type: ${escapeHTML(item.qr_type)}</p>
                <p>${new Date(item.created_at).toLocaleString()}</p>
                <div class="history-qr"></div>
                <button type="button" class="btn history-download">
                    Download
                </button>
                <button type="button" class="btn btn-danger history-delete">
                    Delete
                </button>
            `;

            const qrContainer = card.querySelector(".history-qr");

            new QRCode(qrContainer, {
                text: item.qr_content,
                width: 150,
                height: 150,
                correctLevel: QRCode.CorrectLevel.H
            });

            card.querySelector(".history-download")
                .addEventListener("click", () => {
                    downloadHistoryQR(item);
                });

            card.querySelector(".history-delete")
                .addEventListener("click", () => {
                    deleteHistoryQR(item.id);
                });

            container.appendChild(card);
        });

    } catch (error) {
        console.error(error);

        container.innerHTML =
            "<p>Could not load your QR history. Please try again.</p>";
    }
}


/* DOWNLOAD SAVED QR */

async function downloadHistoryQR(item) {
    const temporary = document.createElement("div");

    temporary.style.position = "absolute";
    temporary.style.left = "-9999px";

    document.body.appendChild(temporary);

    new QRCode(temporary, {
        text: item.qr_content,
        width: 300,
        height: 300,
        correctLevel: QRCode.CorrectLevel.H
    });

    await new Promise(resolve => setTimeout(resolve, 150));

    const canvas = temporary.querySelector("canvas");

    if (canvas) {
        const link = document.createElement("a");

        link.download = item.qr_name + ".png";
        link.href = canvas.toDataURL("image/png");
        link.click();
    }

    temporary.remove();
}


/* DELETE ONE QR CODE */

async function deleteHistoryQR(id) {
    if (!confirm("Delete this QR code from your history?")) return;

    try {
        const { error } = await supabaseClient
            .from("qr_history")
            .delete()
            .eq("id", id)
            .eq("user_id", currentUser.id);

        if (error) throw error;

        await loadHistory();

    } catch (error) {
        alert("Could not delete QR code: " + error.message);
    }
}


/* CLEAR ALL PERSONAL HISTORY */

$("clearHistory").addEventListener("click", async () => {
    if (!currentUser) {
        alert("Please log in first.");
        return;
    }

    if (!confirm("Delete all your saved QR codes?")) return;

    try {
        const { error } = await supabaseClient
            .from("qr_history")
            .delete()
            .eq("user_id", currentUser.id);

        if (error) throw error;

        await loadHistory();

        alert("Your QR history has been cleared.");

    } catch (error) {
        alert("Could not clear history: " + error.message);
    }
});


/* =====================================
   QR CODE SCANNER
===================================== */

function showScanResult(decodedText) {
    $("scannedText").value = decodedText;

    $("scanResult").classList.remove("hidden");

    $("copyScanned").disabled = false;

    let safeURL = false;

    try {
        const parsed = new URL(decodedText);

        safeURL = ["http:", "https:"].includes(parsed.protocol);

    } catch {
        safeURL = false;
    }

    $("openScanned").disabled = !safeURL;

    $("openScanned").dataset.url =
        safeURL ? decodedText : "";

    $("scanStatus").textContent =
        "QR code scanned successfully!";
}


/* START CAMERA */

async function startScanner() {
    if (isScanning) return;

    if (!navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia) {

        $("scanStatus").textContent =
            "Camera access requires HTTPS or localhost.";

        return;
    }

    try {
        if (!html5QrCode) {
            html5QrCode = new Html5Qrcode("reader");
        }

        $("scanStatus").textContent = "Starting camera...";

        await html5QrCode.start(
            { facingMode: "environment" },
            {
                fps: 10,
                qrbox: { width: 250, height: 250 }
            },
            decodedText => {
                showScanResult(decodedText);
                stopScanner();
            },
            () => {}
        );

        isScanning = true;

        $("startScanner").disabled = true;
        $("stopScanner").disabled = false;

        $("scanStatus").textContent =
            "Camera active. Point it at a QR code.";

    } catch (error) {
        $("scanStatus").textContent =
            "Could not start camera. Check permissions and try again.";
    }
}


/* STOP CAMERA */

async function stopScanner() {
    if (!html5QrCode || !isScanning) return;

    try {
        await html5QrCode.stop();
        html5QrCode.clear();

    } catch (error) {
        console.log("Scanner stopped.");
    }

    isScanning = false;

    $("startScanner").disabled = false;
    $("stopScanner").disabled = true;
}

$("startScanner").addEventListener("click", startScanner);

$("stopScanner").addEventListener("click", stopScanner);


/* SCAN UPLOADED IMAGE */

$("scanImage").addEventListener("change", async event => {
    const file = event.target.files[0];

    if (!file) return;

    try {
        $("scanStatus").textContent = "Scanning image...";

        if (!html5QrCode) {
            html5QrCode = new Html5Qrcode("reader");
        }

        const result = await html5QrCode.scanFile(file, true);

        showScanResult(result);

    } catch (error) {
        $("scanStatus").textContent =
            "No readable QR code found in that image.";

    } finally {
        event.target.value = "";
    }
});


/* COPY SCANNED RESULT */

$("copyScanned").addEventListener("click", async () => {
    try {
        await navigator.clipboard.writeText(
            $("scannedText").value
        );

        $("scanStatus").textContent = "Copied successfully!";

    } catch {
        $("scanStatus").textContent =
            "Could not copy. Select the text manually.";
    }
});


/* OPEN SCANNED WEBSITE */

$("openScanned").addEventListener("click", () => {
    const url = $("openScanned").dataset.url;

    if (!url) return;

    window.open(url, "_blank", "noopener,noreferrer");
});


/* =====================================
   INITIALIZE APPLICATION
===================================== */

$("downloadBtn").disabled = true;
$("copyBtn").disabled = true;
$("saveBtn").disabled = true;

$("stopScanner").disabled = true;
$("copyScanned").disabled = true;
$("openScanned").disabled = true;

checkUser();
updateStats();
