
"use strict";

document.addEventListener("DOMContentLoaded", function () {
    const $ = id => document.getElementById(id);

    const dashboard = $("dashboardSection");
    const generator = $("generatorSection");
    const results = $("resultsSection");

    const startBtn = $("startBtn");
    const generateBtn = $("generateBtn");
    const clearBtn = $("clearBtn");
    const copyBtn = $("copyBtn");
    const downloadBtn = $("downloadBtn");
    const printBtn = $("printBtn");
    const newBtn = $("newGenerationBtn");

    const examCategory = $("examCategory");
    const competitiveExam = $("competitiveExam");
    const subject = $("subject");
    const chapter = $("chapter");
    const marks = $("marks");
    const questionType = $("questionType");
    const questionCount = $("questionCount");
    const language = $("language");

    const notesFile = $("notesFile");
    const notesFileName = $("notesFileName");
    const status = $("statusMessage");
    const resultStatus = $("resultStatus");
    const resultContent = $("resultContent");
    const resultMeta = $("resultMeta");

    const required = [
        dashboard, generator, results, startBtn, generateBtn,
        clearBtn, copyBtn, downloadBtn, printBtn, newBtn,
        examCategory, competitiveExam, subject, chapter,
        marks, questionType, questionCount, language,
        notesFile, notesFileName, status, resultStatus,
        resultContent, resultMeta
    ];

    if (required.some(element => !element)) {
        alert("STUDYGEN AI: Some HTML elements are missing. Check index.html.");
        console.error("Missing required HTML elements.");
        return;
    }

    let generatedResult = "";
    let busy = false;

    function message(text, color = "#a78bfa") {
        status.textContent = text;
        status.style.color = color;
    }

    function resultMessage(text, color = "#a78bfa") {
        resultStatus.textContent = text;
        resultStatus.style.color = color;
    }

    function showSection(name) {
        const sections = { dashboard, generator, results };

        if (!sections[name]) return;

        Object.values(sections).forEach(section => {
            section.classList.remove("active");
        });

        sections[name].classList.add("active");

        document.querySelectorAll(".nav-btn").forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.section === name
            );
        });

        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    // NAVIGATION
    document.querySelectorAll(".nav-btn").forEach(button => {
        button.addEventListener("click", () => {
            showSection(button.dataset.section);
        });
    });

    // START
    startBtn.addEventListener("click", () => {
        showSection("generator");
    });

    // EXAM CARDS
    document.querySelectorAll(".exam-card").forEach(card => {
        const selectExam = () => {
            examCategory.value = card.dataset.exam;
            showSection("generator");
            message(card.dataset.exam + " selected.", "#4ade80");
        };

        card.addEventListener("click", selectExam);

        card.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                selectExam();
            }
        });
    });

    // PDF FILE SELECTION
    notesFile.addEventListener("change", () => {
        const file = notesFile.files[0];

        if (!file) {
            notesFileName.textContent = "";
            return;
        }

        if (
            file.type !== "application/pdf" &&
            !file.name.toLowerCase().endsWith(".pdf")
        ) {
            notesFile.value = "";
            notesFileName.textContent = "";
            message("Please select a PDF file.", "#f87171");
            return;
        }

        if (file.size > 25 * 1024 * 1024) {
            notesFile.value = "";
            notesFileName.textContent = "";
            message("PDF must be smaller than 25 MB.", "#f87171");
            return;
        }

        notesFileName.textContent = "Selected file: " + file.name;
        message("PDF selected successfully.", "#4ade80");
    });

    // EXTRACT PDF TEXT
    async function extractPdfText(file) {
        if (!window.pdfjsLib) {
            throw new Error(
                "PDF.js failed to load. Check your internet connection."
            );
        }

        pdfjsLib.GlobalWorkerOptions.workerSrc =
            "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

        const pdf = await pdfjsLib.getDocument({
            data: await file.arrayBuffer()
        }).promise;

        let text = "";

        for (let i = 1; i <= pdf.numPages; i++) {
            message("Reading PDF page " + i + " of " + pdf.numPages + "...");

            const page = await pdf.getPage(i);
            const content = await page.getTextContent();

            text += "\n\n" + content.items
                .map(item => item.str || "")
                .join(" ");
        }

        text = text.trim();

        if (!text) {
            throw new Error(
                "No selectable text found. Scanned PDFs require OCR."
            );
        }

        if (text.length > 95000) {
            throw new Error("PDF text is too large. Upload shorter notes.");
        }

        return text;
    }

    // GENERATE QUESTIONS
    generateBtn.addEventListener("click", async () => {
        if (busy) return;

        if (!subject.value.trim()) {
            message("Enter your subject.", "#f87171");
            subject.focus();
            return;
        }

        if (!chapter.value.trim()) {
            message("Enter your chapter or topic.", "#f87171");
            chapter.focus();
            return;
        }

        const file = notesFile.files[0];

        if (!file) {
            message("Upload your study PDF first.", "#f87171");
            return;
        }

        busy = true;
        generateBtn.disabled = true;
        generateBtn.textContent = "Generating...";

        try {
            const notesText = await extractPdfText(file);

            message("Connecting to Gemini AI...");

            const settings = {
                examCategory: examCategory.value,
                competitiveExam: competitiveExam.value.trim(),
                subject: subject.value.trim(),
                chapter: chapter.value.trim(),
                marks: marks.value,
                questionType: questionType.value,
                questionCount: questionCount.value,
                language: language.value
            };

            const response = await fetch("/api/generate", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ settings, notesText })
            });

            const raw = await response.text();
            let data;

            try {
                data = JSON.parse(raw);
            } catch {
                throw new Error(
                    "Invalid server response. Check Vercel function logs."
                );
            }

            if (!response.ok || data.success !== true) {
                throw new Error(
                    data.error || "Question generation failed."
                );
            }

            if (typeof data.result !== "string" || !data.result.trim()) {
                throw new Error("Gemini returned an empty result.");
            }

            generatedResult = data.result
                .replace(/\r\n/g, "\n")
                .replace(/\r/g, "\n")
                .replace(/^#{1,6}\s*/gm, "")
                .replace(/\*\*/g, "")
                .trim();

            resultContent.textContent = generatedResult;

            resultMeta.textContent =
                "Subject: " + settings.subject +
                " | Chapter: " + settings.chapter +
                " | Questions: " + settings.questionCount +
                " | Marks: " + settings.marks;

            resultMessage("Questions generated successfully.", "#4ade80");
            message("Generation completed.", "#4ade80");
            showSection("results");

        } catch (error) {
            console.error("Generation error:", error);
            message(error.message || "Generation failed.", "#f87171");
        } finally {
            busy = false;
            generateBtn.disabled = false;
            generateBtn.textContent = "Generate Questions";
        }
    });

    // RESET FORM
    function resetForm() {
        examCategory.value = "College Examination";
        competitiveExam.value = "";
        subject.value = "";
        chapter.value = "";
        marks.value = "All Marks";
        questionType.value = "Both";
        questionCount.value = "10";
        language.value = "Simple English";
        notesFile.value = "";
        notesFileName.textContent = "";
    }

    // CLEAR
    clearBtn.addEventListener("click", () => {
        if (busy) return;

        resetForm();
        message("Form cleared successfully.", "#4ade80");
    });

    // COPY
    copyBtn.addEventListener("click", async () => {
        if (!generatedResult) {
            resultMessage("Generate questions first.", "#f87171");
            return;
        }

        try {
            await navigator.clipboard.writeText(generatedResult);
            resultMessage("Copied successfully.", "#4ade80");
        } catch {
            const area = document.createElement("textarea");
            area.value = generatedResult;
            document.body.appendChild(area);
            area.select();

            const copied = document.execCommand("copy");
            area.remove();

            resultMessage(
                copied ? "Copied successfully." : "Copy failed.",
                copied ? "#4ade80" : "#f87171"
            );
        }
    });

    // MULTI-PAGE PDF DOWNLOAD
    downloadBtn.addEventListener("click", async () => {
        if (!generatedResult.trim()) {
            resultMessage("Generate questions first.", "#f87171");
            return;
        }

        if (typeof window.html2pdf !== "function") {
            resultMessage("PDF library failed to load. Refresh the page.", "#f87171");
            return;
        }

        downloadBtn.disabled = true;
        downloadBtn.textContent = "Generating PDF...";
        resultMessage("Preparing your complete PDF...");

        const pdfContainer = document.createElement("div");

        Object.assign(pdfContainer.style, {
            position: "fixed",
            left: "-10000px",
            top: "0",
            width: "190mm",
            minHeight: "10mm",
            padding: "0",
            margin: "0",
            background: "#ffffff",
            color: "#111111",
            fontFamily: "Arial, Helvetica, sans-serif",
            fontSize: "11pt",
            lineHeight: "1.6",
            boxSizing: "border-box",
            overflow: "visible"
        });

        const heading = document.createElement("h1");
        heading.textContent = "STUDYGEN AI";
        Object.assign(heading.style, {
            fontSize: "22pt",
            textAlign: "center",
            margin: "0 0 8mm 0",
            color: "#222222"
        });

        const subtitle = document.createElement("h2");
        subtitle.textContent = "Generated Questions and Answers";
        Object.assign(subtitle.style, {
            fontSize: "15pt",
            margin: "0 0 5mm 0",
            color: "#333333"
        });

        const metadata = document.createElement("p");
        metadata.textContent = resultMeta.textContent;
        Object.assign(metadata.style, {
            fontSize: "9pt",
            margin: "0 0 8mm 0",
            color: "#555555"
        });

        const content = document.createElement("div");
        content.textContent = generatedResult;

        Object.assign(content.style, {
            display: "block",
            width: "100%",
            height: "auto",
            maxHeight: "none",
            overflow: "visible",
            whiteSpace: "pre-wrap",
            overflowWrap: "break-word",
            wordBreak: "normal",
            fontSize: "11pt",
            lineHeight: "1.6",
            color: "#111111",
            background: "#ffffff",
            margin: "0",
            padding: "0"
        });

        pdfContainer.appendChild(heading);
        pdfContainer.appendChild(subtitle);
        pdfContainer.appendChild(metadata);
        pdfContainer.appendChild(content);

        document.body.appendChild(pdfContainer);

        try {
            await window.html2pdf()
                .set({
                    margin: [12, 10, 12, 10],
                    filename: "STUDYGEN_AI_Questions_Answers.pdf",

                    image: {
                        type: "jpeg",
                        quality: 0.98
                    },

                    html2canvas: {
                        scale: 2,
                        useCORS: true,
                        backgroundColor: "#ffffff",
                        scrollX: 0,
                        scrollY: 0,
                        windowWidth: 800
                    },

                    jsPDF: {
                        unit: "mm",
                        format: "a4",
                        orientation: "portrait",
                        compress: true
                    },

                    pagebreak: {
                        mode: ["css", "legacy"]
                    }
                })
                .from(pdfContainer)
                .save();

            resultMessage("Complete multi-page PDF downloaded successfully.", "#4ade80");

        } catch (error) {
            console.error("PDF download error:", error);
            resultMessage("PDF generation failed. Please try again.", "#f87171");
            alert("PDF generation failed: " + (error.message || error));

        } finally {
            pdfContainer.remove();
            downloadBtn.disabled = false;
            downloadBtn.textContent = "Download PDF";
        }
    });

    // PRINT
    printBtn.addEventListener("click", () => {
        if (!generatedResult) {
            resultMessage("Generate questions first.", "#f87171");
            return;
        }

        const win = window.open("", "_blank");

        if (!win) {
            resultMessage("Allow pop-ups to print.", "#f87171");
            return;
        }

        const escape = value => String(value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");

        win.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>STUDYGEN AI</title>
                <style>
                    body {
                        font-family: Arial, sans-serif;
                        padding: 25px;
                        line-height: 1.7;
                    }
                    h1, h2 {
                        text-align: center;
                    }
                    .content {
                        white-space: pre-wrap;
                        overflow-wrap: break-word;
                    }
                    @media print {
                        body {
                            padding: 10mm;
                        }
                    }
                </style>
            </head>
            <body>
                <h1>STUDYGEN AI</h1>
                <h2>Generated Questions and Answers</h2>
                <p>${escape(resultMeta.textContent)}</p>
                <div class="content">${escape(generatedResult)}</div>
            </body>
            </html>
        `);

        win.document.close();
        win.focus();
        win.print();
    });

    // NEW GENERATION
    newBtn.addEventListener("click", () => {
        if (busy) return;

        resetForm();
        generatedResult = "";

        resultContent.textContent =
            "Your generated questions will appear here.";

        resultMeta.textContent = "";
        resultMessage("");
        showSection("generator");
        message("Ready for a new generation.", "#4ade80");
    });

    // READY
    console.log("STUDYGEN AI: All event listeners registered.");
    message("STUDYGEN AI is ready.", "#4ade80");
});
