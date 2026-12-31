"use strict";

(function () {
    if (window.studyGenInitialized) return;

    function initializeStudyGen() {
        const $ = id => document.getElementById(id);

        const elements = {
            dashboardSection: $("dashboardSection"),
            generatorSection: $("generatorSection"),
            resultsSection: $("resultsSection"),

            startBtn: $("startBtn"),
            generateBtn: $("generateBtn"),
            clearBtn: $("clearBtn"),

            examCategory: $("examCategory"),
            competitiveExam: $("competitiveExam"),
            subject: $("subject"),
            chapter: $("chapter"),
            marks: $("marks"),
            questionType: $("questionType"),
            questionCount: $("questionCount"),
            language: $("language"),

            notesFile: $("notesFile"),
            notesFileName: $("notesFileName"),
            statusMessage: $("statusMessage"),

            resultContent: $("resultContent"),
            resultMeta: $("resultMeta"),
            resultStatus: $("resultStatus"),

            copyBtn: $("copyBtn"),
            downloadBtn: $("downloadBtn"),
            printBtn: $("printBtn"),
            newGenerationBtn: $("newGenerationBtn")
        };

        const missing = Object.keys(elements).filter(
            key => !elements[key]
        );

        if (missing.length > 0) {
            console.error("Missing HTML elements:", missing.join(", "));
            alert("Missing HTML elements: " + missing.join(", "));
            return;
        }

        window.studyGenInitialized = true;

        const {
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
        } = elements;

        let generatedResult = "";
        let isGenerating = false;

        // -------------------------------------
        // MESSAGES
        // -------------------------------------

        function showMessage(message, color) {
            statusMessage.textContent = message;
            statusMessage.style.color = color || "#a78bfa";
        }

        function showResultMessage(message, color) {
            resultStatus.textContent = message;
            resultStatus.style.color = color || "#a78bfa";
        }

        // -------------------------------------
        // NAVIGATION
        // -------------------------------------

        function showSection(name) {
            const sections = {
                dashboard: dashboardSection,
                generator: generatorSection,
                results: resultsSection
            };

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

        // -------------------------------------
        // START BUTTON
        // -------------------------------------

        startBtn.addEventListener("click", function () {
            showSection("generator");
        });

        // -------------------------------------
        // EXAM CARDS
        // -------------------------------------

        document.querySelectorAll(".exam-card").forEach(card => {
            function selectExam() {
                const exam = card.dataset.exam;

                if (!exam) return;

                examCategory.value = exam;

                showSection("generator");

                showMessage(
                    exam + " selected successfully.",
                    "#4ade80"
                );
            }

            card.addEventListener("click", selectExam);

            card.addEventListener("keydown", function (event) {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    selectExam();
                }
            });
        });

        // -------------------------------------
        // PDF FILE SELECTION
        // -------------------------------------

        notesFile.addEventListener("change", function () {
            const file = this.files && this.files[0];

            if (!file) {
                notesFileName.textContent = "";
                return;
            }

            const validPDF =
                file.type === "application/pdf" ||
                file.name.toLowerCase().endsWith(".pdf");

            if (!validPDF) {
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
                    "PDF must be smaller than 25 MB.",
                    "#f87171"
                );
                return;
            }

            notesFileName.textContent = "Selected file: " + file.name;

            showMessage(
                "PDF selected successfully.",
                "#4ade80"
            );
        });

        // -------------------------------------
        // EXTRACT PDF TEXT
        // -------------------------------------

        async function extractPdfText(file) {
            if (!window.pdfjsLib) {
                throw new Error(
                    "PDF reading library did not load. Check your internet connection."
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

                let pageText = "";
                let previousY = null;

                content.items.forEach(item => {
                    if (typeof item.str !== "string") return;

                    const currentY =
                        item.transform && item.transform.length > 5
                            ? item.transform[5]
                            : null;

                    if (previousY !== null &&
                        currentY !== null &&
                        Math.abs(previousY - currentY) > 2) {
                        pageText += "\n";
                    } else if (pageText.length > 0) {
                        pageText += " ";
                    }

                    pageText += item.str;

                    if (currentY !== null) {
                        previousY = currentY;
                    }
                });

                extractedText +=
                    "\n\nPAGE " +
                    pageNumber +
                    "\n" +
                    pageText;
            }

            extractedText = extractedText.trim();

            if (!extractedText) {
                throw new Error(
                    "No readable text was found. Your PDF may be scanned or image-only. Please use a text-based PDF."
                );
            }

            if (extractedText.length > 95000) {
                throw new Error(
                    "Your PDF contains too much text. Please upload shorter notes."
                );
            }

            return extractedText;
        }

        // -------------------------------------
        // CLEAN GENERATED TEXT
        // -------------------------------------

        function cleanGeneratedText(text) {
            return String(text || "")
                .replace(/\r\n/g, "\n")
                .replace(/\r/g, "\n")
                .replace(/^```[a-z]*\s*/gim, "")
                .replace(/```/g, "")
                .replace(/\*\*/g, "")
                .replace(/__/g, "")
                .replace(/^#{1,6}\s*/gm, "")
                .trim();
        }

        // -------------------------------------
        // GENERATE QUESTIONS
        // -------------------------------------

        generateBtn.addEventListener("click", async function () {
            if (isGenerating) return;

            const file = notesFile.files && notesFile.files[0];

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

                const controller = new AbortController();

                const timeoutId = setTimeout(function () {
                    controller.abort();
                }, 55000);

                let response;

                try {
                    response = await fetch("/api/generate", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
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

                let data;

                try {
                    data = JSON.parse(responseText);
                } catch (error) {
                    console.error("Invalid backend response:", responseText);

                    throw new Error(
                        "The server returned an invalid response. Check the Vercel API deployment."
                    );
                }

                if (!response.ok) {
                    throw new Error(
                        data.error ||
                        data.message ||
                        "Server error. HTTP " + response.status
                    );
                }

                if (!data.success) {
                    throw new Error(
                        data.error || "Question generation failed."
                    );
                }

                if (typeof data.result !== "string" ||
                    !data.result.trim()) {
                    throw new Error(
                        "Gemini returned an empty result."
                    );
                }

                generatedResult = cleanGeneratedText(data.result);

                if (!generatedResult) {
                    throw new Error("Generated content is empty.");
                }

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

                if (error.name === "AbortError") {
                    showMessage(
                        "The request took too long. Please try again with a shorter PDF.",
                        "#f87171"
                    );
                } else {
                    showMessage(
                        error.message || "Something went wrong.",
                        "#f87171"
                    );
                }

            } finally {
                isGenerating = false;
                generateBtn.disabled = false;
                generateBtn.textContent = "Generate Questions";
            }
        });

        // -------------------------------------
        // RESET FORM
        // -------------------------------------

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

        // -------------------------------------
        // CLEAR FORM
        // -------------------------------------

        clearBtn.addEventListener("click", function () {
            if (isGenerating) return;

            resetForm();

            showMessage(
                "Form cleared successfully.",
                "#4ade80"
            );
        });

        // -------------------------------------
        // COPY GENERATED CONTENT
        // -------------------------------------

        copyBtn.addEventListener("click", async function () {
            if (!generatedResult.trim()) {
                showResultMessage(
                    "Generate questions before copying.",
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
                    "Copy failed. Please copy the text manually.",
                    "#f87171"
                );
            }
        });

        // -------------------------------------
        // DOWNLOAD PDF
        // -------------------------------------

        downloadBtn.addEventListener("click", async function () {
            if (!generatedResult.trim()) {
                showResultMessage(
                    "Generate questions before downloading the PDF.",
                    "#f87171"
                );
                return;
            }

            if (typeof window.html2pdf !== "function") {
                showResultMessage(
                    "PDF library did not load. Check your internet connection.",
                    "#f87171"
                );
                return;
            }

            const originalButtonText = downloadBtn.textContent;
            let pdfContainer = null;

            try {
                downloadBtn.disabled = true;
                downloadBtn.textContent = "Creating PDF...";

                showResultMessage("Preparing your PDF...");

                pdfContainer = document.createElement("div");

                pdfContainer.style.width = "750px";
                pdfContainer.style.padding = "35px";
                pdfContainer.style.background = "#ffffff";
                pdfContainer.style.color = "#111111";
                pdfContainer.style.fontFamily =
                    "Arial, Helvetica, sans-serif";
                pdfContainer.style.boxSizing = "border-box";
                pdfContainer.style.position = "fixed";
                pdfContainer.style.left = "0";
                pdfContainer.style.top = "0";
                pdfContainer.style.zIndex = "99999";

                const title = document.createElement("h1");
                title.textContent = "STUDYGEN AI";

                Object.assign(title.style, {
                    textAlign: "center",
                    color: "#5b21b6",
                    fontSize: "25px",
                    marginBottom: "8px"
                });

                pdfContainer.appendChild(title);

                const subtitle = document.createElement("h2");
                subtitle.textContent =
                    "Generated Questions and Answers";

                Object.assign(subtitle.style, {
                    textAlign: "center",
                    fontSize: "17px",
                    color: "#333333",
                    marginBottom: "18px"
                });

                pdfContainer.appendChild(subtitle);

                const meta = document.createElement("p");
                meta.textContent = resultMeta.textContent;

                Object.assign(meta.style, {
                    fontSize: "11px",
