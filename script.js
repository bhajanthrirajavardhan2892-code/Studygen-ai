
"use strict";

document.addEventListener("DOMContentLoaded", function () {

    const $ = id => document.getElementById(id);

    let notesText = "";
    let generatedResult = "";
    let busy = false;

    function showMessage(message, type = "info") {
        const el = $("statusMessage");
        if (!el) return;

        el.textContent = message;
        el.style.color =
            type === "error" ? "#ff6b6b" :
            type === "success" ? "#22c55e" : "#a78bfa";
    }

    function showResultMessage(message) {
        if ($("resultStatus")) {
            $("resultStatus").textContent = message;
        }
    }

    function cleanText(text) {
        return String(text || "")
            .replace(/\r\n/g, "\n")
            .replace(/^#{1,6}\s*/gm, "")
            .replace(/\*\*(.*?)\*\*/g, "$1")
            .replace(/__(.*?)__/g, "$1")
            .replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "$1")
            .replace(/`([^`]+)`/g, "$1")
            .replace(/^\s*[-*+]\s+/gm, "• ")
            .replace(/\n{3,}/g, "\n\n")
            .trim();
    }

    // SECTION NAVIGATION

    function showSection(name) {

        document.querySelectorAll(".section").forEach(section => {
            section.classList.remove("active");
        });

        const target = $(name + "Section");

        if (target) {
            target.classList.add("active");
        }

        document.querySelectorAll(".nav-btn").forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.section === name
            );
        });

        window.scrollTo(0, 0);
    }

    document.querySelectorAll(".nav-btn").forEach(button => {
        button.addEventListener("click", function () {
            showSection(this.dataset.section);
        });
    });

    // START BUTTON

    $("startBtn")?.addEventListener("click", () => {
        showSection("generator");
    });

    // EXAM CARDS

    document.querySelectorAll(".exam-card").forEach(card => {
        card.addEventListener("click", () => {
            if ($("examCategory")) {
                $("examCategory").value = card.dataset.exam || "College Examination";
            }

            showSection("generator");
            showMessage("Examination selected.", "success");
        });
    });

    // PDF UPLOAD

    $("notesFile")?.addEventListener("change", async function () {

        const file = this.files[0];

        notesText = "";

        if ($("notesFileName")) {
            $("notesFileName").textContent = "";
        }

        if (!file) return;

        if (!file.name.toLowerCase().endsWith(".pdf")) {
            showMessage("Please upload a PDF file.", "error");
            this.value = "";
            return;
        }

        if (!window.pdfjsLib) {
            showMessage("PDF library is not loaded.", "error");
            return;
        }

        try {

            showMessage("Reading PDF...");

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
                showMessage("No selectable text found in PDF.", "error");
                return;
            }

            $("notesFileName").textContent =
                file.name + " - " + pdf.numPages + " pages loaded";

            showMessage("PDF uploaded successfully.", "success");

        } catch (error) {
            console.error(error);
            showMessage("PDF error: " + error.message, "error");
        }
    });

    // CLEAR BUTTON

    $("clearBtn")?.addEventListener("click", () => {

        const defaults = {
            examCategory: "College Examination",
            competitiveExam: "",
            subject: "",
            chapter: "",
            marks: "All Marks",
            questionType: "Both",
            questionCount: "10",
            language: "Simple English"
        };

        Object.entries(defaults).forEach(([id, value]) => {
            if ($(id)) $(id).value = value;
        });

        if ($("notesFile")) $("notesFile").value = "";
        if ($("notesFileName")) $("notesFileName").textContent = "";

        notesText = "";

        showMessage("Form cleared successfully.", "success");
    });

    // GENERATE BUTTON

    $("generateBtn")?.addEventListener("click", async () => {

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

        if (!settings.subject || !settings.chapter) {
            showMessage("Enter subject and chapter.", "error");
            return;
        }

        if (!notesText) {
            showMessage("Upload your study PDF first.", "error");
            return;
        }

        busy = true;

        const button = $("generateBtn");
        button.disabled = true;
        button.textContent = "Generating...";

        showMessage("Generating questions...");
        showResultMessage("Please wait...");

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

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.error || "Generation failed.");
            }

            if (!data.result) {
                throw new Error("No questions returned.");
            }

            generatedResult = cleanText(data.result);

            $("resultContent").textContent = generatedResult;

            $("resultMeta").textContent =
                settings.subject + " | " +
                settings.chapter + " | " +
                settings.language;

            showResultMessage("Questions generated successfully.");
            showMessage("Questions generated successfully!", "success");

            showSection("results");

        } catch (error) {

            console.error("Generation error:", error);
            showMessage(error.message || "Generation failed.", "error");
            showResultMessage("Generation failed.");

        } finally {

            busy = false;
            button.disabled = false;
            button.textContent = "Generate Questions";

        }
    });

    // COPY BUTTON

    $("copyBtn")?.addEventListener("click", async () => {

        if (!generatedResult) {
            showResultMessage("Generate questions first.");
            return;
        }

        try {

            await navigator.clipboard.writeText(generatedResult);
            showResultMessage("Copied successfully.");

        } catch {

            const area = document.createElement("textarea");
            area.value = generatedResult;
            document.body.appendChild(area);
            area.select();

            const copied = document.execCommand("copy");
            area.remove();

            showResultMessage(
                copied ? "Copied successfully." : "Copy failed."
            );
        }
    });

    // DOWNLOAD PDF BUTTON

    $("downloadBtn")?.addEventListener("click", async () => {

        if (!generatedResult) {
            showResultMessage("Generate questions first.");
            return;
        }

        if (typeof window.html2pdf !== "function") {
            showResultMessage("PDF library failed to load.");
            return;
        }

        const button = $("downloadBtn");
        button.disabled = true;

        const container = document.createElement("div");

        try {

            container.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 794px;
                padding: 40px;
                background: white;
                color: black;
                font-family: Arial, sans-serif;
                font-size: 14px;
                line-height: 1.7;
                z-index: 99999;
            `;

            const heading = document.createElement("h1");
            heading.textContent = "STUDYGEN AI";
            heading.style.textAlign = "center";

            const subtitle = document.createElement("h2");
            subtitle.textContent = "Generated Questions and Answers";
            subtitle.style.textAlign = "center";

            const meta = document.createElement("p");
            meta.textContent = $("resultMeta").textContent;

            const content = document.createElement("div");
            content.textContent = generatedResult;
            content.style.whiteSpace = "pre-wrap";

            container.append(heading, subtitle, meta, content);
            document.body.appendChild(container);

            await new Promise(resolve => requestAnimationFrame(resolve));

            await html2pdf().set({
                margin: 12,
                filename: "STUDYGEN_AI_Questions.pdf",
                html2canvas: {
                    scale: 2,
                    backgroundColor: "#ffffff",
                    useCORS: true
                },
                jsPDF: {
                    unit: "mm",
                    format: "a4",
                    orientation: "portrait"
                }
            }).from(container).save();

            showResultMessage("PDF downloaded successfully.");

        } catch (error) {

            console.error("PDF error:", error);
            showResultMessage("PDF error: " + error.message);

        } finally {

            container.remove();
            button.disabled = false;

        }
    });

    // PRINT BUTTON

    $("printBtn")?.addEventListener("click", () => {

        if (!generatedResult) {
            showResultMessage("Generate questions first.");
            return;
        }

        const win = window.open("", "_blank");

        if (!win) {
            showResultMessage("Allow popups to print.");
            return;
        }

        const heading = win.document.createElement("h1");
        heading.textContent = "STUDYGEN AI";

        const content = win.document.createElement("pre");
        content.textContent = generatedResult;
        content.style.whiteSpace = "pre-wrap";
        content.style.fontFamily = "Arial";
        content.style.lineHeight = "1.7";

        win.document.body.append(heading, content);
        win.document.close();

        win.onload = () => win.print();
    });

    // NEW GENERATION BUTTON

    $("newGenerationBtn")?.addEventListener("click", () => {

        generatedResult = "";

        $("resultContent").textContent = "";
        $("resultMeta").textContent = "";

        showResultMessage("");
        showSection("generator");

        showMessage("Ready for a new generation.");
    });

    console.log("STUDYGEN AI: All event handlers initialized.");

});
