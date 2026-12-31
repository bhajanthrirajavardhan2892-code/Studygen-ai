
"use strict";

(function () {
    "use strict";

    function initializeStudyGen() {

        const $ = id => document.getElementById(id);

        // Prevent duplicate event listeners
        if (window.studyGenInitialized) return;

        // HTML elements
        const dashboardSection = $("dashboardSection");
        const generatorSection = $("generatorSection");
        const resultsSection = $("resultsSection");

        const startBtn = $("startBtn");
        const generateBtn = $("generateBtn");
        const clearBtn = $("clearBtn");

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
        const statusMessage = $("statusMessage");

        const resultContent = $("resultContent");
        const resultMeta = $("resultMeta");
        const resultStatus = $("resultStatus");

        const copyBtn = $("copyBtn");
        const downloadBtn = $("downloadBtn");
        const printBtn = $("printBtn");
        const newGenerationBtn = $("newGenerationBtn");

        // Check required elements
        const required = {
            dashboardSection,
            generatorSection,
            resultsSection,
            startBtn,
            generateBtn,
            clearBtn,
            examCategory,
            competitiveExam,
            subject,
            chapter,
            marks,
            questionType,
            questionCount,
            language,
            notesFile,
            notesFileName,
            statusMessage,
            resultContent,
            resultMeta,
            resultStatus,
            copyBtn,
            downloadBtn,
            printBtn,
            newGenerationBtn
        };

        const missing = Object.keys(required).filter(
            key => !required[key]
        );

        if (missing.length) {
            console.error("Missing HTML elements:", missing);
            alert(
                "STUDYGEN AI: Missing HTML elements: " +
                missing.join(", ")
            );
            return;
        }

        window.studyGenInitialized = true;

        let generatedResult = "";
        let isGenerating = false;

        // =====================================
        // MESSAGE FUNCTIONS
        // =====================================

        function showMessage(message, color = "#a78bfa") {
            statusMessage.textContent = message;
            statusMessage.style.color = color;
        }

        function showResultMessage(message, color = "#a78bfa") {
            resultStatus.textContent = message;
            resultStatus.style.color = color;
        }

        // =====================================
        // NAVIGATION
        // =====================================

        function showSection(sectionName) {

            const sections = {
                dashboard: dashboardSection,
                generator: generatorSection,
                results: resultsSection
            };

            if (!sections[sectionName]) return;

            Object.values(sections).forEach(section => {
                section.classList.remove("active");
            });

            sections[sectionName].classList.add("active");

            document.querySelectorAll(".nav-btn").forEach(button => {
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

        document.querySelectorAll(".nav-btn").forEach(button => {
            button.addEventListener("click", () => {
                showSection(button.dataset.section);
            });
        });

        // =====================================
        // START BUTTON
        // =====================================

        startBtn.addEventListener("click", () => {
            showSection("generator");
        });

        // =====================================
        // EXAM CARDS
        // =====================================

        document.querySelectorAll(".exam-card").forEach(card => {

            function selectExam() {

                const selectedExam = card.dataset.exam;

                if (!selectedExam) return;

                examCategory.value = selectedExam;

                showSection("generator");

                showMessage(
                    selectedExam + " selected successfully.",
                    "#4ade80"
                );
            }

            card.addEventListener("click", selectExam);

            card.addEventListener("keydown", event => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    selectExam();
                }
            });
        });

        // =====================================
        // PDF FILE SELECTION
        // =====================================

        notesFile.addEventListener("change", function () {

            const file = this.files && this.files[0];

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
                "PDF selected successfully. Click Generate Questions.",
                "#4ade80"
            );
        });

        // =====================================
        // EXTRACT PDF TEXT
        // =====================================

        async function extractPdfText(file) {

            if (!window.pdfjsLib) {
                throw new Error(
                    "PDF reading library failed to load. Check your internet connection."
                );
            }

            window.pdfjsLib.GlobalWorkerOptions.workerSrc =
                "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

            const buffer = await file.arrayBuffer();

            const pdf = await window.pdfjsLib.getDocument({
                data: buffer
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

                const content = await page.getTextContent();

                const pageText = content.items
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
                    "No readable text found. This may be a scanned PDF. Please upload a text-based PDF."
                );
            }

            return extractedText;
        }

        // =====================================
        // CLEAN AI RESPONSE
        // =====================================

        function cleanGeneratedText(text) {

            return String(text || "")
                .replace(/\r\n/g, "\n")
                .replace(/\r/g, "\n")
                .replace(/^```[a-z]*\s*/gim, "")
                .replace(/```/g, "")
                .replace(/\*\*(.*?)\*\*/g, "$1")
                .replace(/__(.*?)__/g, "$1")
                .replace(/^#{1,6}\s*/gm, "")
                .trim();
        }

        // =====================================
        // GENERATE QUESTIONS BUTTON
        // =====================================

        generateBtn.addEventListener("click", async function () {

            if (isGenerating) return;

            const file = notesFile.files[0];

            if (!subject.value.trim()) {
                showMessage("Please enter the subject name.", "#f87171");
                subject.focus();
                return;
            }

            if (!chapter.value.trim()) {
                showMessage("Please enter the chapter or topic.", "#f87171");
                chapter.focus();
                return;
            }

            if (!file) {
                showMessage("Please upload your study notes PDF.", "#f87171");
                return;
            }

            isGenerating = true;
            generateBtn.disabled = true;
            generateBtn.textContent = "Generating...";

            try {

                showMessage("Reading your PDF notes...");

                const notesText = await extractPdfText(file);

                if (!notesText) {
                    throw new Error("Unable to extract text from your PDF.");
                }

                showMessage("Sending notes to Gemini AI. Please wait...");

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
                    body: JSON.stringify({
                        settings: settings,
                        notesText: notesText
                    })
                });

                const responseText = await response.text();

                let data;

                try {
                    data = JSON.parse(responseText);
                } catch (error) {
                    console.error("Backend response:", responseText);

                    throw new Error(
                        "Server returned an invalid response. Check your Vercel deployment and API route."
                    );
                }

                if (!response.ok) {
                    throw new Error(
                        data.error ||
                        data.message ||
                        "Question generation failed. HTTP " + response.status
                    );
                }

                if (data.success === false) {
                    throw new Error(
                        data.error ||
                        data.message ||
                        "Gemini could not generate questions."
                    );
                }

                let result =
                    data.result ||
                    data.text ||
                    data.content;

                if (typeof result === "object" && result !== null) {
                    result = JSON.stringify(result, null, 2);
                }

                if (typeof result !== "string" || !result.trim()) {
                    throw new Error(
                        "Gemini returned an empty result."
                    );
                }

                generatedResult = cleanGeneratedText(result);

                if (!generatedResult) {
                    throw new Error("Generated content is empty.");
                }

                // Display result as readable text
                resultContent.textContent = generatedResult;

                resultContent.style.whiteSpace = "pre-wrap";
                resultContent.style.overflowWrap = "break-word";

                resultMeta.textContent =
                    "Subject: " + settings.subject +
                    " | Chapter: " + settings.chapter +
                    " | Questions: " + settings.questionCount +
                    " | Marks: " + settings.marks;

                showResultMessage(
                    "Questions and answers generated successfully.",
                    "#4ade80"
                );

                showMessage(
                    "Generation completed successfully.",
                    "#4ade80"
                );

                showSection("results");

            } catch (error) {

                console.error("Generation error:", error);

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

        // =====================================
        // RESET FORM
        // =====================================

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

            showMessage("");
        }

        // =====================================
        // CLEAR BUTTON
        // =====================================

        clearBtn.addEventListener("click", () => {

            if (isGenerating) return;

            resetForm();

            showMessage(
                "Form cleared successfully.",
                "#4ade80"
            );
        });

        // =====================================
        // COPY BUTTON
        // =====================================

        copyBtn.addEventListener("click", async () => {

            if (!generatedResult.trim()) {
                showResultMessage(
                    "There are no generated answers to copy.",
                    "#f87171"
                );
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

                    textarea.focus();
                    textarea.select();

                    const copied = document.execCommand("copy");

                    textarea.remove();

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
                    "Copy failed. Please select the text and copy manually.",
                    "#f87171"
                );
            }
        });

        // =====================================
        // DOWNLOAD PDF BUTTON
        // =====================================

        downloadBtn.addEventListener("click", async () => {

            if (!generatedResult.trim()) {
                showResultMessage(
                    "Generate questions before downloading the PDF.",
                    "#f87171"
                );
                return;
            }

            if (typeof window.html2pdf !== "function") {
                showResultMessage(
                    "PDF library failed to load. Check your internet connection.",
                    "#f87171"
                );
                return;
            }

            const originalText = downloadBtn.textContent;

            try {

                downloadBtn.disabled = true;
                downloadBtn.textContent = "Creating PDF...";

                showResultMessage("Preparing your PDF...");

                // Create PDF container
                const container = document.createElement("div");

                container.style.width = "750px";
                container.style.padding = "35px";
                container.style.background = "#ffffff";
                container.style.color = "#111111";
                container.style.fontFamily = "Arial, Helvetica, sans-serif";
                container.style.boxSizing = "border-box";

                // Title
                const title = document.createElement("h1");

                title.textContent = "STUDYGEN AI";
                title.style.textAlign = "center";
                title.style.color = "#5b21b6";
                title.style.fontSize = "25px";
                title.style.marginBottom = "8px";

                container.appendChild(title);

                // Subtitle
                const subtitle = document.createElement("h2");

                subtitle.textContent = "Generated Questions and Answers";
                subtitle.style.textAlign = "center";
                subtitle.style.fontSize = "17px";
                subtitle.style.color = "#333333";
                subtitle.style.marginBottom = "18px";

                container.appendChild(subtitle);

                // Details
                const meta = document.createElement("p");

                meta.textContent = resultMeta.textContent;

                meta.style.fontSize = "11px";
                meta.style.color = "#444444";
                meta.style.padding = "10px";
                meta.style.background = "#f1f1f1";
                meta.style.marginBottom = "20px";

                container.appendChild(meta);

                // Generated content
                const content = document.createElement("div");

                content.textContent = generatedResult;

                content.style.fontSize = "12px";
                content.style.lineHeight = "1.7";
                content.style.color = "#111111";
                content.style.whiteSpace = "pre-wrap";
                content.style.overflowWrap = "break-word";
                content.style.wordBreak = "normal";

                container.appendChild(content);

                // Add temporarily to document so html2canvas can render it
                container.style.position = "fixed";
                container.style.left = "0";
                container.style.top = "0";
                container.style.zIndex 
