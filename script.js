
"use strict";

document.addEventListener("DOMContentLoaded", function () {

    // ----------------------------------
    // GET HTML ELEMENTS
    // ----------------------------------

    const dashboardSection = document.getElementById("dashboardSection");
    const generatorSection = document.getElementById("generatorSection");
    const resultsSection = document.getElementById("resultsSection");

    const startBtn = document.getElementById("startBtn");
    const generateBtn = document.getElementById("generateBtn");
    const copyBtn = document.getElementById("copyBtn");
    const downloadBtn = document.getElementById("downloadBtn");
    const printBtn = document.getElementById("printBtn");
    const newGenerationBtn = document.getElementById("newGenerationBtn");

    const subjectInput = document.getElementById("subject");
    const chapterInput = document.getElementById("chapter");
    const examInput = document.getElementById("competitiveExam");

    const marksInput = document.getElementById("marks");
    const questionTypeInput = document.getElementById("questionType");
    const questionCountInput = document.getElementById("questionCount");
    const languageInput = document.getElementById("language");

    const notesFile = document.getElementById("notesFile");
    const notesFileName = document.getElementById("notesFileName");

    const statusMessage = document.getElementById("statusMessage");
    const resultContent = document.getElementById("resultContent");
    const resultMeta = document.getElementById("resultMeta");

    // ----------------------------------
    // APPLICATION VARIABLES
    // ----------------------------------

    let notesText = "";
    let generatedResult = "";

    // ----------------------------------
    // SECTION NAVIGATION
    // ----------------------------------

    function showSection(section) {

        const sections = [
            dashboardSection,
            generatorSection,
            resultsSection
        ];

        sections.forEach(function (item) {
            if (item) {
                item.classList.add("hidden");
            }
        });

        if (section) {
            section.classList.remove("hidden");
        }

        document.querySelectorAll(".nav-btn").forEach(function (button) {
            button.classList.remove("active");
        });

        const sectionNames = {
            dashboard: dashboardSection,
            generator: generatorSection,
            results: resultsSection
        };

        document.querySelectorAll(".nav-btn").forEach(function (button) {
            if (sectionNames[button.dataset.section] === section) {
                button.classList.add("active");
            }
        });

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    }

    // ----------------------------------
    // STATUS MESSAGE
    // ----------------------------------

    function showStatus(message, error) {

        if (!statusMessage) return;

        statusMessage.textContent = message;
        statusMessage.style.color = error ? "#ff7777" : "#8be9a8";
    }

    // ----------------------------------
    // SIDEBAR BUTTONS
    // ----------------------------------

    document.querySelectorAll(".nav-btn").forEach(function (button) {

        button.addEventListener("click", function () {

            const name = button.dataset.section;

            if (name === "dashboard") {
                showSection(dashboardSection);
            }

            if (name === "generator") {
                showSection(generatorSection);
            }

            if (name === "results") {
                showSection(resultsSection);
            }

        });

    });

    // ----------------------------------
    // START GENERATING BUTTON
    // ----------------------------------

    if (startBtn) {
        startBtn.addEventListener("click", function () {
            showSection(generatorSection);
        });
    }

    // ----------------------------------
    // EXAM CARDS
    // ----------------------------------

    document.querySelectorAll(".exam-card").forEach(function (card) {

        card.addEventListener("click", function () {

            const selectedExam = card.dataset.exam;

            if (examInput) {
                examInput.value = selectedExam;
            }

            showSection(generatorSection);

        });

    });

    // ----------------------------------
    // PDF UPLOAD AND TEXT EXTRACTION
    // ----------------------------------

    if (notesFile) {

        notesFile.addEventListener("change", async function () {

            const file = notesFile.files[0];

            notesText = "";

            if (notesFileName) {
                notesFileName.textContent = file ? file.name : "No PDF selected";
            }

            if (!file) return;

            if (file.type !== "application/pdf" &&
                !file.name.toLowerCase().endsWith(".pdf")) {

                showStatus("Please select a PDF file.", true);
                notesFile.value = "";
                return;
            }

            if (!window.pdfjsLib) {
                showStatus("PDF reader failed to load. Check your internet connection and reload.", true);
                return;
            }

            try {

                showStatus("Reading your PDF. Please wait...", false);

                pdfjsLib.GlobalWorkerOptions.workerSrc =
                    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

                const fileData = await file.arrayBuffer();

                const pdf = await pdfjsLib.getDocument({
                    data: fileData
                }).promise;

                let completeText = "";

                for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {

                    const page = await pdf.getPage(pageNumber);

                    const content = await page.getTextContent();

                    const pageText = content.items
                        .map(function (item) {
                            return item.str || "";
                        })
                        .join(" ");

                    completeText += "\n\nPAGE " + pageNumber + "\n" + pageText;
                }

                notesText = completeText.trim();

                if (!notesText) {
                    showStatus(
                        "No readable text found. This may be a scanned PDF. Please upload a text-based PDF.",
                        true
                    );
                    return;
                }

                showStatus(
                    "PDF uploaded successfully. " + pdf.numPages + " pages read.",
                    false
                );

            } catch (error) {

                console.error("PDF reading error:", error);

                showStatus(
                    "Unable to read the PDF. Please try another PDF file.",
                    true
                );

            }

        });

    }

    // ----------------------------------
    // GENERATE QUESTIONS
    // ----------------------------------

    
    // ----------------------------------
    // GENERATE QUESTIONS - UPDATED
    // ----------------------------------

    if (generateBtn) {

        generateBtn.addEventListener("click", async function () {

            const subject = subjectInput.value.trim();
            const chapter = chapterInput.value.trim();

            if (!subject) {
                showStatus("Please enter the subject name.", true);
                subjectInput.focus();
                return;
            }

            if (!chapter) {
                showStatus("Please enter the chapter name.", true);
                chapterInput.focus();
                return;
            }

            if (!notesText) {
                showStatus("Please upload a readable PDF before generating questions.", true);
                return;
            }

            const settings = {
                exam: examInput.value,
                subject: subject,
                chapter: chapter,
                marks: marksInput.value,
                questionType: questionTypeInput.value,
                questionCount: questionCountInput.value,
                language: languageInput.value
            };

            generateBtn.disabled = true;
            generateBtn.textContent = "Generating...";

            showStatus("Connecting to STUDYGEN AI...", false);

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

                console.log("HTTP Status:", response.status);
                console.log("Server Response:", responseText);

                let data;

                try {
                    data = JSON.parse(responseText);
                } catch (error) {
                    throw new Error(
                        "Invalid server response. HTTP " +
                        response.status +
                        ". Response: " +
                        responseText.substring(0, 250)
                    );
                }

                if (!response.ok) {
                    throw new Error(
                        data.error || "Server error: HTTP " + response.status
                    );
                }

                if (!data.success) {
                    throw new Error(
                        data.error || "Gemini generation failed."
                    );
                }

                generatedResult = data.result || "";

                if (!generatedResult.trim()) {
                    throw new Error("Gemini returned an empty answer.");
                }

                resultContent.textContent = generatedResult;

                resultMeta.textContent =
                    "Exam: " + settings.exam +
                    " | Subject: " + settings.subject +
                    " | Chapter: " + settings.chapter +
                    " | Language: " + settings.language;

                showSection(resultsSection);

                showStatus("Questions generated successfully!", false);

            } catch (error) {

                console.error("Generation Error:", error);

                showStatus(error.message, true);

            } finally {

                generateBtn.disabled = false;
                generateBtn.textContent = "Generate Questions";

            }

        });

    }

    }

    // ----------------------------------
    // COPY QUESTIONS
    // ----------------------------------

    if (copyBtn) {

        copyBtn.addEventListener("click", async function () {

            if (!generatedResult) {
                alert("Please generate questions first.");
                return;
            }

            try {

                if (navigator.clipboard && window.isSecureContext) {

                    await navigator.clipboard.writeText(generatedResult);

                } else {

                    const temporaryTextArea = document.createElement("textarea");

                    temporaryTextArea.value = generatedResult;
                    temporaryTextArea.style.position = "fixed";
                    temporaryTextArea.style.left = "-9999px";

                    document.body.appendChild(temporaryTextArea);

                    temporaryTextArea.select();

                    const copied = document.execCommand("copy");

                    temporaryTextArea.remove();

                    if (!copied) {
                        throw new Error("Copy command was not successful.");
                    }

                }

                alert("Questions copied successfully!");

            } catch (error) {

                console.error("Copy error:", error);
                alert("Unable to copy. Please select the text and copy manually.");

            }

        });

    }

    // ----------------------------------
    // HTML ESCAPE FOR PRINT WINDOW
    // ----------------------------------

    function escapeHTML(value) {

        return String(value).replace(/[&<>"']/g, function (character) {

            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            };

            return entities[character];

        });

    }

    // ----------------------------------
    // PRINT / SAVE AS PDF
    // ----------------------------------

    function printQuestions() {

        if (!generatedResult) {
            alert("Please generate questions first.");
            return;
        }

        const printWindow = window.open("", "_blank");

        if (!printWindow) {
            alert("Allow pop-ups in your browser to print or save the PDF.");
            return;
        }

        const safeResult = escapeHTML(generatedResult);
        const safeMeta = escapeHTML(resultMeta.textContent);

        printWindow.document.open();

        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">

                <title>STUDYGEN AI Questions</title>

                <style>
                    body {
                        font-family: Arial, sans-serif;
                        padding: 35px;
                        color: #222;
                        line-height: 1.7;
                    }

                    h1 {
                        text-align: center;
                        margin-bottom: 15px;
                    }

                    .meta {
                        text-align: center;
                        color: #555;
                        margin-bottom: 25px;
                    }

                    pre {
                        white-space: pre-wrap;
                        overflow-wrap: break-word;
                        font-family: Arial, sans-serif;
                        font-size: 14px;
                        line-height: 1.7;
                    }

                    @media print {
                        body {
                            padding: 15px;
                        }
                    }
                </style>
            </head>

            <body>

                <h1>STUDYGEN AI</h1>

                <p class="meta">${safeMeta}</p>

                <pre>${safeResult}</pre>

            </body>
            </html>
        `);

        printWindow.document.close();

        printWindow.focus();

        setTimeout(function () {
            printWindow.print();
        }, 500);

    }

    if (downloadBtn) {
        downloadBtn.addEventListener("click", printQuestions);
    }

    if (printBtn) {
        printBtn.addEventListener("click", printQuestions);
    }

    // ----------------------------------
    // NEW GENERATION
    // ----------------------------------

    if (newGenerationBtn) {

        newGenerationBtn.addEventListener("click", function () {

            generatedResult = "";

            if (resultContent) {
                resultContent.textContent =
                    "Your generated questions will appear here.";
            }

            if (resultMeta) {
                resultMeta.textContent = "";
            }

            showSection(generatorSection);

        });

    }

    // ----------------------------------
    // INITIAL SCREEN
    // ----------------------------------

    showSection(dashboardSection);

    console.log("STUDYGEN AI JavaScript loaded successfully.");

});
