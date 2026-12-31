
document.addEventListener("DOMContentLoaded", function () {
    "use strict";

    // Get HTML elements
    const startBtn = document.getElementById("startBtn");
    const generateBtn = document.getElementById("generateBtn");
    const copyBtn = document.getElementById("copyBtn");
    const downloadBtn = document.getElementById("downloadBtn");
    const printBtn = document.getElementById("printBtn");
    const newGenerationBtn = document.getElementById("newGenerationBtn");

    const dashboardSection = document.getElementById("dashboardSection");
    const generatorSection = document.getElementById("generatorSection");
    const resultsSection = document.getElementById("resultsSection");

    const subjectInput = document.getElementById("subject");
    const chapterInput = document.getElementById("chapter");
    const notesFile = document.getElementById("notesFile");
    const notesFileName = document.getElementById("notesFileName");

    const marksInput = document.getElementById("marks");
    const questionTypeInput = document.getElementById("questionType");
    const questionCountInput = document.getElementById("questionCount");
    const languageInput = document.getElementById("language");

    const statusMessage = document.getElementById("statusMessage");
    const resultContent = document.getElementById("resultContent");
    const resultMeta = document.getElementById("resultMeta");

    // Application data
    let notesText = "";
    let generatedResult = "";

    // Show one section and hide others
    function showSection(section) {
        [dashboardSection, generatorSection, resultsSection].forEach(function (item) {
            if (item) item.style.display = "none";
        });

        if (section) {
            section.style.display = "block";
        }

        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function showStatus(message, isError) {
        if (!statusMessage) return;

        statusMessage.textContent = message;
        statusMessage.style.color = isError ? "#ff6b6b" : "#8be9a8";
        statusMessage.style.display = "block";
    }

    // Dashboard navigation
    document.querySelectorAll("[data-section]").forEach(function (button) {
        button.addEventListener("click", function () {
            const sectionName = button.dataset.section;

            if (sectionName === "dashboard") {
                showSection(dashboardSection);
            } else if (sectionName === "generator") {
                showSection(generatorSection);
            } else if (sectionName === "results") {
                showSection(resultsSection);
            }
        });
    });

    // Start generating button
    if (startBtn) {
        startBtn.addEventListener("click", function () {
            showSection(generatorSection);
        });
    }

    // Exam cards
    document.querySelectorAll("[data-exam]").forEach(function (card) {
        card.addEventListener("click", function () {
            const exam = card.dataset.exam;

            const competitiveOptions = document.getElementById("competitiveOptions");
            const competitiveExam = document.getElementById("competitiveExam");

            if (competitiveOptions) {
                competitiveOptions.style.display = "block";
            }

            if (competitiveExam) {
                competitiveExam.value = exam;
            }

            showSection(generatorSection);
        });
    });

    // PDF upload and text extraction
    if (notesFile) {
        notesFile.addEventListener("change", async function () {
            const file = notesFile.files[0];

            if (!file) return;

            if (file.type !== "application/pdf") {
                showStatus("Please upload a PDF file.", true);
                notesFile.value = "";
                return;
            }

            if (notesFileName) {
                notesFileName.textContent = file.name;
            }

            if (!window.pdfjsLib) {
                showStatus("PDF reader library could not load. Refresh the page and try again.", true);
                return;
            }

            try {
                showStatus("Reading your PDF...", false);

                const pdfData = await file.arrayBuffer();

                pdfjsLib.GlobalWorkerOptions.workerSrc =
                    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

                const pdf = await pdfjsLib.getDocument({
                    data: pdfData
                }).promise;

                let extractedText = "";

                for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
                    const page = await pdf.getPage(pageNumber);
                    const content = await page.getTextContent();

                    const pageText = content.items
                        .map(function (item) {
                            return item.str;
                        })
                        .join(" ");

                    extractedText += pageText + "\n";
                }

                notesText = extractedText.trim();

                if (!notesText) {
                    showStatus("No readable text found in this PDF. Try a text-based PDF.", true);
                    return;
                }

                showStatus("PDF uploaded successfully. You can generate questions now.", false);

            } catch (error) {
                console.error("PDF error:", error);
                showStatus("Unable to read PDF. Please try another PDF file.", true);
            }
        });
    }

    // Generate questions
    if (generateBtn) {
        generateBtn.addEventListener("click", async function () {

            const subject = subjectInput ? subjectInput.value.trim() : "";
            const chapter = chapterInput ? chapterInput.value.trim() : "";

            if (!subject || !chapter) {
                showStatus("Please enter subject and chapter.", true);
                return;
            }

            if (!notesText) {
                showStatus("Please upload your PDF notes first.", true);
                return;
            }

            const examElement = document.getElementById("competitiveExam");

            const settings = {
                exam: examElement && examElement.value
                    ? examElement.value
                    : "Normal Exam",

                subject: subject,
                chapter: chapter,

                marks: marksInput ? marksInput.value : "All Marks",

                questionType: questionTypeInput
                    ? questionTypeInput.value
                    : "Both",

                questionCount: questionCountInput
                    ? questionCountInput.value
                    : "10",

                language: languageInput
                    ? languageInput.value
                    : "Simple English"
            };

            generateBtn.disabled = true;
            generateBtn.textContent = "Generating Questions...";

            showStatus("STUDYGEN AI is preparing your questions. Please wait.", false);

            try {
                const response = await fetch("/api/generate", {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        settings: settings,
                        notesText: notesText
                    })
                });

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(data.error || "Question generation failed.");
                }

                generatedResult = data.result || "";

                if (!generatedResult) {
                    throw new Error("AI returned an empty result.");
                }

                if (resultContent) {
                    resultContent.textContent = generatedResult;
                    resultContent.style.whiteSpace = "pre-wrap";
                }

                if (resultMeta) {
                    resultMeta.textContent =
                        subject + " | " + chapter + " | " + settings.language;
                }

                showSection(resultsSection);

                showStatus("Questions generated successfully!", false);

            } catch (error) {
                console.error("Generation error:", error);
                showStatus(error.message || "Something went wrong. Please try again.", true);

            } finally {
                generateBtn.disabled = false;
                generateBtn.textContent = "Generate Questions";
            }
        });
    }

    // Copy generated questions
    if (copyBtn) {
        copyBtn.addEventListener("click", async function () {
            if (!generatedResult) {
                alert("Generate questions first.");
                return;
            }

            try {
                await navigator.clipboard.writeText(generatedResult);
                alert("Questions copied successfully!");
            } catch (error) {
                console.error(error);
                alert("Copy failed. Please select and copy the text manually.");
            }
        });
    }

    // Download / print PDF
    function printResults() {
        if (!generatedResult) {
            alert("Generate questions first.");
            return;
        }

        const printWindow = window.open("", "_blank");

        if (!printWindow) {
            alert("Please allow pop-ups to save your PDF.");
            return;
        }

        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>STUDYGEN AI - Exam Questions</title>
                <style>
                    body {
                        font-family: Arial, sans-serif;
                        padding: 35px;
                        line-height: 1.7;
                        color: #222;
                    }

                    h1 {
                        text-align: center;
                    }

                    pre {
                        white-space: pre-wrap;
                        overflow-wrap: break-word;
                        font-family: Arial, sans-serif;
                        font-size: 14px;
                    }
                </style>
            </head>
            <body>
                <h1>STUDYGEN AI</h1>
                <pre>${escapeHTML(generatedResult)}</pre>
            </body>
            </html>
        `);

        printWindow.document.close();

        printWindow.onload = function () {
            printWindow.focus();
            printWindow.print();
        };
    }

    function escapeHTML(text) {
        return String(text).replace(/[&<>"']/g, function (character) {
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

    if (downloadBtn) {
        downloadBtn.addEventListener("click", printResults);
    }

    if (printBtn) {
        printBtn.addEventListener("click", printResults);
    }

    // New generation
    if (newGenerationBtn) {
        newGenerationBtn.addEventListener("click", function () {
            generatedResult = "";

            if (resultContent) resultContent.textContent = "";
            if (resultMeta) resultMeta.textContent = "";

            showSection(generatorSection);
        });
    }

    // Initial screen
    showSection(dashboardSection);

    console.log("STUDYGEN AI JavaScript loaded successfully.");
});
