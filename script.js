
"use strict";

(function () {

    function initializeStudyGen() {

        console.log("STUDYGEN AI initialized.");

        const $ = id => document.getElementById(id);

        let notesText = "";
        let generatedResult = "";
        let busy = false;

        // =====================================
        // MESSAGE FUNCTIONS
        // =====================================

        function showMessage(message, type = "info") {
            const element = $("statusMessage");

            if (!element) return;

            element.textContent = message;

            element.style.color =
                type === "error" ? "#ff6b6b" :
                type === "success" ? "#22c55e" :
                "#a78bfa";
        }

        function showResultMessage(message) {
            const element = $("resultStatus");

            if (element) {
                element.textContent = message;
            }
        }

        // =====================================
        // CLEAN GENERATED TEXT
        // =====================================

        function cleanText(text) {

            return String(text || "")
                .replace(/\r\n/g, "\n")
                .replace(/^#{1,6}\s*/gm, "")
                .replace(/\*\*(.*?)\*\*/g, "$1")
                .replace(/__(.*?)__/g, "$1")
                .replace(/`([^`]+)`/g, "$1")
                .replace(/^\s*[-*+]\s+/gm, "• ")
                .replace(/\n{3,}/g, "\n\n")
                .trim();
        }

        // =====================================
        // NAVIGATION
        // =====================================

        function showSection(name) {

            document.querySelectorAll(".section").forEach(section => {
                section.classList.remove("active");
            });

            const target = $(name + "Section");

            if (!target) {
                showMessage("Section not found: " + name, "error");
                console.error("Missing section:", name + "Section");
                return;
            }

            target.classList.add("active");

            document.querySelectorAll(".nav-btn").forEach(button => {
                button.classList.toggle(
                    "active",
                    button.dataset.section === name
                );
            });

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        }

        document.querySelectorAll(".nav-btn").forEach(button => {

            button.addEventListener("click", function () {

                const section = this.dataset.section;

                if (section) {
                    showSection(section);
                }

            });

        });

        // =====================================
        // START BUTTON
        // =====================================

        $("startBtn")?.addEventListener("click", function () {
            showSection("generator");
        });

        // =====================================
        // EXAMINATION CARDS
        // =====================================

        document.querySelectorAll(".exam-card").forEach(card => {

            card.addEventListener("click", function () {

                const examCategory = $("examCategory");

                if (examCategory) {
                    examCategory.value =
                        this.dataset.exam || "College Examination";
                }

                showSection("generator");

                showMessage(
                    "Examination selected successfully.",
                    "success"
                );

            });

        });

        // =====================================
        // PDF UPLOAD
        // =====================================

        $("notesFile")?.addEventListener("change", async function () {

            const file = this.files?.[0];

            notesText = "";

            if ($("notesFileName")) {
                $("notesFileName").textContent = "";
            }

            if (!file) return;

            if (!file.name.toLowerCase().endsWith(".pdf")) {

                showMessage("Please upload a PDF file.", "error");
                this.value = "";
                return;

            }

            if (!window.pdfjsLib) {

                showMessage(
                    "PDF library not loaded. Check the PDF.js script in HTML.",
                    "error"
                );

                return;
            }

            try {

                showMessage("Reading PDF. Please wait...");

                window.pdfjsLib.GlobalWorkerOptions.workerSrc =
                    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

                const buffer = await file.arrayBuffer();

                const pdf = await window.pdfjsLib.getDocument({
                    data: new Uint8Array(buffer)
                }).promise;

                const pages = [];

                for (let i = 1; i <= pdf.numPages; i++) {

                    const page = await pdf.getPage(i);

                    const content = await page.getTextContent();

                    pages.push(
                        content.items
                            .map(item => item.str)
                            .join(" ")
                    );

                }

                notesText = pages.join("\n\n").trim();

                if (!notesText) {

                    showMessage(
                        "No selectable text found. This PDF may be scanned.",
                        "error"
                    );

                    return;
                }

                if ($("notesFileName")) {

                    $("notesFileName").textContent =
                        file.name + " - " + pdf.numPages + " pages loaded";

                }

                showMessage("PDF uploaded successfully.", "success");

            } catch (error) {

                console.error("PDF upload error:", error);

                showMessage(
                    "PDF reading failed: " + error.message,
                    "error"
                );

            }

        });

        // =====================================
        // CLEAR BUTTON
        // =====================================

        $("clearBtn")?.addEventListener("click", function () {

            const defaults = {
                examCategory: "College Examination",
                competitiveExam: "",
                subject: "",
                chapter: "",
                marks: "All Marks",
                questionType: "Both",
                questionCount: "10",
                language: "Simple English"
            };

            Object.entries(defaults).forEach(([id, value]) => {

                const element = $(id);

                if (element) {
                    element.value = value;
                }

            });

            if ($("notesFile")) {
                $("notesFile").value = "";
            }

            if ($("notesFileName")) {
                $("notesFileName").textContent = "";
            }

            notesText = "";

            showMessage("Form cleared successfully.", "success");

        });

        // =====================================
        // GENERATE QUESTIONS
        // =====================================

        $("generateBtn")?.addEventListener("click", async function () {

            if (busy) return;

            const getValue = id => {
                const element = $(id);
                return element
                    ? String(element.value || "").trim()
                    : "";
            };

            const settings = {

                examCategory: getValue("examCategory"),
                competitiveExam: getValue("competitiveExam"),
                subject: getValue("subject"),
                chapter: getValue("chapter"),
                marks: getValue("marks"),
                questionType: getValue("questionType"),
                questionCount: getValue("questionCount"),
                language: getValue("language")

            };

            if (!settings.subject || !settings.chapter) {

                showMessage(
                    "Please enter subject and chapter.",
                    "error"
                );

                return;
            }

            if (!notesText) {

                showMessage(
                    "Please upload your study PDF first.",
                    "error"
                );

                return;
            }

            busy = true;

            const button = $("generateBtn");

            const originalText =
                button?.textContent || "Generate Questions";

            if (button) {
                button.disabled = true;
                button.textContent = "Generating...";
            }

            showMessage("Generating questions. Please wait...");
            showResultMessage("Generating questions...");

            try {

                const response = await fetch("/api/generate", {

                    method: "POST",

                    headers: {
                        "Content-Type": "application/json",
                        "Accept": "application/json"
                    },

                    body: JSON.stringify({
                        settings: settings,
                        notesText: notesText
                    })

                });

                const responseText = await response.text();

                let data;

                try {
                    data = JSON.parse(responseText);
                } catch (error) {
                    throw new Error(
                        "Server returned an invalid response. Check your Vercel API deployment."
                    );
                }

                if (!response.ok) {

                    throw new Error(
                        data.error || "Server error: " + response.status
                    );

                }

                if (!data.success) {

                    throw new Error(
                        data.error || "Question generation failed."
                    );

                }

                if (!data.result) {
                    throw new Error("Gemini returned no questions.");
                }

                generatedResult = cleanText(data.result);

                if ($("resultContent")) {
                    $("resultContent").textContent = generatedResult;
                }

                if ($("resultMeta")) {

                    $("resultMeta").textContent =
                        settings.subject + " | " +
                        settings.chapter + " | " +
                        settings.language;

                }

                showResultMessage("Questions generated successfully.");

                showMessage(
                    "Questions generated successfully!",
                    "success"
                );

                showSection("results");

            } catch (error) {

                console.error("Generation error:", error);

                showMessage(error.message, "error");

                showResultMessage(
                    "Generation failed: " + error.message
                );

            } finally {

                busy = false;

                if (button) {
                    button.disabled = false;
                    button.textContent = originalText;
                }

            }

        });

        // =====================================
        // COPY BUTTON
        // =====================================

        $("copyBtn")?.addEventListener("click", async function () {

            if (!generatedResult) {
                showResultMessage("Generate questions first.");
                return;
            }

            try {

                if (navigator.clipboard && window.isSecureContext) {

                    await navigator.clipboard.writeText(generatedResult);

                } else {

                    const area = document.createElement("textarea");

                    area.value = generatedResult;

                    document.body.appendChild(area);

                    area.select();

                    const success = document.execCommand("copy");

                    area.remove();

                    if (!success) {
                        throw new Error("Copy operation failed.");
                    }

                }

                showResultMessage("Questions copied successfully.");

            } catch (error) {

                console.error("Copy error:", error);

                showResultMessage("Unable to copy questions.");

            }

        });

        // =====================================
        // HTML ESCAPE
        // =====================================

        function escapeHTML(text) {

            return String(text).replace(/[&<>"']/g, char => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            })[char]);

        }

        // =====================================
        // PRINT WINDOW
        // =====================================

        function openPrintWindow() {

            if (!generatedResult) {

                showResultMessage("Generate questions first.");

                return;

            }

            const printWindow = window.open("", "_blank");

            if (!printWindow) {

                showResultMessage(
                    "Popup blocked. Allow popups for this website."
                );

                return;

            }

            const safeText = escapeHTML(generatedResult);

            const safeMeta = escapeHTML(
                $("resultMeta")?.textContent || ""
            );

            printWindow.document.open();

            printWindow.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">

                    <title>STUDYGEN AI Questions and Answers</title>

                    <style>

                        @page {
                            size: A4;
                            margin: 20mm;
                        }

                        body {
                            font-family: Arial, sans-serif;
                            color: #111;
                            background: white;
                            font-size: 12pt;
                            line-height: 1.7;
                        }

                        h1 {
                            text-align: center;
                            color: #4338ca;
                        }

                        .meta {
                            margin-bottom: 25px;
                            color: #444;
                        }

                        pre {
                            white-space: pre-wrap;
                            overflow-wrap: break-word;
                            font-family: Arial, sans-serif;
                            font-size: 12pt;
                            line-height: 1.7;
                        }

                    </style>

                </head>

                <body>

                    <h1>STUDYGEN AI</h1>

                    <h3>Generated Questions and Answers</h3>

                    <p class="meta">${safeMeta}</p>

                    <pre>${safeText}</pre>

                </body>
                </html>
            `);

            printWindow.document.close();

            setTimeout(function () {

                if (!printWindow.closed) {
                    printWindow.focus();
                    printWindow.print();
                }

            }, 1000);

        }

        // =====================================
        // PRINT BUTTON
        // =====================================

        $("printBtn")?.addEventListener("click", function () {
            openPrintWindow();
        });

        // =====================================
        // DOWNLOAD PDF BUTTON
        // =====================================

        $("downloadBtn")?.addEventListener("click", async function () {

            if (!generatedResult) {

                showResultMessage(
                    "Generate questions before downloading."
                );

                return;

            }

            const button = $("downloadBtn");

            const oldText =
                button?.textContent || "Download PDF";

            try {

                if (button) {
                    button.disabled = true;
                    button.textContent = "Creating PDF...";
                }

                if (typeof window.html2pdf !== "function") {

                    throw new Error(
                        "PDF download library not loaded. Check your HTML script tags."
                    );

                }

                const container = document.createElement("div");

                Object.assign(container.style, {

                    width: "794px",
                    padding: "40px",
                    boxSizing: "border-box",
                    backgroundColor: "#ffffff",
                    color: "#111111",
                    fontFamily: "Arial, sans-serif",
                    fontSize: "12pt",
                    lineHeight: "1.7",
                    position: "fixed",
                    left: "0",
                    top: "0",
                    zIndex: "-1"

                });

                const heading = document.createElement("h1");

                heading.textContent = "STUDYGEN AI";

                Object.assign(heading.style, {
                    textAlign: "center",
                    color: "#4338ca"
                });

                const subtitle = document.createElement("h3");

                subtitle.textContent =
                    "Generated Questions and Answers";

                const meta = document.createElement("p");

                meta.textContent =
                    $("resultMeta")?.textContent || "";

                const content = document.createElement("div");

                content.textContent = generatedResult;

                Object.assign(content.style, {

                    whiteSpace: "pre-wrap",
                    overflowWrap: "break-word",
                    color: "#111111",
                    fontSize: "12pt",
                    lineHeight: "1.7"

                });

                container.append(
                    heading,
                    subtitle,
                    meta,
                    content
                );

                document.body.appendChild(container);

                try {

                    await window.html2pdf()
                        .set({

                            margin: 10,

                            filename:
                                "STUDYGEN_AI_Questions_and_Answers.pdf",

                            image: {
                                type: "jpeg",
                                quality: 0.98
                            },

                            html2canvas: {
                                scale: 2,
                                useCORS: true,
                                backgroundColor: "#ffffff",
                                logging: false
                            },

                            jsPDF: {
                                unit: "mm",
                                format: "a4",
                                orientation: "portrait"
                            },

                            pagebreak: {
                                mode: ["css", "legacy"]
                            }

                        })
                        .from(container)
                        .save();

                } finally {

                    container.remove();

     
