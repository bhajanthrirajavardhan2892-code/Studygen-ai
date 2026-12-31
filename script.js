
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

downloadBtn.addEventListener("click", async function () {

    if (!generatedResult || !generatedResult.trim()) {
        showResultMessage("Please generate questions before downloading the PDF.");
        return;
    }

    if (typeof window.html2pdf !== "function") {
        showResultMessage("PDF library not loaded. Please refresh the page.");
        return;
    }

    const originalText = downloadBtn.textContent;

    try {

        downloadBtn.disabled = true;
        downloadBtn.textContent = "Creating PDF...";

        // Create PDF container
        const pdfContainer = document.createElement("div");

        pdfContainer.style.width = "794px";
        pdfContainer.style.padding = "40px";
        pdfContainer.style.boxSizing = "border-box";
        pdfContainer.style.backgroundColor = "#ffffff";
        pdfContainer.style.color = "#111111";
        pdfContainer.style.fontFamily = "Arial, sans-serif";
        pdfContainer.style.fontSize = "12pt";
        pdfContainer.style.lineHeight = "1.6";
        pdfContainer.style.position = "fixed";
        pdfContainer.style.top = "0";
        pdfContainer.style.left = "0";
        pdfContainer.style.zIndex = "999999";

        // PDF title
        const heading = document.createElement("h1");

        heading.textContent = "STUDYGEN AI - Generated Questions and Answers";

        heading.style.textAlign = "center";
        heading.style.fontSize = "20px";
        heading.style.color = "#4338ca";
        heading.style.marginBottom = "20px";

        pdfContainer.appendChild(heading);

        // Add exam details
        const details = document.createElement("p");

        details.textContent =
            resultMeta.textContent || "Generated Exam Preparation Material";

        details.style.fontSize = "11px";
        details.style.color = "#444444";
        details.style.marginBottom = "25px";

        pdfContainer.appendChild(details);

        // Add actual generated content
        const content = document.createElement("div");

        content.textContent = generatedResult;

        content.style.whiteSpace = "pre-wrap";
        content.style.overflowWrap = "break-word";
        content.style.fontSize = "12pt";
        content.style.lineHeight = "1.7";
        content.style.color = "#111111";
        content.style.backgroundColor = "#ffffff";

        pdfContainer.appendChild(content);

        // Add container to page before PDF conversion
        document.body.appendChild(pdfContainer);

        // Wait for browser layout
        await new Promise(resolve => setTimeout(resolve, 500));

        // Generate PDF
        await window.html2pdf()
            .set({
                margin: 10,

                filename: "STUDYGEN_AI_Questions_and_Answers.pdf",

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
            .from(pdfContainer)
            .save();

        showResultMessage("PDF downloaded successfully.");

        // Remove temporary PDF container
        pdfContainer.remove();

    } catch (error) {

        console.error("PDF Download Error:", error);

        showResultMessage(
            "PDF download failed: " + error.message
        );

    } finally {

        downloadBtn.disabled = false;
        downloadBtn.textContent = originalText;

    }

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
