
"use strict";

document.addEventListener("DOMContentLoaded", function () {

    const $ = id => document.getElementById(id);

    const dashboard = $("dashboardSection");
    const generator = $("generatorSection");
    const results = $("resultsSection");

    const startBtn = $("startBtn");
    const generateBtn = $("generateBtn");
    const copyBtn = $("copyBtn");
    const downloadBtn = $("downloadBtn");
    const printBtn = $("printBtn");
    const newBtn = $("newGenerationBtn");
    const clearBtn = $("clearBtn");

    const subject = $("subject");
    const chapter = $("chapter");
    const exam = $("competitiveExam");
    const examCategory = $("examCategory");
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

    let notesText = "";
    let generatedResult = "";
    let generating = false;

    function showStatus(message, error = false) {
        status.textContent = message;
        status.style.color = error ? "#fb7185" : "#6ee7b7";
    }

    function showResultStatus(message, error = false) {
        resultStatus.textContent = message;
        resultStatus.style.color = error ? "#fb7185" : "#6ee7b7";
    }

    function showSection(name) {

        const sections = {
            dashboard: dashboard,
            generator: generator,
            results: results
        };

        Object.keys(sections).forEach(key => {
            sections[key].classList.remove("active");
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

    // SIDEBAR NAVIGATION

    document.querySelectorAll(".nav-btn").forEach(button => {
        button.addEventListener("click", () => {
            showSection(button.dataset.section);
        });
    });

    // START BUTTON

    startBtn.addEventListener("click", () => {
        showSection("generator");
    });

    // EXAM CARDS

    document.querySelectorAll(".exam-card").forEach(card => {

        function openExam() {
            exam.value = card.dataset.exam;
            examCategory.value = "Competitive Exam";
            showSection("generator");
        }

        card.addEventListener("click", openExam);

        card.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openExam();
            }
        });

    });

    // PDF UPLOAD

    notesFile.addEventListener("change", async function () {

        const file = notesFile.files[0];

        notesText = "";

        notesFileName.textContent = file
            ? file.name
            : "No PDF selected";

        if (!file) return;

        if (!file.name.toLowerCase().endsWith(".pdf")) {
            showStatus("Please select a PDF file.", true);
            notesFile.value = "";
            return;
        }

        if (file.size > 15 * 1024 * 1024) {
            showStatus("PDF must be smaller than 15 MB.", true);
            notesFile.value = "";
            notesFileName.textContent = "No PDF selected";
            return;
        }

        if (!window.pdfjsLib) {
            showStatus("PDF library failed to load. Check your internet connection.", true);
            return;
        }

        try {

            showStatus("Reading PDF. Please wait...");

            pdfjsLib.GlobalWorkerOptions.workerSrc =
                "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

            const buffer = await file.arrayBuffer();

            const pdf = await pdfjsLib.getDocument({
                data: new Uint8Array(buffer)
            }).promise;

            let extracted = "";

            for (let i = 1; i <= pdf.numPages; i++) {

                const page = await pdf.getPage(i);
                const content = await page.getTextContent();

                const pageText = content.items
                    .map(item => item.str || "")
                    .join(" ");

                extracted += "\n\nPAGE " + i + "\n" + pageText;
            }

            notesText = extracted.trim();

            if (!notesText) {
                showStatus(
                    "No readable text found. Please use a text-based PDF.",
                    true
                );
                return;
            }

            showStatus(
                "PDF uploaded successfully. " + pdf.numPages + " pages extracted."
            );

        } catch (error) {

            console.error("PDF error:", error);
            showStatus("Unable to read the PDF. Please try another file.", true);

        }

    });

    // CLEAR FORM

    clearBtn.addEventListener("click", function () {

        subject.value = "";
        chapter.value = "";
        exam.value = "College / University Exam";
        examCategory.value = "Normal Exam";
        marks.value = "All Marks";
        questionType.value = "Both";
        questionCount.value = "10";
        language.value = "Simple English";

        notesFile.value = "";
        notesText = "";

        notesFileName.textContent = "No PDF selected";

        showStatus("Form cleared successfully.");

    });

    // GENERATE QUESTIONS

    generateBtn.addEventListener("click", async function () {

        if (generating) return;

        if (!subject.value.trim()) {
            showStatus("Please enter the subject name.", true);
            subject.focus();
            return;
        }

        if (!chapter.value.trim()) {
            showStatus("Please enter the chapter name.", true);
            chapter.focus();
            return;
        }

        if (!notesText) {
            showStatus("Please upload a readable PDF first.", true);
            return;
        }

        const settings = {
            examCategory: examCategory.value,
            exam: exam.value,
            subject: subject.value.trim(),
            chapter: chapter.value.trim(),
            marks: marks.value,
            questionType: questionType.value,
            questionCount: questionCount.value,
            language: language.value
        };

        generating = true;
        generateBtn.disabled = true;
        generateBtn.textContent = "Generating...";

        showStatus("Gemini AI is preparing your questions and answers...");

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

            const rawResponse = await response.text();

            let data;

            try {
                data = JSON.parse(rawResponse);
            } catch (error) {
                throw new Error(
                    "Invalid Vercel response. HTTP " + response.status +
                    ". Check the API deployment."
                );
            }

            if (!response.ok || !data.success) {
                throw new Error(
                    data.error || "Question generation failed."
                );
            }

            if (!data.result || !data.result.trim()) {
                throw new Error("Gemini returned an empty answer.");
            }

            generatedResult = data.result.trim();

            resultContent.textContent = generatedResult;
            resultContent.classList.remove("empty-result");

            resultMeta.textContent =
                "Exam: " + settings.exam +
                " | Subject: " + settings.subject +
                " | Chapter: " + settings.chapter +
                " | Marks: " + settings.marks +
                " | Language: " + settings.language;

            showResultStatus("Questions generated successfully.");

            showSection("results");

        } catch (error) {

            console.error("Generation error:", error);

            showStatus(error.message || "Something went wrong.", true);

        } finally {

            generating = false;
            generateBtn.disabled = false;
            generateBtn.innerHTML =
                '<i class="fa-solid fa-wand-magic-sparkles"></i> Generate Questions';

        }

    });

    // COPY BUTTON

    copyBtn.addEventListener("click", async function () {

        if (!generatedResult) {
            showResultStatus("Generate questions first.", true);
            return;
        }

        try {

            if (navigator.clipboard && window.isSecureContext) {

                await navigator.clipboard.writeText(generatedResult);

            } else {

                const textarea = document.createElement("textarea");
                textarea.value = generatedResult;

                textarea.style.position = "fixed";
                textarea.style.left = "-9999px";

                document.body.appendChild(textarea);
                textarea.select();

                const success = document.execCommand("copy");
                textarea.remove();

                if (!success) throw new Error("Copy failed.");

            }

            showResultStatus("Questions copied successfully.");

        } catch (error) {

            console.error(error);
            showResultStatus("Unable to copy. Please copy manually.", true);

        }

    });

    // DOWNLOAD PDF BUTTON

    downloadBtn.addEventListener("click", async function () {

        if (!generatedResult) {
            showResultStatus("Generate questions first.", true);
            return;
        }

        if (!window.html2pdf) {
            showResultStatus("PDF library failed to load. Check internet connection.", true);
            return;
        }

        downloadBtn.disabled = true;
        downloadBtn.textContent = "Creating PDF...";

        const paper = document.createElement("div");

        paper.style.background = "#ffffff";
        paper.style.color = "#222222";
        paper.style.padding = "35px";
        paper.style.width = "750px";
        paper.style.fontFamily = "Arial, sans-serif";
        paper.style.lineHeight = "1.7";
        paper.style.overflowWrap = "break-word";

        const title = document.createElement("h1");
        title.textContent = "STUDYGEN AI";
        title.style.textAlign = "center";

        const subtitle = document.createElement("h3");
        subtitle.textContent = "EXAM QUESTIONS AND ANSWERS";
        subtitle.style.textAlign = "center";

        const metadata = document.createElement("p");
        metadata.textContent = resultMeta.textContent;
        metadata.style.textAlign = "center";
        metadata.style.fontSize = "11px";
        metadata.style.margin = "20px 0";

        const content = document.createElement("div");
        content.textContent = generatedResult;
        content.style.whiteSpace = "pre-wrap";
        content.style.fontSize = "12px";
        content.style.lineHeight = "1.8";

        paper.appendChild(title);
        paper.appendChild(subtitle);
        paper.appendChild(metadata);
        paper.appendChild(content);

        document.body.appendChild(paper);

        try {

            await html2pdf()
                .set({
                    margin: 10,
                    filename: "STUDYGEN_AI_Questions_Answers.pdf",
                    image: {
                        type: "jpeg",
                        quality: 0.98
                    },
                    html2canvas: {
                        scale: 2,
                        backgroundColor: "#ffffff"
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
                .from(paper)
                .save();

            showResultStatus("PDF downloaded successfully.");

        } catch (error) {

            console.error("PDF error:", error);
            showResultStatus("PDF download failed. Please try again.", true);

        } finally {

            paper.remove();

            downloadBtn.disabled = false;
            downloadBtn.innerHTML =
                '<i class="fa-solid fa-file-pdf"></i> Download PDF';

        }

    });

    // PRINT BUTTON

    printBtn.addEventListener("click", function () {

        if (!generatedResult) {
            showResultStatus("Generate questions first.", true);
            return;
        }

        const printWindow = window.open("", "_blank");

        if (!printWindow) {
            showResultStatus("Please allow pop-ups to print.", true);
            return;
        }

        const escapeHTML = text => String(text)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");

        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <title>STUDYGEN AI</title>
                <style>
                    body {
                        font-family: Arial, sans-serif;
                        padding: 30px;
                        line-height: 1.8;
                    }
                    h1,h3 {text-align:center}
                    .meta {
                        text-align:center;
                        font-size:12px;
                        margin:20px 0;
                    }
                    pre {
                        white-space:pre-wrap;
                        overflow-wrap:break-word;
                        font-family:Arial,sans-serif;
                        font-size:13px;
                        line-height:1.8;
                    }
                </style>
            </head>
            <body>
                <h1>STUDYGEN AI</h1>
                <h3>EXAM QUESTIONS AND ANSWERS</h3>
                <p class="meta">${escapeHTML(resultMeta.textContent)}</p>
                <pre>${escapeHTML(generatedResult)}</pre>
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

    newBtn.addEventListener("click", function () {

        generatedResult = "";

        resultContent.textContent =
            "Your generated questions and answers will appear here.";

        resultContent.classList.add("empty-result");

        resultMeta.textContent = "";

        showResultStatus("");

        showSection("generator");

    });

    // INITIAL DASHBOARD

    showSection("dashboard");

    console.log("STUDYGEN AI initialized successfully.");

});
