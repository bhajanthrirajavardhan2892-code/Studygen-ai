
"use strict";

// ============================================
// STUDYGEN AI - FRONTEND JAVASCRIPT
// Google Gemini API + PDF.js
// ============================================

document.addEventListener("DOMContentLoaded", function () {

    // ----------------------------------------
    // 1. GET HTML ELEMENTS
    // ----------------------------------------

    const subjectInput = document.getElementById("subject");
    const chapterInput = document.getElementById("chapter");
    const notesFileInput = document.getElementById("notesFile");

    const marksSelect = document.getElementById("marks");
    const questionTypeSelect = document.getElementById("questionType");
    const questionCountSelect = document.getElementById("questionCount");
    const languageSelect = document.getElementById("language");

    const generateBtn = document.getElementById("generateBtn");
    const statusMessage = document.getElementById("statusMessage");

    const resultMeta = document.getElementById("resultMeta");
    const resultContent = document.getElementById("resultContent");
    const sourceList = document.getElementById("sourceList");

    const copyBtn = document.getElementById("copyBtn");
    const downloadBtn = document.getElementById("downloadBtn");
    const printBtn = document.getElementById("printBtn");
    const newGenerationBtn = document.getElementById("newGenerationBtn");

    const notesFileName = document.getElementById("notesFileName");

    let generatedResult = "";
    let uploadedFile = null;


    // ----------------------------------------
    // 2. CHECK REQUIRED ELEMENTS
    // ----------------------------------------

    if (!generateBtn) {
        console.error("Generate button not found. Check generateBtn ID.");
    }

    function showStatus(message, type = "info") {

        if (!statusMessage) return;

        statusMessage.textContent = message;

        statusMessage.className = "status-message";

        if (type === "error") {
            statusMessage.classList.add("error");
        }

        if (type === "success") {
            statusMessage.classList.add("success");
        }

        if (type === "info") {
            statusMessage.classList.add("info");
        }
    }


    // ----------------------------------------
    // 3. NAVIGATION BUTTONS
    // ----------------------------------------

    function showSection(sectionName) {

        const sections = document.querySelectorAll(
            "[data-section-content]"
        );

        sections.forEach(function (section) {
            section.classList.add("hidden");
        });

        const target = document.getElementById(sectionName);

        if (target) {
            target.classList.remove("hidden");
        } else {
            console.warn("Section not found:", sectionName);
        }

        document.querySelectorAll("[data-section]").forEach(function (button) {
            button.classList.remove("active");

            if (button.dataset.section === sectionName) {
                button.classList.add("active");
            }
        });
    }

    document.querySelectorAll("[data-section]").forEach(function (button) {

        button.addEventListener("click", function () {

            const sectionName = button.dataset.section;

            if (sectionName) {
                showSection(sectionName);
            }

        });

    });


    // ----------------------------------------
    // 4. DASHBOARD START BUTTON
    // ----------------------------------------

    const startBtn = document.getElementById("startBtn");

    if (startBtn) {
        startBtn.addEventListener("click", function () {
            showSection("generatorSection");
        });
    }


    // ----------------------------------------
    // 5. EXAM CATEGORY BUTTONS
    // ----------------------------------------

    document.querySelectorAll(".exam-card").forEach(function (card) {

        card.addEventListener("click", function () {

            showSection("generatorSection");

            const examName = card.dataset.exam;

            if (examName && subjectInput) {
                subjectInput.value = examName;
            }

        });

    });


    // ----------------------------------------
    // 6. EXAM TYPE OPTIONS
    // ----------------------------------------

    const examTypeInputs = document.querySelectorAll(
        'input[name="examType"]'
    );

    const competitiveOptions = document.getElementById(
        "competitiveOptions"
    );

    function updateExamOptions() {

        const selected = document.querySelector(
            'input[name="examType"]:checked'
        );

        if (!selected || !competitiveOptions) return;

        if (selected.value === "competitive") {
            competitiveOptions.classList.remove("hidden");
        } else {
            competitiveOptions.classList.add("hidden");
        }

    }

    examTypeInputs.forEach(function (input) {
        input.addEventListener("change", updateExamOptions);
    });

    updateExamOptions();


    // ----------------------------------------
    // 7. PDF FILE UPLOAD
    // ----------------------------------------

    if (notesFileInput) {

        notesFileInput.addEventListener("change", function () {

            uploadedFile = notesFileInput.files[0] || null;

            if (!uploadedFile) {
                if (notesFileName) {
                    notesFileName.textContent = "No file selected";
                }
                return;
            }

            if (uploadedFile.type !== "application/pdf") {

                showStatus("Please upload a PDF file only.", "error");

                notesFileInput.value = "";
                uploadedFile = null;

                if (notesFileName) {
                    notesFileName.textContent = "No file selected";
                }

                return;
            }

            if (uploadedFile.size > 10 * 1024 * 1024) {

                showStatus("PDF size must be less than 10 MB.", "error");

                notesFileInput.value = "";
                uploadedFile = null;

                return;
            }

            if (notesFileName) {
                notesFileName.textContent = uploadedFile.name;
            }

            showStatus("PDF uploaded successfully.", "success");

        });

    }


    // ----------------------------------------
    // 8. EXTRACT TEXT FROM PDF
    // ----------------------------------------

    async function extractPDFText(file) {

        if (!window.pdfjsLib) {
            throw new Error(
                "PDF.js is not loaded. Check your PDF.js script link in index.html."
            );
        }

        pdfjsLib.GlobalWorkerOptions.workerSrc =
            "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

        const arrayBuffer = await file.arrayBuffer();

        const pdf = await pdfjsLib.getDocument({
            data: new Uint8Array(arrayBuffer)
        }).promise;

        let extractedText = "";

        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {

            const page = await pdf.getPage(pageNumber);

            const textContent = await page.getTextContent();

            const pageText = textContent.items
                .map(function (item) {
                    return item.str;
                })
                .join(" ");

            extractedText += pageText + "\n";

            if (extractedText.length > 120000) {
                extractedText = extractedText.substring(0, 120000);
                break;
            }

        }

        if (!extractedText.trim()) {
            throw new Error(
                "No readable text found in this PDF. Try a text-based PDF."
            );
        }

        return extractedText;

    }


    // ----------------------------------------
    // 9. GET USER SETTINGS
    // ----------------------------------------

    function getSettings() {

        const examType = document.querySelector(
            'input[name="examType"]:checked'
        );

        const competitiveExam = document.getElementById(
            "competitiveExam"
        );

        return {

            examType: examType ? examType.value : "normal",

            competitiveExam: competitiveExam
                ? competitiveExam.value
                : "",

            subject: subjectInput ? subjectInput.value.trim() : "",

            chapter: chapterInput ? chapterInput.value.trim() : "",

            marks: marksSelect ? marksSelect.value : "All Marks",

            questionType: questionTypeSelect
                ? questionTypeSelect.value
                : "Both",

            questionCount: questionCountSelect
                ? Number(questionCountSelect.value)
                : 10,

            language: languageSelect
                ? languageSelect.value
                : "Simple English"

        };

    }


    // ----------------------------------------
    // 10. GENERATE QUESTIONS USING BACKEND
    // ----------------------------------------

    if (generateBtn) {

        generateBtn.addEventListener("click", async function () {

            try {

                const settings = getSettings();

                if (!settings.subject) {
                    showStatus("Please enter your subject name.", "error");
                    return;
                }

                if (!uploadedFile) {
                    showStatus("Please upload your PDF notes.", "error");
                    return;
                }

                generateBtn.disabled = true;
                generateBtn.textContent = "Generating...";

                showStatus("Reading your PDF notes...", "info");

                const notesText = await extractPDFText(uploadedFile);

                showStatus("Generating questions using Gemini AI...", "info");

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

                if (!response.ok) {

                    throw new Error(
                        data.details ||
                        data.error ||
                        "Failed to generate questions."
                    );

                }

                if (!data.result) {
                    throw new Error("Gemini returned an empty response.");
                }

                generatedResult = data.result;

                displayResults(data);

                showStatus("Questions generated successfully!", "success");

                showSection("resultsSection");

            } catch (error) {

                console.error("Generation error:", error);

                showStatus(error.message, "error");

            } finally {

                generateBtn.disabled = false;
                generateBtn.textContent = "Generate Questions";

            }

        });

    }


    // ----------------------------------------
    // 11. DISPLAY GENERATED RESULTS
    // ----------------------------------------

    function displayResults(data) {

        if (resultMeta) {

            resultMeta.textContent =
                "Subject: " + getSettings().subject +
                " | Questions: " + getSettings().questionCount;

        }

        if (resultContent) {

            resultContent.textContent = data.result;

        }

        if (sourceList) {

            sourceList.innerHTML = "";

            if (Array.isArray(data.sources)) {

                data.sources.forEach(function (source) {

                    const li = document.createElement("li");

                    li.textContent = source;

                    sourceList.appendChild(li);

                });

            }

        }

    }


    // ----------------------------------------
    // 12. COPY BUTTON
    // ----------------------------------------

    if (copyBtn) {

        copyBtn.addEventListener("click", async function () {

            if (!generatedResult) {
                showStatus("Generate questions first.", "error");
                return;
            }

            try {

                await navigator.clipboard.writeText(generatedResult);

                showStatus("Results copied successfully!", "success");

            } catch (error) {

                console.error("Copy error:", error);

                showStatus(
                    "Copy failed. Open the website using HTTPS and try again.",
                    "error"
                );

            }

        });

    }


    // ----------------------------------------
    // 13. DOWNLOAD BUTTON
    // ----------------------------------------


// ============================================
// DOWNLOAD GENERATED QUESTIONS AS PDF
// ============================================

if (downloadBtn) {

    downloadBtn.addEventListener("click", function () {

        if (!generatedResult) {
            showStatus("Please generate questions first.", "error");
            return;
        }

        if (!window.jspdf || !window.jspdf.jsPDF) {
            showStatus("PDF library is not loaded. Refresh the page.", "error");
            return;
        }

        try {

            const { jsPDF } = window.jspdf;

            const doc = new jsPDF({
                orientation: "portrait",
                unit: "mm",
                format: "a4"
            });

            const pageWidth = 210;
            const pageHeight = 297;
            const margin = 18;
            const usableWidth = pageWidth - margin * 2;

            let y = 20;

            // Title
            doc.setFont("helvetica", "bold");
            doc.setFontSize(20);
            doc.text("STUDYGEN AI", pageWidth / 2, y, {
                align: "center"
            });

            y += 9;

            doc.setFontSize(11);
            doc.setFont("helvetica", "normal");
            doc.text("Generated Exam Questions and Answers",
                pageWidth / 2, y, {
                    align: "center"
                });

            y += 12;

            // Subject details
            doc.setFont("helvetica", "bold");
            doc.setFontSize(11);

            const subject = getSettings().subject;
            const chapter = getSettings().chapter || "All Chapters";

            doc.text("Subject: " + subject, margin, y);

            y += 7;

            doc.text("Chapter: " + chapter, margin, y);

            y += 12;

            // Separator line
            doc.setDrawColor(120, 130, 150);
            doc.line(margin, y, pageWidth - margin, y);

            y += 10;

            // Main content
            doc.setFont("helvetica", "normal");
            doc.setFontSize(10);

            const lines = doc.splitTextToSize(
                generatedResult,
                usableWidth
            );

            lines.forEach(function (line) {

                if (y > pageHeight - margin) {
                    doc.addPage();
                    y = 20;
                }

                doc.text(line, margin, y);

                y += 6;

            });

            // Footer on every page
            const totalPages = doc.internal.getNumberOfPages();

            for (let i = 1; i <= totalPages; i++) {

                doc.setPage(i);

                doc.setFontSize(8);
                doc.setTextColor(120);

                doc.text(
                    "STUDYGEN AI | Page " + i + " of " + totalPages,
                    pageWidth / 2,
                    pageHeight - 10,
                    { align: "center" }
                );

            }

            // Download PDF
            doc.save("STUDYGEN_AI_Questions.pdf");

            showStatus("Your PDF has been downloaded successfully!", "success");

        } catch (error) {

            console.error("PDF Download Error:", error);

            showStatus("Unable to create PDF: " + error.message, "error");

        }

    });

}




    // ----------------------------------------
    // 14. PRINT BUTTON
    // ----------------------------------------

    if (printBtn) {

        printBtn.addEventListener("click", function () {

            if (!generatedResult) {
                showStatus("Generate questions first.", "error");
                return;
            }

            const printWindow = window.open("", "_blank");

            if (!printWindow) {
                showStatus("Allow pop-ups to print your results.", "error");
                return;
            }

            const safeContent = generatedResult.replace(
                /[&<>"']/g,
                function (character) {
                    return {
                        "&": "&amp;",
                        "<": "&lt;",
                        ">": "&gt;",
                        '"': "&quot;",
                        "'": "&#39;"
                    }[character];
                }
            );

            printWindow.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>STUDYGEN AI Results</title>
                    <style>
                        body {
                            font-family: Arial, sans-serif;
                            padding: 30px;
                            line-height: 1.7;
                        }

                        pre {
                            white-space: pre-wrap;
                            overflow-wrap: break-word;
                            font-family: Arial, sans-serif;
                        }

                        h1 {
                            text-align: center;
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

    }


    // ----------------------------------------
    // 15. NEW GENERATION BUTTON
    // ----------------------------------------

    if (newGenerationBtn) {

        newGenerationBtn.addEventListener("click", function () {

            generatedResult = "";

            if (resultContent) {
                resultContent.textContent = "";
            }

            if (resultMeta) {
                resultMeta.textContent = "";
            }

            if (sourceList) {
                sourceList.innerHTML = "";
            }

            showSection("generatorSection");

            showStatus("Ready to generate new questions.", "info");

        });

    }


    // ----------------------------------------
    // 16. INITIALIZE WEBSITE
    // ----------------------------------------

    updateExamOptions();

    console.log("STUDYGEN AI JavaScript loaded successfully!");

});
