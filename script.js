
document.addEventListener("DOMContentLoaded", function () {

    // ==========================================
    // STUDYGEN AI - FRONTEND JAVASCRIPT
    // ==========================================

    const $ = (id) => document.getElementById(id);

    // Form elements
    const examCategory = $("examCategory");
    const competitiveExam = $("competitiveExam");
    const subject = $("subject");
    const chapter = $("chapter");
    const marks = $("marks");
    const questionType = $("questionType");
    const questionCount = $("questionCount");
    const language = $("language");

    // Buttons
    const startBtn = $("startBtn");
    const generateBtn = $("generateBtn");
    const clearBtn = $("clearBtn");
    const copyBtn = $("copyBtn");
    const downloadBtn = $("downloadBtn");
    const printBtn = $("printBtn");
    const newGenerationBtn = $("newGenerationBtn");

    // Results
    const resultMeta = $("resultMeta");
    const resultContent = $("resultContent");
    const resultStatus = $("resultStatus");
    const statusMessage = $("statusMessage");

    // PDF upload
    const notesFile = $("notesFile");
    const notesFileName = $("notesFileName");

    let notesText = "";
    let generatedResult = "";
    let isGenerating = false;

    // ==========================================
    // CHECK REQUIRED HTML ELEMENTS
    // ==========================================

    const requiredElements = [
        "subject",
        "chapter",
        "generateBtn",
        "resultContent",
        "statusMessage",
        "notesFile"
    ];

    const missingElements = requiredElements.filter(
        id => !$(id)
    );

    if (missingElements.length > 0) {
        console.error(
            "Missing HTML elements:",
            missingElements
        );
        return;
    }

    // ==========================================
    // DISPLAY STATUS MESSAGE
    // ==========================================

    function showStatus(message, type = "info") {

        if (!statusMessage) return;

        statusMessage.textContent = String(message);

        const colors = {
            success: "#22c55e",
            error: "#ff6b6b",
            info: "#a78bfa"
        };

        statusMessage.style.color =
            colors[type] || colors.info;
    }

    function showResultStatus(message) {

        if (resultStatus) {
            resultStatus.textContent = String(message);
        }
    }

    // ==========================================
    // CONVERT ANY ERROR INTO READABLE TEXT
    // ==========================================

    function getErrorMessage(error) {

        if (error instanceof Error) {
            return error.message;
        }

        if (typeof error === "string") {
            return error;
        }

        if (error && typeof error === "object") {

            if (typeof error.message === "string") {
                return error.message;
            }

            if (typeof error.error === "string") {
                return error.error;
            }

            try {
                return JSON.stringify(error, null, 2);
            } catch {
                return "An unknown error occurred.";
            }
        }

        return "An unknown error occurred.";
    }

    // ==========================================
    // NAVIGATION
    // ==========================================

    function showSection(sectionName) {

        document.querySelectorAll(".section").forEach(
            section => {
                section.classList.remove("active");
            }
        );

        const selectedSection = $(sectionName + "Section");

        if (selectedSection) {
            selectedSection.classList.add("active");
        }

        document.querySelectorAll(".nav-btn").forEach(
            button => {
                button.classList.toggle(
                    "active",
                    button.dataset.section === sectionName
                );
            }
        );

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    }

    document.querySelectorAll(".nav-btn").forEach(
        button => {

            button.addEventListener("click", function () {

                const sectionName = this.dataset.section;

                if (sectionName) {
                    showSection(sectionName);
                }
            });
        }
    );

    // ==========================================
    // START BUTTON
    // ==========================================

    if (startBtn) {
        startBtn.addEventListener("click", function () {
            showSection("generator");
        });
    }

    // ==========================================
    // EXAM CARDS
    // ==========================================

    document.querySelectorAll(".exam-card").forEach(
        card => {

            function selectExam() {

                const examName = card.dataset.exam;

                if (examCategory && examName) {
                    examCategory.value = examName;
                }

                showSection("generator");

                showStatus(
                    examName + " selected successfully.",
                    "success"
                );
            }

            card.addEventListener("click", selectExam);

            card.addEventListener("keydown", function (event) {

                if (
                    event.key === "Enter" ||
                    event.key === " "
                ) {
                    event.preventDefault();
                    selectExam();
                }
            });
        }
    );

    // ==========================================
    // PDF FILE UPLOAD
    // ==========================================

    if (notesFile) {

        notesFile.addEventListener("change", async function () {

            const file = this.files[0];

            notesText = "";

            if (notesFileName) {
                notesFileName.textContent = "";
            }

            if (!file) return;

            if (file.type !== "application/pdf") {

                showStatus(
                    "Please upload a PDF file only.",
                    "error"
                );

                this.value = "";
                return;
            }

            if (file.size > 15 * 1024 * 1024) {

                showStatus(
                    "PDF file must be smaller than 15 MB.",
                    "error"
                );

                this.value = "";
                return;
            }

            if (!window.pdfjsLib) {

                showStatus(
                    "PDF reader library failed to load. Refresh the page and try again.",
                    "error"
                );

                return;
            }

            try {

                showStatus(
                    "Reading your PDF. Please wait...",
                    "info"
                );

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

                    const content = await page.getTextContent();

                    const pageText = content.items
                        .map(item => item.str || "")
                        .join(" ");

                    extractedText +=
                        "\n\nPAGE " +
                        pageNumber +
                        "\n" +
                        pageText;
                }

                notesText = extractedText.trim();

                if (!notesText) {

                    showStatus(
                        "No selectable text found. This PDF may be scanned or image-only.",
                        "error"
                    );

                    return;
                }

                if (notesFileName) {
                    notesFileName.textContent =
                        file.name + " uploaded successfully";
                }

                showStatus(
                    "PDF uploaded successfully. " +
                    pdf.numPages +
                    " page(s) read.",
                    "success"
                );

            } catch (error) {

                console.error("PDF Upload Error:", error);

                showStatus(
                    "PDF reading failed: " +
                    getErrorMessage(error),
                    "error"
                );
            }
        });
    }

    // ==========================================
    // CLEAR FORM
    // ==========================================

    if (clearBtn) {

        clearBtn.addEventListener("click", function () {

            const fields = [
                examCategory,
                competitiveExam,
                subject,
                chapter,
                marks,
                questionType,
                questionCount,
                language
            ];

            fields.forEach(field => {

                if (field) {
                    field.selectedIndex = 0;
                }
            });

            if (notesFile) {
                notesFile.value = "";
            }

            if (notesFileName) {
                notesFileName.textContent = "";
            }

            notesText = "";

            showStatus(
                "Form cleared successfully.",
                "success"
            );
        });
    }

    // ==========================================
    // FORMAT GEMINI RESULT
    // ==========================================

    function formatResult(result) {

        if (typeof result === "string") {
            return result;
        }

        if (result === null || result === undefined) {
            return "";
        }

        if (Array.isArray(result)) {

            return result
                .map(item => formatResult(item))
                .join("\n\n");
        }

        if (typeof result === "object") {

            if (typeof result.text === "string") {
                return result.text;
            }

            if (typeof result.content === "string") {
                return result.content;
            }

            if (typeof result.result === "string") {
                return result.result;
            }

            return JSON.stringify(result, null, 2);
        }

        return String(result);
    }

    // ==========================================
    // GENERATE QUESTIONS
    // ==========================================

    if (generateBtn) {

        generateBtn.addEventListener("click", async function () {

            if (isGenerating) return;

            const subjectValue = subject.value.trim();
            const chapterValue = chapter.value.trim();

            if (!subjectValue) {

                showStatus(
                    "Please enter or select your subject.",
                    "error"
                );

                subject.focus();
                return;
            }

            if (!chapterValue) {

                showStatus(
                    "Please enter your chapter or topic.",
                    "error"
                );

                chapter.focus();
                return;
            }

            if (!notesText) {

                showStatus(
                    "Please upload your study PDF before generating questions.",
                    "error"
                );

                return;
            }

            const settings = {
                examCategory: examCategory?.value || "",
                competitiveExam: competitiveExam?.value || "",
                subject: subjectValue,
                chapter: chapterValue,
                marks: marks?.value || "All Marks",
                questionType: questionType?.value || "Both",
                questionCount: questionCount?.value || "10",
                language: language?.value || "Simple English"
            };

            isGenerating = true;

            generateBtn.disabled = true;
            generateBtn.textContent = "Generating Questions...";

            showStatus(
                "AI is preparing your questions. Please wait...",
                "info"
            );

            showResultStatus("Generating...");

            try {

                // Send request to Vercel backend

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

                // Read response as text first.
                // This prevents JSON parsing errors from hiding
                // the actual server response.

                const responseText = await response.text();

                let data;

                try {

                    data = JSON.parse(responseText);

                } catch (parseError) {

                    console.error(
                        "Invalid server response:",
                        responseText
                    );

                    throw new Error(
                        "Server returned a non-JSON response. HTTP " +
                        response.status +
                        ". Check your Vercel deployment and API logs."
                    );
                }

                // Handle backend errors

                if (!response.ok) {

                    const serverError =
                        getErrorMessage(
                            data.error || data.message || data
                        );

                    throw new Error(
                        "Server error (" +
                        response.status +
                        "): " +
                        serverError
                    );
                }

                if (data.success === false) {

                    throw new Error(
                        getErrorMessage(
                            data.error || data.message
                        )
                    );
                }

                // Read generated result

                const result = data.result;

                if (
                    result === undefined ||
                    result === null ||
                    result === ""
                ) {

                    throw new Error(
                        "Gemini returned an empty result. Please try again."
                    );
                }

                generatedResult = formatResult(result);

                if (!generatedResult.trim()) {

                    throw new Error(
                        "No questions were generated. Please try again."
                    );
                }

                // Display generated questions safely

                resultContent.textContent = generatedResult;

                if (resultMeta) {

                    resultMeta.textContent =
                        settings.subject +
                        " | " +
                        settings.chapter +
                        " | " +
                        settings.language;
                }

                showResultStatus("Questions generated successfully.");

                showStatus(
                    "Questions generated successfully!",
                    "success"
                );

                showSection("results");

            } catch (error) {

                console.error(
                    "STUDYGEN GENERATE ERROR:",
                    error
                );

                const message = getErrorMessage(error);

                showStatus(
                    "Generation failed: " + message,
                    "error"
                );

                showResultStatus("Generation failed.");

            } finally {

                isGenerating = false;

                generateBtn.disabled = false;

                generateBtn.textContent = "Generate Questions";
            }
        });
    }

    // ==========================================
    // COPY QUESTIONS
    // ==========================================

    if (copyBtn) {

        copyBtn.addEventListener("click", async function () {

            if (!generatedResult) {

                showStatus(
                    "No questions available to copy.",
                    "error"
                );

                return;
            }

            try {

                if (navigator.clipboard && window.isSecureContext) {

                    await navigator.clipboard.writeText(
                        generatedResult
                    );

                } else {

                    const textarea =
                        document.createElement("textarea");

                    textarea.value = generatedResult;

                    textarea.style.position = "fixed";
                    textarea.style.opacity = "0";

                    document.body.appendChild(textarea);

                    textarea.select();

                    const copied =
                        document.execCommand("copy");

                    document.body.removeChild(textarea);

                    if (!copied) {
                        throw new Error("Copy operation was blocked.");
                    }
                }

                showResultStatus("Questions copied successfully.");

            } catch (error) {

                console.error("Copy Error:", error);

                showResultStatus(
                    "Copy failed: " + getErrorMessage(error)
                );
            }
        });
    }

    // ==========================================
    // DOWNLOAD QUESTIONS AS PDF
    // ==========================================

    if (downloadBtn) {

        downloadBtn.addEventListener("click", async function () {

            if (!generatedResult) {

                showResultStatus(
                    "Generate questions before downloading."
                );

                return;
            }

            if (typeof html2pdf === "undefined") {

                showResultStatus(
                    "PDF download library failed to load. Refresh the page."
                );

                return;
            }

            try {

                downloadBtn.disabled = true;

                showResultStatus("Preparing your PDF...");

                const pdfContent =
                    document.createElement("div");

                pdfContent.style.padding = "35px";
                pdfContent.style.background = "#ffffff";
                pdfContent.style.color = "#111111";
                pdfContent.style.fontFamily = "Arial, sans-serif";
                pdfContent.style.fontSize = "12px";
                pdfContent.style.lineHeight = "1.7";
                pdfContent.style.whiteSpace = "pre-wrap";
                pdfContent.style.overflowWrap = "break-word";

                const heading =
                    document.createElement("h1");

                heading.textContent = "STUDYGEN AI";

                heading.style.textAlign = "center";
                heading.style.color = "#5b21b6";

                const subheading =
                    document.createElement("h3");

                subheading.textContent = "Generated Exam Questions";

               
