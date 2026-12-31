
"use strict";

/* ==========================================
   STUDYGEN AI - COMPLETE FRONTEND SCRIPT
   Works with the supplied index.html
========================================== */

(function () {

    function initializeStudyGen() {

        // Prevent duplicate initialization
        if (window.studyGenInitialized) {
            return;
        }

        window.studyGenInitialized = true;

        // Get HTML elements
        const $ = id => document.getElementById(id);

        // Application elements
        const dashboardSection = $("dashboardSection");
        const generatorSection = $("generatorSection");
        const resultsSection = $("resultsSection");

        const startBtn = $("startBtn");
        const generateBtn = $("generateBtn");
        const clearBtn = $("clearBtn");

        const notesFile = $("notesFile");
        const notesFileName = $("notesFileName");

        const statusMessage = $("statusMessage");

        const resultContent = $("resultContent");
        const resultMeta = $("resultMeta");
        const resultStatus = $("resultStatus");

        const copyBtn = $("copyBtn");
        const downloadBtn = $("downloadBtn");
        const printBtn = $("printBtn");
        const newGenerationBtn = $("newGenerationBtn");

        const examCategory = $("examCategory");
        const competitiveExam = $("competitiveExam");
        const subject = $("subject");
        const chapter = $("chapter");
        const marks = $("marks");
        const questionType = $("questionType");
        const questionCount = $("questionCount");
        const language = $("language");

        // Check required HTML elements
        const requiredElements = [
            dashboardSection,
            generatorSection,
            resultsSection,
            startBtn,
            generateBtn,
            clearBtn,
            notesFile,
            resultContent,
            copyBtn,
            downloadBtn,
            printBtn,
            newGenerationBtn
        ];

        if (requiredElements.some(element => !element)) {
            console.error("STUDYGEN AI: Required HTML elements are missing.");
            return;
        }

        let notesText = "";
        let generatedResult = "";
        let isGenerating = false;

        /* ======================================
           MESSAGE FUNCTIONS
        ====================================== */

        function showMessage(message, color = "#a78bfa") {
            statusMessage.textContent = message;
            statusMessage.style.color = color;
        }

        function showResultMessage(message, color = "#a78bfa") {
            resultStatus.textContent = message;
            resultStatus.style.color = color;
        }

        /* ======================================
           NAVIGATION
        ====================================== */

        function showSection(sectionName) {

            const sections = {
                dashboard: dashboardSection,
                generator: generatorSection,
                results: resultsSection
            };

            if (!sections[sectionName]) {
                return;
            }

            Object.values(sections).forEach(section => {
                section.classList.remove("active");
            });

            sections[sectionName].classList.add("active");

            document.querySelectorAll(".nav-btn").forEach(button => {

                const isActive =
                    button.dataset.section === sectionName;

                button.classList.toggle("active", isActive);

            });

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        }

        document.querySelectorAll(".nav-btn").forEach(button => {

            button.addEventListener("click", function () {

                showSection(this.dataset.section);

            });

        });

        /* ======================================
           START GENERATING BUTTON
        ====================================== */

        startBtn.addEventListener("click", function () {

            showSection("generator");

        });

        /* ======================================
           EXAMINATION CARDS
        ====================================== */

        document.querySelectorAll(".exam-card").forEach(card => {

            function selectExam() {

                const selectedExam = card.dataset.exam;

                if (selectedExam) {

                    examCategory.value = selectedExam;

                    showSection("generator");

                    showMessage(
                        selectedExam + " selected successfully."
                    );

                }

            }

            card.addEventListener("click", selectExam);

            card.addEventListener("keydown", function (event) {

                if (event.key === "Enter" || event.key === " ") {

                    event.preventDefault();

                    selectExam();

                }

            });

        });

        /* ======================================
           PDF FILE SELECTION
        ====================================== */

        notesFile.addEventListener("change", function () {

            const file = this.files[0];

            notesText = "";

            if (!file) {

                notesFileName.textContent = "";

                return;

            }

            const isPdf =
                file.type === "application/pdf" ||
                file.name.toLowerCase().endsWith(".pdf");

            if (!isPdf) {

                this.value = "";

                notesFileName.textContent = "";

                showMessage(
                    "Please select a valid PDF file.",
                    "#f87171"
                );

                return;

            }

            if (file.size > 25 * 1024 * 1024) {

                this.value = "";

                notesFileName.textContent = "";

                showMessage(
                    "PDF size must be less than 25 MB.",
                    "#f87171"
                );

                return;

            }

            notesFileName.textContent =
                "Selected file: " + file.name;

            showMessage(
                "PDF selected successfully. Click Generate Questions."
            );

        });

        /* ======================================
           PDF TEXT EXTRACTION
        ====================================== */

        async function extractPdfText(file) {

            if (!window.pdfjsLib) {

                throw new Error(
                    "PDF reading library could not load. Check your internet connection."
                );

            }

            pdfjsLib.GlobalWorkerOptions.workerSrc =
                "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

            const arrayBuffer = await file.arrayBuffer();

            const pdf = await pdfjsLib.getDocument({
                data: arrayBuffer
            }).promise;

            let extractedText = "";

            for (let pageNumber = 1;
                 pageNumber <= pdf.numPages;
                 pageNumber++) {

                showMessage(
                    "Reading PDF page " +
                    pageNumber +
                    " of " +
                    pdf.numPages +
                    "..."
                );

                const page = await pdf.getPage(pageNumber);

                const textContent = await page.getTextContent();

                const pageText = textContent.items
                    .filter(item => typeof item.str === "string")
                    .map(item => item.str)
                    .join(" ");

                extractedText +=
                    "\n\nPAGE " +
                    pageNumber +
                    "\n" +
                    pageText;

            }

            extractedText = extractedText.trim();

            if (!extractedText) {

                throw new Error(
                    "No readable text found in this PDF. It may be a scanned document. Please use a text-based PDF."
                );

            }

            return extractedText;

        }

        /* ======================================
           CLEAN GENERATED TEXT
        ====================================== */

        function cleanGeneratedText(text) {

            return String(text || "")
                .replace(/```[\s\S]*?```/g, match => {
                    return match
                        .replace(/^```[a-z]*\s*/i, "")
                        .replace(/```$/, "");
                })
                .replace(/\*\*(.*?)\*\*/g, "$1")
                .replace(/__(.*?)__/g, "$1")
                .replace(/^#{1,6}\s*/gm, "")
                .replace(/\r\n/g, "\n")
                .trim();

        }

        /* ======================================
           GENERATE QUESTIONS
        ====================================== */

        generateBtn.addEventListener("click", async function () {

            if (isGenerating) {
                return;
            }

            const selectedFile = notesFile.files[0];

            // Validate form
            if (!subject.value.trim()) {

                showMessage(
                    "Please enter the subject name.",
                    "#f87171"
                );

                subject.focus();

                return;

            }

            if (!chapter.value.trim()) {

                showMessage(
                    "Please enter the chapter or topic.",
                    "#f87171"
                );

                chapter.focus();

                return;

            }

            if (!selectedFile) {

                showMessage(
                    "Please upload your study notes PDF.",
                    "#f87171"
                );

                return;

            }

            if (!selectedFile.name.toLowerCase().endsWith(".pdf")) {

                showMessage(
                    "Please upload a valid PDF file.",
                    "#f87171"
                );

                return;

            }

            isGenerating = true;

            generateBtn.disabled = true;

            generateBtn.textContent = "Generating...";

            showMessage("Preparing your study material...");

            try {

                // Extract PDF text
                notesText = await extractPdfText(selectedFile);

                if (!notesText) {

                    throw new Error(
                        "Unable to read the uploaded PDF."
                    );

                }

                showMessage(
                    "Sending your notes to AI. Please wait..."
                );

                // Collect examination settings
                const settings = {

                    examCategory: examCategory.value,

                    competitiveExam:
                        competitiveExam.value.trim(),

                    subject: subject.value.trim(),

                    chapter: chapter.value.trim(),

                    marks: marks.value,

                    questionType: questionType.value,

                    questionCount: questionCount.value,

                    language: language.value

                };

                // Send request to Vercel backend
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

                // Read response safely
                const responseText = await response.text();

                let data;

                try {

                    data = JSON.parse(responseText);

                } catch (error) {

                    console.error(
                        "Invalid backend response:",
                        responseText
                    );

                    throw new Error(
                        "Server returned an invalid response. Check your Vercel deployment."
                    );

                }

                if (!response.ok) {

                    throw new Error(
                        data.error ||
                        data.message ||
                        "Question generation failed. Please try again."
                    );

                }

                if (data.success === false) {

                    throw new Error(
                        data.error ||
                        data.message ||
                        "AI could not generate questions."
                    );

                }

                // Get generated content
                let result = data.result || data.text || data.content;

                if (typeof result === "object" && result !== null) {

                    result = JSON.stringify(result, null, 2);

                }

                if (typeof result !== "string" || !result.trim()) {

                    throw new Error(
                        "AI returned an empty result. Please try again."
                    );

                }

                generatedResult = cleanGeneratedText(result);

                if (!generatedResult) {

                    throw new Error(
                        "Generated content is empty."
                    );

                }

                // Display generated content
                resultContent.textContent = generatedResult;

                resultMeta.textContent =
                    "Subject: " + settings.subject +
                    " | Chapter: " + settings.chapter +
                    " | Questions: " + settings.questionCount +
                    " | Marks: " + settings.marks;

                showResultMessage(
                    "Questions and answers generated successfully."
                );

                showMessage(
                    "Generation completed successfully.",
                    "#4ade80"
                );

                // Navigate to results
                showSection("results");

            } catch (error) {

                console.error(
                    "STUDYGEN AI generation error:",
                    error
                );

                showMessage(
                    error.message || "Something went wrong.",
                    "#f87171"
                );

            } finally {

                isGenerating = false;

                generateBtn.disabled = false;

                generateBtn.textContent = "Generate Questions";

            }

        });

        /* ======================================
           CLEAR FORM
        ====================================== */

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

            notesText = "";

            showMessage("");

        }

        clearBtn.addEventListener("click", function () {

            if (isGenerating) {
                return;
            }

            resetForm();

            showMessage(
                "Form cleared successfully.",
                "#4ade80"
            );

        });

        /* ======================================
           COPY GENERATED CONTENT
        ====================================== */

        copyBtn.addEventListener("click", async function () {

            const text = generatedResult.trim();

            if (!text) {

                showResultMessage(
                    "There are no generated answers to copy.",
                    "#f87171"
                );

                return;

            }

            try {

                if (navigator.clipboard &&
                    window.isSecureContext) {

                    await navigator.clipboard.writeText(text);

                } else {

                    const temporaryTextarea =
                        document.createElement("textarea");

                    temporaryTextarea.value = text;

                    temporaryTextarea.style.position = "fixed";

                    temporaryTextarea.style.left = "-9999px";

                    document.body.appendChild(temporaryTextarea);

                    temporaryTextarea.select();

                    const copied =
                        document.execCommand("copy");

                    temporaryTextarea.remove();

                    if (!copied) {

                        throw new Error("Copy operation failed.");

                    }

                }

                showResultMessage(
                    "Questions and answers copied successfully.",
                    "#4ade80"
                );

            } catch (error) {

                console.error("Copy error:", error);

                showResultMessage(
                    "Unable to copy. Please select and copy the text manually.",
                    "#f87171"
                );

            }

        });

        /* ======================================
           DOWNLOAD PDF
        ====================================== */

        downloadBtn.addEventListener("click", async function () {

            if (!generatedResult.trim()) {

                showResultMessage(
                    "Generate questions before downloading the PDF.",
                    "#f87171"
                );

                return;

            }

            if (!window.html2pdf) {

                showResultMessage(
                    "PDF download library failed to load. Check your internet connection.",
                    "#f87171"
                );

                return;

            }

            try {

                downloadBtn.disabled = true;

                downloadBtn.textContent = "Creating PDF...";

                showResultMessage(
                    "Preparing your PDF. Please wait..."
                );

                // Create PDF document container
                const pdfContainer =
                    document.createElement("div");

                pdfContainer.style.width = "100%";

                pdfContainer.style.padding = "30px";

                pdfContainer.style.background = "#ffffff";

                pdfContainer.style.color = "#111111";

                pdfContainer.style.fontFamily =
                    "Arial, Helvetica, sans-serif";

                pdfContainer.style.boxSizing = "border-box";

                // Document title
                const title = document.createElement("h1");

                title.textContent = "STUDYGEN AI";

                title.style.fontSize = "24px";

                title.style.textAlign = "center";

                title.style.marginBottom = "10px";

                title.style.color = "#5b21b6";

                pdfContainer.appendChild(title);

                // Document subtitle
                const subtitle = document.createElement("h3");

                subtitle.textContent =
                    "Generated Questions and Answers";

                subtitle.style.textAlign = "center";

                subtitle.style.fontSize = "16px";

                subtitle.style.marginBottom = "15px";

                subtitle.style.color = "#333333";

                pdfContainer.appendChild(subtitle);

                // Add examination details
                const meta = document.createElement("p");

                meta.textContent = resul
