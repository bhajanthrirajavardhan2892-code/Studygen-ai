
"use strict";

(function () {

    function initializeStudyGen() {

        console.log("STUDYGEN AI initialized.");

        const $ = id => document.getElementById(id);

        let notesText = "";
        let generatedResult = "";
        let busy = false;

        // CHECK REQUIRED ELEMENTS

        const requiredIds = [
            "dashboardSection",
            "generatorSection",
            "resultsSection",
            "startBtn",
            "examCategory",
            "subject",
            "chapter",
            "marks",
            "questionType",
            "questionCount",
            "language",
            "notesFile",
            "generateBtn",
            "clearBtn",
            "statusMessage",
            "resultContent",
            "resultMeta",
            "resultStatus",
            "copyBtn",
            "downloadBtn",
            "printBtn",
            "newGenerationBtn"
        ];

        const missingIds = requiredIds.filter(id => !$(id));

        if (missingIds.length > 0) {
            console.error("Missing HTML elements:", missingIds);

            alert(
                "Some HTML elements are missing:\n\n" +
                missingIds.join(", ") +
                "\n\nPlease check your index.html file."
            );
        }

        // SAFE MESSAGE FUNCTIONS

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

        // REMOVE MARKDOWN SYMBOLS

        function cleanText(text) {

            return String(text || "")
                .replace(/\r\n/g, "\n")
                .replace(/^#{1,6}\s*/gm, "")
                .replace(/\*\*(.*?)\*\*/g, "$1")
                .replace(/__(.*?)__/g, "$1")
                .replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "$1")
                .replace(/`([^`]+)`/g, "$1")
                .replace(/^\s*[-*+]\s+/gm, "• ")
                .replace(/\n{3,}/g, "\n\n")
                .trim();
        }

        // NAVIGATION

        function showSection(name) {

            document.querySelectorAll(".section").forEach(section => {
                section.classList.remove("active");
            });

            const target = $(name + "Section");

            if (!target) {
                console.error("Section not found:", name + "Section");
                showMessage("Section not found: " + name, "error");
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

        // START BUTTON

        $("startBtn")?.addEventListener("click", function () {

            showSection("generator");

        });

        // EXAMINATION CARDS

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

        // PDF UPLOAD

        $("notesFile")?.addEventListener("change", async function () {

            const file = this.files && this.files[0];

            notesText = "";

            const fileName = $("notesFileName");

            if (fileName) {
                fileName.textContent = "";
            }

            if (!file) return;

            if (!file.name.toLowerCase().endsWith(".pdf")) {

                showMessage("Please upload a PDF file.", "error");

                this.value = "";

                return;
            }

            if (!window.pdfjsLib) {

                showMessage(
                    "PDF library not loaded. Check your HTML script links.",
                    "error"
                );

                return;
            }

            try {

                showMessage("Reading PDF...");

                pdfjsLib.GlobalWorkerOptions.workerSrc =
                    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

                const buffer = await file.arrayBuffer();

                const pdf = await pdfjsLib.getDocument({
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

                if (fileName) {

                    fileName.textContent =
                        file.name + " - " +
                        pdf.numPages + " pages loaded";

                }

                showMessage(
                    "PDF uploaded successfully.",
                    "success"
                );

            } catch (error) {

                console.error("PDF upload error:", error);

                showMessage(
                    "PDF error: " + error.message,
                    "error"
                );

            }

        });

        // CLEAR BUTTON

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

            showMessage(
                "Form cleared successfully.",
                "success"
            );

        });

        // GENERATE QUESTIONS

        $("generateBtn")?.addEventListener("click", async function () {

            if (busy) return;

            const getValue = id => {

                const element = $(id);

                return element ? element.value.trim() : "";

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

                } catch {

                    throw new Error(
                        "Server returned an invalid response. Check Vercel deployment."
                    );

                }

                if (!response.ok || !data.success) {

                    throw new Error(
                        data.error || "Question generation failed."
                    );

                }

                if (!data.result) {

                    throw new Error(
                        "No questions were returned by Gemini."
                    );

                }

                generatedResult = cleanText(data.result);

                const resultContent = $("resultContent");

                if (resultContent) {
                    resultContent.textContent = generatedResult;
                }

                const resultMeta = $("resultMeta");

                if (resultMeta) {

                    resultMeta.textContent =
                        settings.subject + " | " +
                        settings.chapter + " | " +
                        settings.language;

                }

                showResultMessage(
                    "Questions generated successfully."
                );

                showMessage(
                    "Questions generated successfully!",
                    "success"
                );

                showSection("results");

            } catch (error) {

                console.error("Generation error:", error);

                showMessage(
                    error.message || "Generation failed.",
                    "error"
                );

                showResultMessage(
                    "Generation failed: " + error.message
                );

            } finally {

                busy = false;

                if (button) {

                    button.disabled = false;

                    button.textContent = "Generate Questions";

                }

            }

        });

        // COPY BUTTON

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

                showResultMessage("Copied successfully.");

            } catch (error) {

                console.error("Copy error:", error);

                showResultMessage("Unable to copy. Please try again.");

            }

        });

        // DOWNLOAD PDF

        // =============================================
// DOWNLOAD PDF - FIXED VERSION
// =============================================


    downloadBtn.addEventListener("click", function () {

    if (!generatedResult || !generatedResult.trim()) {
        showResultMessage("Generate questions before downloading.");
        return;
    }

    const printWindow = window.open("", "_blank");

    if (!printWindow) {
        showResultMessage("Allow pop-ups in your browser to download the PDF.");
        return;
    }

    const safeText = generatedResult.replace(/[&<>"]/g, function (char) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;"
        }[char];
    });

    printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>STUDYGEN AI Questions and Answers</title>
            <style>
                body {
                    font-family: Arial, sans-serif;
                    color: #111;
                    background: white;
                    padding: 35px;
                    line-height: 1.7;
                }

                h1 {
                    text-align: center;
                    color: #4338ca;
                    font-size: 22px;
                }

                pre {
                    white-space: pre-wrap;
                    overflow-wrap: break-word;
                    font-family: Arial, sans-serif;
                    font-size: 12pt;
                }

                @page {
                    size: A4;
                    margin: 20mm;
                }
            </style>
        </head>
        <body>
            <h1>STUDYGEN AI</h1>
            <h3>Generated Questions and Answers</h3>
            <pre>${safeText}</pre>
        </body>
        </html>
    `);

    printWindow.document.close();

    printWindow.onload = function () {
        printWindow.focus();
        printWindow.print();
    };

    showResultMessage("Choose Save as PDF in the print window.");
});

        // PRINT BUTTON

        $("printBtn")?.addEventListener("click", function () {

            if (!generatedResult) {

                showResultMessage("Generate questions first.");

                return;
            }

            const printWindow = window.open("", "_blank");

            if (!printWindow) {

                showResultMessage(
                    "Allow popups to print the questions."
                );

                return;
            }

            const safeContent = generatedResult
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;");

            printWindow.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>STUDYGEN AI Questions</title>
                    <style>
                        body {
                            font-family: Arial, sans-serif;
                            padding: 30px;
                            line-height: 1.7;
                            color: #111;
                        }
                        h1 {
                            text-align: center;
                        }
                        pre {
                            white-space: pre-wrap;
                            overflow-wrap: break-word;
                            font-family: Arial, sans-serif;
                        }
                    </style>
                </head>
                <body>
                    <h1>STUDYGEN AI</h1>
                    <pre>${safeContent}</pre>
                </body>
                </html>
            `);

            printWindow.document.close();

            printWindow.onload = function () {
                printWindow.focus();
                printWindow.print();
            };

        });

        // NEW GENERATION

        $("newGenerationBtn")?.addEventListener("click", function () {

            generatedResult = "";

            if ($("resultContent")) {
                $("resultContent").textContent = "";
            }

            if ($("resultMeta")) {
                $("resultMeta").textContent = "";
            }

            showResultMessage("");

            showSection("generator");

            showMessage(
                "Ready for a new generation.",
                "success"
            );

        });

        console.log(
            "STUDYGEN AI: Event handlers initialized."
        );

    }

    // RUN AFTER HTML IS READY

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initializeStudyGen
        );

    } else {

        initializeStudyGen();

    }

})();
