
"use strict";

document.addEventListener("DOMContentLoaded", function () {

    // ==========================================
    // ELEMENTS
    // ==========================================

    const dashboardSection = document.getElementById("dashboardSection");
    const generatorSection = document.getElementById("generatorSection");
    const resultsSection = document.getElementById("resultsSection");

    const startBtn = document.getElementById("startBtn");
    const generateBtn = document.getElementById("generateBtn");
    const copyBtn = document.getElementById("copyBtn");
    const downloadBtn = document.getElementById("downloadBtn");
    const printBtn = document.getElementById("printBtn");
    const newGenerationBtn = document.getElementById("newGenerationBtn");
    const clearBtn = document.getElementById("clearBtn");

    const subjectInput = document.getElementById("subject");
    const chapterInput = document.getElementById("chapter");
    const examInput = document.getElementById("competitiveExam");
    const examCategoryInput = document.getElementById("examCategory");

    const marksInput = document.getElementById("marks");
    const questionTypeInput = document.getElementById("questionType");
    const questionCountInput = document.getElementById("questionCount");
    const languageInput = document.getElementById("language");

    const notesFile = document.getElementById("notesFile");
    const notesFileName = document.getElementById("notesFileName");

    const statusMessage = document.getElementById("statusMessage");
    const resultStatus = document.getElementById("resultStatus");
    const resultContent = document.getElementById("resultContent");
    const resultMeta = document.getElementById("resultMeta");

    // ==========================================
    // APPLICATION DATA
    // ==========================================

    let notesText = "";
    let generatedResult = "";
    let isGenerating = false;

    // ==========================================
    // CHECK REQUIRED ELEMENTS
    // ==========================================

    const requiredElements = [
        dashboardSection,
        generatorSection,
        resultsSection,
        startBtn,
        generateBtn,
        subjectInput,
        chapterInput,
        examInput,
        marksInput,
        questionTypeInput,
        questionCountInput,
        languageInput,
        notesFile,
        resultContent
    ];

    if (requiredElements.some(function (element) {
        return !element;
    })) {
        console.error("STUDYGEN AI: One or more required HTML elements are missing.");
        alert("Some HTML elements are missing. Please use the supplied complete index.html.");
        return;
    }

    // ==========================================
    // STATUS MESSAGES
    // ==========================================

    function showStatus(message, isError) {

        if (!statusMessage) return;

        statusMessage.textContent = message;
        statusMessage.style.color = isError ? "#fb7185" : "#6ee7b7";
    }

    function showResultStatus(message, isError) {

        if (!resultStatus) return;

        resultStatus.textContent = message;
        resultStatus.style.color = isError ? "#fb7185" : "#6ee7b7";
    }

    // ==========================================
    // NAVIGATION
    // ==========================================

    function showSection(sectionName) {

        const sections = {
            dashboard: dashboardSection,
            generator: generatorSection,
            results: resultsSection
        };

        Object.keys(sections).forEach(function (key) {
            sections[key].classList.remove("active-section");
        });

        if (sections[sectionName]) {
            sections[sectionName].classList.add("active-section");
        }

        document.querySelectorAll(".nav-btn").forEach(function (button) {

            button.classList.toggle(
                "active",
                button.dataset.section === sectionName
            );

        });

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    }

    document.querySelectorAll(".nav-btn").forEach(function (button) {

        button.addEventListener("click", function () {
            showSection(button.dataset.section);
        });

    });

    startBtn.addEventListener("click", function () {
        showSection("generator");
    });

    // ==========================================
    // EXAM CARDS
    // ==========================================

    function selectExam(card) {

        const exam = card.dataset.exam;

        if (exam) {
            examInput.value = exam;
            examCategoryInput.value = "Competitive Exam";
            showSection("generator");
        }
    }

    document.querySelectorAll(".exam-card").forEach(function (card) {

        card.addEventListener("click", function () {
            selectExam(card);
        });

        card.addEventListener("keydown", function (event) {

            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                selectExam(card);
            }

        });

    });

    // ==========================================
    // PDF UPLOAD AND TEXT EXTRACTION
    // ==========================================

    notesFile.addEventListener("change", async function () {

        const file = notesFile.files[0];

        notesText = "";

        if (notesFileName) {
            notesFileName.textContent = file ? file.name : "No PDF selected";
        }

        if (!file) {
            showStatus("", false);
            return;
        }

        if (file.type !== "application/pdf" &&
            !file.name.toLowerCase().endsWith(".pdf")) {

            showStatus("Please upload a PDF file.", true);
            notesFile.value = "";
            notesFileName.textContent = "No PDF selected";
            return;
        }

        if (file.size > 15 * 1024 * 1024) {
            showStatus("Please upload a PDF smaller than 15 MB.", true);
            notesFile.value = "";
            notesFileName.textContent = "No PDF selected";
            return;
        }

        if (!window.pdfjsLib) {
            showStatus("PDF reader did not load. Check your internet connection and reload.", true);
            return;
        }

        try {

            showStatus("Reading PDF. Please wait...", false);

            pdfjsLib.GlobalWorkerOptions.workerSrc =
                "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

            const buffer = await file.arrayBuffer();

            const pdf = await pdfjsLib.getDocument({
                data: new Uint8Array(buffer)
            }).promise;

            let extractedText = "";

            for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {

                const page = await pdf.getPage(pageNumber);
                const content = await page.getTextContent();

                const pageText = content.items
                    .map(function (item) {
                        return item.str || "";
                    })
                    .join(" ");

                extractedText += "\n\nPAGE " + pageNumber + "\n" + pageText;
            }

            notesText = extractedText.trim();

            if (!notesText) {

                showStatus(
                    "No readable text was found. This may be a scanned PDF. Please use a text-based PDF.",
                    true
                );

                return;
            }

            showStatus(
                "PDF successfully read. " + pdf.numPages + " pages extracted.",
                false
            );

        } catch (error) {

            console.error("PDF extraction error:", error);

            showStatus(
                "Unable to read this PDF. Please try another PDF.",
                true
            );

        }

    });

    // ==========================================
    // CLEAR FORM
    // ==========================================

    if (clearBtn) {

        clearBtn.addEventListener("click", function () {

            subjectInput.value = "";
            chapterInput.value = "";
            examCategoryInput.value = "Normal Exam";
            examInput.value = "College / University Exam";
            marksInput.value = "All Marks";
            questionTypeInput.value = "Both";
            questionCountInput.value = "10";
            languageInput.value = "Simple English";

            notesFile.value = "";
            notesText = "";

            notesFileName.textContent = "No PDF selected";

            showStatus("Form cleared successfully.", false);

        });

    }

    // ==========================================
    // GENERATE QUESTIONS
    // ==========================================

    generateBtn.addEventListener("click", async function () {

        if (isGenerating) return;

        const subject = subjectInput.value.trim();
        const chapter = chapterInput.value.trim();

        if (!subject) {
            showStatus("Please enter the subject name.", true);
            subjectInput.focus();
            return;
        }

        if (!chapter) {
            showStatus("Please enter the chapter or unit name.", true);
            chapterInput.focus();
            return;
        }

        if (!notesText) {
            showStatus("Please upload a readable PDF before generating questions.", true);
            return;
        }

        const settings = {
            examCategory: examCategoryInput.value,
            exam: examInput.value,
            subject: subject,
            chapter: chapter,
            marks: marksInput.value,
            questionType: questionTypeInput.value,
            questionCount: questionCountInput.value,
            language: languageInput.value
        };

        isGenerating = true;

        generateBtn.disabled = true;
        generateBtn.innerHTML =
            '<i class="fa-solid fa-spinner fa-spin"></i> Generating...';

        showStatus("Gemini AI is preparing your questions and answers...", false);

        try {

            const controller = new AbortController();

            const timeoutId = setTimeout(function () {
                controller.abort();
            }, 65000);

            let response;

            try {

                response = await fetch("/api/generate", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Accept": "application/json"
                    },
                    body: JSON.stringify({
                        settings: settings,
                        notesText: notesText
                    }),
                    signal: controller.signal
                });

            } finally {
                clearTimeout(timeoutId);
            }

            const responseText = await response.text();

            console.log("STUDYGEN API HTTP:", response.status);
            console.log("STUDYGEN API RESPONSE:", responseText);

            let data;

            try {
                data = JSON.parse(responseText);
            } catch (error) {

                throw new Error(
                    "Vercel returned an invalid response (HTTP " +
                    response.status +
                    "). Check the api/generate.js deployment."
                );

            }

            if (!response.ok) {
                throw new Error(
                    data.error || "Server error: HTTP " + response.status
                );
            }

            if (!data.success) {
                throw new Error(
                    data.error || "Question generation failed."
                );
            }

            if (!data.result || !data.result.trim()) {
                throw new Error("Gemini returned an empty answer. Please try again.");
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

            showResultStatus("Questions and answers generated successfully.", false);

            showSection("results");

            showStatus("Generation completed successfully.", false);

        } catch (error) {

            console.error("STUDYGEN generation error:", error);

            if (error.name === "AbortError") {
                showStatus("Request timed out. Please try again with a smaller PDF.", true);
            } else {
                showStatus(error.message || "Something went wrong.", true);
            }

        } finally {

            isGenerating = false;

            generateBtn.disabled = false;

            generateBtn.innerHTML =
                '<i class="fa-solid fa-wand-magic-sparkles"></i> Generate Questions';

        }

    });

    // ==========================================
    // COPY RESULTS
    // ==========================================

    if (copyBtn) {

        copyBtn.addEventListener("click", async function () {

            if (!generatedResult) {
                alert("Generate questions first.");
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

                    const successful = document.execCommand("copy");

                    textarea.remove();

                    if (!successful) {
                        throw new Error("Copy failed.");
                    }

                }

                showResultStatus("Questions copied successfully.", false);

            } catch (error) {

                console.error("Copy error:", error);

                showResultStatus(
                    "Copy failed. Please select and copy the text manually.",
                    true
                );

            }

        });

    }

    // ==========================================
    // DOWNLOAD ACTUAL PDF
    // ==========================================

    async function downloadPDF() {

        if (!generatedResult) {
            alert("Generate questions before downloading.");
            return;
        }

        if (!window.html2pdf) {
            showResultStatus(
                "PDF library did not load. Check your internet connection and reload.",
                true
            );
            return;
        }

        downloadBtn.disabled = true;
        downloadBtn.textContent = "Creating PDF...";

        const pdfContent = document.createElement("div");

        pdfContent.style.width = "750px";
        pdfContent.style.padding = "35px";
        pdfContent.style.background = "#ffffff";
        pdfContent.style.color = "#222222";
        pdfContent.style.fontFamily = "Arial, sans-serif";
        pdfContent.style.lineHeight = "1.7";
        pdfContent.style.overflowWrap = "break-word";

        const heading = document.createElement("h1");
        heading.textContent = "STUDYGEN AI";
        heading.style.textAlign = "center";
        heading.style.fontSize = "25px";
        heading.style.marginBottom = "8px";

        const subtitle = document.createElement("h3");
        subtitle.textContent = "EXAM QUESTIONS AND ANSWERS";
        subtitle.style.textAlign = "center";
        subtitle.style.fontSize = "15px";

        const metadata = document.createElement("p");
        metadata.textContent = resultMeta.textContent;
        metadata.style.fontSize = "10px";
        metadata.style.textAlign = "center";
        metadata.style.color = "#555555";
        metadata.style.margin = "18px 0 25px";

        const answer = document.createElement("div");
        answer.textContent = generatedResult;
        answer.style.whiteSpace = "pre-wrap";
        answer.style.overflowWrap = "break-word";
        answer.style.fontSize = "12px";
        answer.style.lineHeight = "1.8";

        pdfContent.appendChild(heading);
        pdfContent.appendChild(subtitle);
        pdfContent.appendChild(metadata);
        pdfContent.appendChild(answer);

        document.body.appendChild(pdfContent);

        try {

            await html2pdf()
                .set({
                    margin: [10, 10, 10, 10],
                    filename: "STUDYGEN_AI_Questions_Answers.pdf",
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
                .from(pdfContent)
                .save();

            showResultStatus("PDF downloaded successfully.", false);

        } catch (error) {

            console.error("PDF download error:", error);

            showResultStatus(
                "Unable to create PDF. Please try again.",
                true
            );

        } finally {

            pdfContent.remove();

            downloadBtn.disabled = false;

            downloadBtn.innerHTML =
                '<i class="fa-solid fa-file-pdf"></i> Download PDF';

        }

    }

    if (downloadBtn) {
        downloadBtn.addEventListener("click", downloadPDF);
    }

    // ==========================================
    // PRINT RESULTS
    // ==========================================

    if (printBtn) {

        printBtn.addEventListener("click", function () {

            if (!generatedResult) {
                alert("Generate questions first.");
                return;
            }

            const printWindow = window.open("", "_blank");

            if (!printWindow) {
                alert("Allow pop-ups to print the questions.");
                return;
            }

            const safeText = generatedResult
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;");

            const safeMeta = resultMeta.textContent
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;");

            printWindow.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <title>STUDYGEN AI Questions</title>
                    <style>
                        body {
                            font-family: Arial, sans-serif;
                            padding: 30px;
                            color: #222;
                            line-height: 1.8;
                        }
                        h1, h3 { text-align: center; }
                        .meta {
                            text-align: center;
                            color: #555;
                            font-size: 1
