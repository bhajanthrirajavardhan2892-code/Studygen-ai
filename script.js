
"use strict";

document.addEventListener("DOMContentLoaded", () => {

    const $ = id => document.getElementById(id);

    const ids = [
        "dashboardSection", "generatorSection", "resultsSection",
        "startBtn", "examCategory", "competitiveExam",
        "subject", "chapter", "marks", "questionType",
        "questionCount", "language", "notesFile",
        "notesFileName", "generateBtn", "clearBtn",
        "statusMessage", "resultMeta", "resultStatus",
        "resultContent", "copyBtn", "downloadBtn",
        "printBtn", "newGenerationBtn"
    ];

    const missing = ids.filter(id => !$(id));

    if (missing.length) {
        console.error("Missing HTML elements:", missing);
        alert("Missing HTML elements: " + missing.join(", "));
        return;
    }

    let notesText = "";
    let generatedResult = "";
    let busy = false;

    function message(value, type = "info") {
        $("statusMessage").textContent = String(value);
        $("statusMessage").style.color =
            type === "error" ? "#ff6b6b" :
            type === "success" ? "#22c55e" : "#a78bfa";
    }

    function resultMessage(value) {
        $("resultStatus").textContent = String(value);
    }

    function errorText(value) {
        if (typeof value === "string") return value;
        if (value && typeof value.message === "string") {
            return value.message;
        }

        try {
            return JSON.stringify(value);
        } catch {
            return "Unknown error";
        }
    }

    // Remove Markdown formatting without removing meaningful
    // mathematical symbols or normal slash characters.

    function cleanText(value) {
        return String(value || "")
            .replace(/\r\n/g, "\n")
            .replace(/```[\s\S]*?```/g, match =>
                match.replace(/^```[^\n]*\n?/, "").replace(/```$/, "")
            )
            .replace(/^#{1,6}\s*/gm, "")
            .replace(/\*\*(.*?)\*\*/g, "$1")
            .replace(/__(.*?)__/g, "$1")
            .replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "$1")
            .replace(/(?<!_)_([^_\n]+)_(?!_)/g, "$1")
            .replace(/`([^`]+)`/g, "$1")
            .replace(/^\s*[-*+]\s+/gm, "• ")
            .replace(/^\s*---+\s*$/gm, "")
            .replace(/\n{3,}/g, "\n\n")
            .trim();
    }

    function showSection(name) {
        document.querySelectorAll(".section").forEach(section => {
            section.classList.remove("active");
        });

        const section = $(name + "Section");

        if (section) section.classList.add("active");

        document.querySelectorAll(".nav-btn").forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.section === name
            );
        });

        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    // Navigation

    document.querySelectorAll(".nav-btn").forEach(button => {
        button.addEventListener("click", () => {
            showSection(button.dataset.section);
        });
    });

    $("startBtn").addEventListener("click", () => {
        showSection("generator");
    });

    // Exam cards

    document.querySelectorAll(".exam-card").forEach(card => {

        const selectExam = () => {
            $("examCategory").value = card.dataset.exam;
            showSection("generator");
            message(card.dataset.exam + " selected.", "success");
        };

        card.addEventListener("click", selectExam);

        card.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                selectExam();
            }
        });
    });

    // Upload and read PDF

    $("notesFile").addEventListener("change", async event => {

        const file = event.target.files[0];

        notesText = "";
        $("notesFileName").textContent = "";

        if (!file) return;

        if (
            file.type !== "application/pdf" &&
            !file.name.toLowerCase().endsWith(".pdf")
        ) {
            message("Please select a PDF file.", "error");
            event.target.value = "";
            return;
        }

        if (file.size > 15 * 1024 * 1024) {
            message("PDF must be smaller than 15 MB.", "error");
            event.target.value = "";
            return;
        }

        if (!window.pdfjsLib) {
            message("PDF.js failed to load. Refresh the page.", "error");
            return;
        }

        try {
            message("Reading PDF. Please wait...");

            pdfjsLib.GlobalWorkerOptions.workerSrc =
                "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

            const buffer = await file.arrayBuffer();

            const pdf = await pdfjsLib.getDocument({
                data: new Uint8Array(buffer)
            }).promise;

            const pages = [];

            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const content = await page.getTextContent();

                pages.push(
                    content.items.map(item => item.str).join(" ")
                );
            }

            notesText = pages.join("\n\n").trim();

            if (!notesText) {
                message(
                    "No selectable text found. This PDF may need OCR.",
                    "error"
                );
                return;
            }

            $("notesFileName").textContent =
                file.name + " - " + pdf.numPages + " pages loaded";

            message("PDF uploaded and read successfully.", "success");

        } catch (error) {
            console.error("PDF reading error:", error);
            message("PDF reading failed: " + errorText(error), "error");
        }
    });

    // Clear form

    $("clearBtn").addEventListener("click", () => {

        $("examCategory").value = "College Examination";
        $("competitiveExam").value = "";
        $("subject").value = "";
        $("chapter").value = "";
        $("marks").value = "All Marks";
        $("questionType").value = "Both";
        $("questionCount").value = "10";
        $("language").value = "Simple English";

        $("notesFile").value = "";
        $("notesFileName").textContent = "";

        notesText = "";

        message("Form cleared successfully.", "success");
    });

    // Generate questions

    $("generateBtn").addEventListener("click", async () => {

        if (busy) return;

        const settings = {
            examCategory: $("examCategory").value,
            competitiveExam: $("competitiveExam").value.trim(),
            subject: $("subject").value.trim(),
            chapter: $("chapter").value.trim(),
            marks: $("marks").value,
            questionType: $("questionType").value,
            questionCount: $("questionCount").value,
            language: $("language").value
        };

        if (!settings.subject) {
            message("Enter your subject.", "error");
            $("subject").focus();
            return;
        }

        if (!settings.chapter) {
            message("Enter your chapter or topic.", "error");
            $("chapter").focus();
            return;
        }

        if (!notesText) {
            message("Upload a readable PDF first.", "error");
            return;
        }

        busy = true;

        const button = $("generateBtn");
        button.disabled = true;
        button.textContent = "Generating...";

        message("Connecting to Gemini AI. Please wait...");
        resultMessage("Generating questions...");

        try {

            const response = await fetch("/api/generate", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },
                body: JSON.stringify({
                    settings,
                    notesText
                })
            });

            const raw = await response.text();

            let data;

            try {
                data = JSON.parse(raw);
            } catch {
                console.error("Server response:", raw);
                throw new Error(
                    "Invalid server response. HTTP " + response.status
                );
            }

            if (!response.ok || data.success !== true) {
                throw new Error(
                    errorText(data.error || data.message || "Generation failed.")
                );
            }

            if (typeof data.result !== "string" || !data.result.trim()) {
                throw new Error("The backend returned an empty result.");
            }

            generatedResult = cleanText(data.result);

            $("resultContent").textContent = generatedResult;

            $("resultMeta").textContent =
                settings.subject + " | " +
                settings.chapter + " | " +
                settings.language;

            resultMessage("Questions generated successfully.");
            message("Questions generated successfully!", "success");

            showSection("results");

        } catch (error) {

            console.error("Generation error:", error);

            message("Generation failed: " + errorText(error), "error");
            resultMessage("Generation failed.");

        } finally {

            busy = false;
            button.disabled = false;
            button.textContent = "Generate Questions";

        }
    });

    // Copy

    $("copyBtn").addEventListener("click", async () => {

        if (!generatedResult) {
            resultMessage("Generate questions first.");
            return;
        }

        try {

            await navigator.clipboard.writeText(generatedResult);
            resultMessage("Questions copied successfully.");

        } catch {

            const area = document.createElement("textarea");
            area.value = generatedResult;
            document.body.appendChild(area);
            area.select();

            const copied = document.execCommand("copy");
            area.remove();

            resultMessage(
                copied
                    ? "Questions copied successfully."
                    : "Copy failed. Please copy manually."
            );
        }
    });

    // Download PDF - corrected

    $("downloadBtn").addEventListener("click", async () => {

        if (!generatedResult) {
            resultMessage("Generate questions before downloading.");
            return;
        }

        if (typeof window.html2pdf !== "function") {
            resultMessage("PDF library did not load. Refresh the page.");
            return;
        }

        const button = $("downloadBtn");
        button.disabled = true;

        let container = null;

        try {

            resultMessage("Creating your PDF. Please wait...");

            container = document.createElement("div");

            container.style.position = "fixed";
            container.style.left = "0";
            container.style.top = "0";
            container.style.width = "794px";
            container.style.padding = "45px";
            container.style.boxSizing = "border-box";
            container.style.backgroundColor = "#ffffff";
            container.style.color = "#111111";
            container.style.fontFamily = "Arial, sans-serif";
            container.style.fontSize = "12pt";
            container.style.lineHeight = "1.6";
            container.style.zIndex = "-9999";
            container.style.opacity = "1";

            const heading = document.createElement("h1");
            heading.textContent = "STUDYGEN AI";
            heading.style.textAlign = "center";
            heading.style.fontSize = "24px";
            heading.style.marginBottom = "8px";

            const subheading = document.createElement("h2");
            subheading.textContent = "Generated Questions and Answers";
            subheading.style.textAlign = "center";
            subheading.style.fontSize = "16px";
            subheading.style.marginBottom = "25px";

            const meta = document.createElement("p");
            meta.textContent = $("resultMeta").textContent;
            meta.style.textAlign = "center";
            meta.style.marginBottom = "25px";

            const content = document.createElement("div");

            content.textContent = generatedResult;
            content.style.whiteSpace = "pre-wrap";
            content.style.overflowWrap = "break-word";
            content.style.fontSize = "12pt";
            content.style.lineHeight = "1.7";

            container.append(
                heading,
                subheading,
                meta,
                content
            );

            // IMPORTANT: Attach the content to the document
            // before html2pdf captures it.

            document.body.appendChild(container);

            await new Promise(resolve => {
                requestAnimationFrame(() => {
                    requestAnimationFrame(resolve);
                });
            });

            await window.html2pdf()
                .set({
                    margin: [12, 12, 12, 12],
                    filename: "STUDYGEN_AI_Questions.pdf",
                    image: {
                        type: "jpeg",
                        quality: 0.98
                    },
                    html2canvas: {
                        scale: 2,
                        backgroundColor: "#ffffff",
                        useCORS: true,
                        logging: false,
                        scrollX: 0,
                        scrollY: 0
                    },
                    pagebreak: {
                        mode: ["css", "legacy"]
                    },
                    jsPDF: {
                        unit: "mm",
                        format: "a4",
                        orientation: "portrait"
                    }
                })
                .from(container)
                .save();

            resultMessage("PDF downloaded successfully.");

        } catch (error) {

            console.error("PDF generation error:", error);
            resultMessage("PDF download failed: " + errorText(error));

        } finally {

            if (container && container.parentNode) {
                container.parentNode.removeChild(container);
            }

            button.disabled = false;
        }
    });

    // Print

    $("printBtn").addEventListener("click", () => {

        if (!generatedResult) {
            resultMessage("Generate questions before printing.");
            return;
        }

        const win = window.open("", "_blank");

        if (!win) {
            resultMessage("Allow popups to print.");
            return;
        }

        const heading = win.document.createElement("h1");
        heading.textContent = "STUDYGEN AI";

        const meta = win.document.createElement("p");
        meta.textContent = $("resultMeta").textContent;

        const content = win.document.createElement("pre");
        content.textContent = generatedResult;
        content.style.whiteSpace = "pre-wrap";
        content.style.fontFamily = "Arial, sans-serif";
        content.style.fontSize = "12pt";
        content.style.lineHeight = "1.7";

        win.document.body.style.padding = "30px";
        win.document.body.style.fontFamily = "Arial, sans-serif";

        win.document.body.append(heading, meta, content);

        win.document.close();
        win.focus();

        setTimeout(() => win.print(), 300);
    });

    // New generation

    $("newGenerationBtn").addEventListener("click", () => {

        generatedResult = "";

        $("resultContent").textContent = "";
        $("resultMeta").textContent = "";

        resultMessage("");

        showSection("generator");
        message("Ready for a new generation.");
    });

    console.log("STUDYGEN AI initialized successfully.");

});
