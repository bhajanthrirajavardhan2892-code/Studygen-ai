
"use strict";

// ==============================================
// STUDYGEN AI - COMPLETE JAVASCRIPT
// GEMINI AI + PDF UPLOAD + CLEAN ANSWERS
// ==============================================

document.addEventListener("DOMContentLoaded", function () {

    // ==========================================
    // 1. HTML ELEMENTS
    // ==========================================

    const subjectInput = document.getElementById("subject");
    const chapterInput = document.getElementById("chapter");

    const notesFileInput = document.getElementById("notesFile");
    const notesFileName = document.getElementById("notesFileName");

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

    let uploadedFile = null;
    let generatedResult = "";


    // ==========================================
    // 2. STATUS MESSAGE
    // ==========================================

    function showStatus(message, type = "info") {

        if (!statusMessage) return;

        statusMessage.textContent = message;
        statusMessage.className = "status-message " + type;

    }


    // ==========================================
    // 3. CLEAN GEMINI RESPONSE
    // ==========================================

    function cleanAIResponse(text) {

        if (typeof text !== "string") {
            return "";
        }

        let cleaned = text;

        // Remove Markdown code fences
        cleaned = cleaned.replace(/```[a-zA-Z]*\s*/g, "");
        cleaned = cleaned.replace(/```/g, "");

        // Remove Markdown heading symbols
        cleaned = cleaned.replace(/^#{1,6}\s*/gm, "");

        // Remove bold and italic markers
        cleaned = cleaned.replace(/\*\*/g, "");
        cleaned = cleaned.replace(/\*/g, "");

        // Remove underscore emphasis markers
        cleaned = cleaned.replace(/__/g, "");
        cleaned = cleaned.replace(/_/g, "");

        // Remove Markdown horizontal lines
        cleaned = cleaned.replace(/^\s*[-*_]{3,}\s*$/gm, "");

        // Remove Markdown blockquote symbols
        cleaned = cleaned.replace(/^\s*>\s?/gm, "");

        // Remove Markdown bullet symbols
        cleaned = cleaned.replace(/^\s*[-+]\s+/gm, "");

        // Remove Markdown link formatting but keep link text
        cleaned = cleaned.replace(
            /\[([^\]]+)\]\([^)]+\)/g,
            "$1"
        );

        // Remove unnecessary empty lines
        cleaned = cleaned.replace(/\n{3,}/g, "\n\n");

        // Remove spaces at the beginning and end
        cleaned = cleaned.trim();

        return cleaned;

    }


    // ==========================================
    // 4. NAVIGATION
    // ==========================================

    function showSection(sectionName) {

        document.querySelectorAll("[data-section-content]")
            .forEach(function (section) {

                section.classList.add("hidden");

            });

        const target = document.getElementById(sectionName);

        if (target) {
            target.classList.remove("hidden");
        } else {
            console.error("Section not found:", sectionName);
        }

        document.querySelectorAll("[data-section]")
            .forEach(function (button) {

                button.classList.remove("active");

                if (button.dataset.section === sectionName) {
                    button.classList.add("active");
                }

            });

    }


    document.querySelectorAll("[data-section]")
        .forEach(function (button) {

            button.addEventListener("click", function () {

                showSection(button.dataset.section);

            });

        });


    // ==========================================
    // 5. DASHBOARD START BUTTON
    // ==========================================

    const startBtn = document.getElementById("startBtn");

    if (startBtn) {

        startBtn.addEventListener("click", function () {

            showSection("generatorSection");

        });

    }


    // ==========================================
    // 6. EXAM CATEGORY BUTTONS
    // ==========================================

    document.querySelectorAll(".exam-card")
        .forEach(function (card) {

            card.addEventListener("click", function () {

                showSection("generatorSection");

                const examName = card.dataset.exam;

                if (examName && subjectInput) {
                    subjectInput.value = examName;
                }

            });

        });


    // ==========================================
    // 7. EXAM TYPE
    // ==========================================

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


    // ==========================================
    // 8. PDF UPLOAD
    // ==========================================

    if (notesFileInput) {

        notesFileInput.addEventListener("change", function () {

            uploadedFile = notesFileInput.files[0] || null;

            if (!uploadedFile) {

                if (notesFileName) {
                    notesFileName.textContent = "No file selected";
                }

                return;

            }

            if (
                uploadedFile.type !== "application/pdf" &&
                !uploadedFile.name.toLowerCase().endsWith(".pdf")
            ) {

                showStatus("Please upload a PDF file only.", "error");

                notesFileInput.value = "";
                uploadedFile = null;

                return;

            }

            if (uploadedFile.size > 10 * 1024 * 1024) {

                showStatus(
                    "PDF file must be smaller than 10 MB.",
                    "error"
                );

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


    // ==========================================
    // 9. EXTRACT PDF TEXT
    // ==========================================

    async function extractPDFText(file) {

        if (!window.pdfjsLib) {

            throw new Error(
                "PDF.js library is not loaded. Check index.html."
            );

        }

        pdfjsLib.GlobalWorkerOptions.workerSrc =
            "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

        const arrayBuffer = await file.arrayBuffer();

        const pdf = await pdfjsLib.getDocument({

            data: new Uint8Array(arrayBuffer)

        }).promise;

        let extractedText = "";

        for (
            let pageNumber = 1;
            pageNumber <= pdf.numPages;
            pageNumber++
        ) {

            const page = await pdf.getPage(pageNumber);

            const textContent = await page.getTextContent();

            const pageText = textContent.items
                .map(function (item) {

                    return item.str;

                })
                .join(" ");

            extractedText += pageText + "\n";

            if (extractedText.length > 100000) {

                extractedText = extractedText.substring(0, 100000);

                break;

            }

        }

        if (!extractedText.trim()) {

            throw new Error(
                "No readable text found in the PDF. Please upload a text-based PDF."
            );

        }

        return extractedText;

    }


    // ==========================================
    // 10. GET USER SETTINGS
    // ==========================================

    function getSettings() {

        const examType = document.querySelector(
            'input[name="examType"]:checked'
        );

        const competitiveExam = document.getElementById(
            "competitiveExam"
        );

        return {

            examType: examType
                ? examType.value
                : "normal",

            competitiveExam: competitiveExam
                ? competitiveExam.value
                : "",

            subject: subjectInput
                ? subjectInput.value.trim()
                : "",

            chapter: chapterInput
                ? chapterInput.value.trim()
                : "",

            marks: marksSelect
                ? marksSelect.value
                : "All Marks",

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


    // ==========================================
    // 11. GENERATE QUESTIONS USING GEMINI
    // ==========================================

    if (generateBtn) {

        generateBtn.addEventListener("click", async function () {

            try {

                const settings = getSettings();

                if (!settings.subject) {

                    showStatus(
                        "Please enter your subject name.",
                        "error"
                    );

                    return;

                }

                if (!uploadedFile) {

                    showStatus(
                        "Please upload your PDF notes.",
                        "error"
                    );

                    return;

                }

                generateBtn.disabled = true;

                generateBtn.textContent = "Generating...";

                showStatus("Reading your PDF notes...", "info");

                const notesText = await extractPDFText(uploadedFile);

                showStatus(
                    "Generating questions using Gemini AI...",
                    "info"
                );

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
                        "Gemini API request failed."
                    );

                }

                if (!data.result) {

                    throw new Error(
                        "Gemini returned an empty response."
                    );

                }

                // Clean generated AI response
                generatedResult = cleanAIResponse(data.result);

                if (!generatedResult) {

                    throw new Error(
                        "No readable answer was generated."
                    );

                }

                displayResults(data);

                showStatus(
                    "Questions and answers generated successfully!",
                    "success"
                );

                showSection("resultsSection");

            } catch (error) {

                console.error("Generation error:", error);

                showStatus(error.message, "error");

            } finally {

                generateBtn.disabled = false;

                generateBtn.textContent = "✨ Generate Questions";

            }

        });

    }


    // ==========================================
    // 12. DISPLAY CLEAN RESULTS
    // ==========================================

    function displayResults(data) {

        if (resultMeta) {

            const settings = getSettings();

            resultMeta.textContent =
                "Subject: " + settings.subject +
                " | Chapter: " + (settings.chapter || "All Chapters") +
                " | Questions: " + settings.questionCount;

        }

        if (resultContent) {

            resultContent.textContent = generatedResult;

        }

        if (sourceList) {

            sourceList.innerHTML = "";

            const sources = Array.isArray(data.sources)
                ? data.sources
                : ["Uploaded PDF Notes"];

            sources.forEach(function (source) {

                const li = document.createElement("li");

                li.textContent = source;

                sourceList.appendChild(li);

            });

        }

    }


    // ==========================================
    // 13. COPY BUTTON
    // ==========================================

    if (copyBtn) {

        copyBtn.addEventListener("click", async function () {

            if (!generatedResult) {

                showStatus(
                    "Please generate questions first.",
                    "error"
                );

                return;

            }

            try {

                await navigator.clipboard.writeText(generatedResult);

                showStatus(
                    "Questions copied successfully!",
                    "success"
                );

            } catch (error) {

                console.error("Copy error:", error);

                showStatus(
                    "Copy failed. Please use HTTPS and try again.",
                    "error"
                );

            }

        });

    }


    // ==========================================
    // 14. DOWNLOAD PDF BUTTON
    // ==========================================

    if (downloadBtn) {

        downloadBtn.addEventListener("click", function () {

            if (!generatedResult) {

                showStatus(
                    "Please generate questions first.",
                    "error"
                );

                return;

            }

            if (!window.jspdf || !window.jspdf.jsPDF) {

                showStatus(
                    "PDF library is not loaded. Refresh the page.",
                    "error"
                );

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

                // Document title
                doc.setFont("helvetica", "bold");
                doc.setFontSize(21);

                doc.text(
                    "STUDYGEN AI",
                    pageWidth / 2,
                    y,
                    { align: "center" }
                );

                y += 9;

                doc.setFont("helvetica", "normal");
                doc.setFontSize(11);

                doc.text(
                    "GENERATED QUESTIONS AND ANSWERS",
                    pageWidth / 2,
                    y,
                    { align: "center" }
                );

                y += 13;

                // Subject information
                const settings = getSettings();

                doc.setFont("helvetica", "bold");
                doc.setFontSize(11);

                doc.text(
                    "Subject: " + settings.subject,
                    margin,
                    y
                );

                y += 7;

                doc.text(
                    "Chapter: " + (settings.chapter || "All Chapters"),
                    margin,
                    y
                );

                y += 7;

                doc.text(
                    "Language: " + settings.language,
                    margin,
                    y
                );

                y += 10;

                doc.setDrawColor(120, 130, 150);

                doc.line(
                    margin,
                    y,
                    pageWidth - margin,
                    y
                );

                y += 10;

                // Clean the content again before PDF creation
                const cleanText = cleanAIResponse(generatedResult);

                // Add answer text
                doc.setFont("helvetica", "normal");
                doc.setFontSize(10);

                const paragraphs = cleanText.split("\n");

                paragraphs.forEach(function (paragraph) {

                    if (!paragraph.trim()) {

                        y += 4;

                        return;

                    }

                    const lines = doc.splitTextToSize(
                        paragraph,
                        usableWidth
                    );

                    lines.forEach(function (line) {

                        if (y > pageHeight - margin - 10) {

                            doc.addPage();

                            y = 20;

                        }

                        doc.text(line, margin, y);

                        y += 6;

                    });

                });

                // Add page numbers
                const totalPages = doc.internal.getNumberOfPages();

                for (let page = 1; page <= totalPages; page++) {

                    doc.setPage(page);

                    doc.setFont("helvetica", "normal");

                    doc.setFontSize(8);

                    doc.setTextColor(120);

                    doc.text(
                        "STUDYGEN AI | Page " + page + " of " + totalPages,
                        pageWidth / 2,
                        pageHeight - 10,
                        { align: "center" }
                    );

                }

                // Download PDF
                doc.save("STUDYGEN_AI_Questions.pdf");

                showStatus(
                    "Your PDF has been downloaded successfully!",
                    "success"
                );

            } catch (error) {

                console.error("PDF error:", error);

                showStatus(
                    "PDF download failed: " + error.message,
                    "error"
                );

            }

        });

    }


    // ==========================================
    // 15. PRINT BUTTON
    // ======================================
