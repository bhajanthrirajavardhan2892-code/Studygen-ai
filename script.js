
// =============================================
// STUDYGEN AI - FRONTEND JAVASCRIPT
// Mistral AI Backend Integration
// =============================================

// Configure PDF.js
if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

// Page sections
const sections = {
  dashboard: document.getElementById("dashboardSection"),
  generator: document.getElementById("generatorSection"),
  results: document.getElementById("resultsSection")
};

const pageTitle = document.getElementById("pageTitle");
const statusMessage = document.getElementById("statusMessage");

let latestResult = "";
let latestSources = [];

// =============================================
// NAVIGATION
// =============================================

function showSection(name) {
  Object.entries(sections).forEach(([key, element]) => {
    if (element) {
      element.classList.toggle("hidden", key !== name);
    }
  });

  document.querySelectorAll(".nav-btn").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.section === name
    );
  });

  if (pageTitle) {
    pageTitle.textContent = {
      dashboard: "Dashboard",
      generator: "Question Generator",
      results: "Generated Results"
    }[name];
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll(".nav-btn").forEach(button => {
  button.addEventListener("click", () => {
    showSection(button.dataset.section);
  });
});

document.getElementById("startBtn").addEventListener("click", () => {
  showSection("generator");
});

document.querySelectorAll(".exam-card").forEach(card => {
  card.addEventListener("click", () => {
    const examRadio = document.querySelector(
      `input[name="examType"][value="${card.dataset.exam}"]`
    );

    if (examRadio) {
      examRadio.checked = true;
    }

    updateExamOptions();
    showSection("generator");
  });
});

// =============================================
// EXAM OPTIONS
// =============================================

function updateExamOptions() {
  const selected = document.querySelector(
    'input[name="examType"]:checked'
  );

  const options = document.getElementById("competitiveOptions");

  if (selected && options) {
    options.classList.toggle(
      "hidden",
      selected.value !== "competitive"
    );
  }
}

document.querySelectorAll('input[name="examType"]').forEach(input => {
  input.addEventListener("change", updateExamOptions);
});

// =============================================
// STATUS MESSAGE
// =============================================

function setStatus(message, isError = false) {
  if (!statusMessage) return;

  statusMessage.textContent = message;
  statusMessage.classList.toggle("error", isError);
}

// =============================================
// PDF UPLOAD
// =============================================

const notesFile = document.getElementById("notesFile");

notesFile.addEventListener("change", event => {
  const file = event.target.files[0];

  document.getElementById("notesFileName").textContent =
    file ? file.name : "No file selected";

  setStatus(file ? "PDF selected: " + file.name : "");
});

async function extractPDFText(file) {
  if (!file) {
    throw new Error("Please upload your study notes PDF.");
  }

  if (
    file.type !== "application/pdf" &&
    !file.name.toLowerCase().endsWith(".pdf")
  ) {
    throw new Error("Please select a PDF file.");
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error("PDF must be smaller than 10 MB.");
  }

  if (!window.pdfjsLib) {
    throw new Error(
      "PDF reader failed to load. Refresh the page and try again."
    );
  }

  const pdf = await pdfjsLib.getDocument({
    data: await file.arrayBuffer()
  }).promise;

  let text = "";

  for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
    const page = await pdf.getPage(pageNo);
    const content = await page.getTextContent();

    text += "\n\nPAGE " + pageNo + "\n";

    text += content.items
      .map(item => item.str)
      .join(" ");

    if (text.length > 100000) {
      throw new Error(
        "PDF text exceeds 100,000 characters. Please upload a shorter PDF."
      );
    }
  }

  if (!text.trim()) {
    throw new Error(
      "No selectable text found. Scanned PDFs need OCR."
    );
  }

  return text;
}

// =============================================
// GET USER SETTINGS
// =============================================

function getSettings() {
  const selectedExam = document.querySelector(
    'input[name="examType"]:checked'
  );

  return {
    examType: selectedExam ? selectedExam.value : "normal",

    competitiveExam:
      selectedExam?.value === "competitive"
        ? document.getElementById("competitiveExam").value
        : "",

    subject: document.getElementById("subject").value.trim(),

    chapter: document.getElementById("chapter").value.trim(),

    marks: document.getElementById("marks").value,

    questionType: document.getElementById("questionType").value,

    questionCount: Number(
      document.getElementById("questionCount").value
    ),

    answerLanguage: document.getElementById("language").value
  };
}

// =============================================
// DISPLAY WEB SOURCES
// =============================================

function displaySources(sources) {
  const sourceList = document.getElementById("sourceList");

  sourceList.replaceChildren();

  if (!sources || !sources.length) return;

  const heading = document.createElement("h3");
  heading.textContent = "Web sources used";

  sourceList.appendChild(heading);

  sources.forEach(source => {
    try {
      const url = new URL(source.uri);

      if (
        url.protocol !== "https:" &&
        url.protocol !== "http:"
      ) {
        return;
      }

      const link = document.createElement("a");

      link.href = url.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = source.title || url.hostname;

      sourceList.appendChild(link);
    } catch (error) {
      console.warn("Invalid source URL:", source.uri);
    }
  });
}

// =============================================
// DISPLAY GENERATED RESULTS
// =============================================

function displayResult(result, sources, settings) {
  latestResult = result;
  latestSources = sources || [];

  document.getElementById("resultMeta").textContent =
    `${settings.subject} | ${
      settings.examType === "normal"
        ? "Normal Theory Exam"
        : settings.competitiveExam
    } | ${settings.marks} | ${settings.questionType} | ${settings.answerLanguage}`;

  document.getElementById("resultContent").textContent = result;

  displaySources(latestSources);

  showSection("results");
}

// =============================================
// MAIN QUESTION GENERATION
// =============================================

async function generateQuestions() {
  const button = document.getElementById("generateBtn");

  try {
    const settings = getSettings();

    // Validate subject
    if (!settings.subject) {
      throw new Error("Please enter the subject name.");
    }

    // Validate PDF
    const file = notesFile.files[0];

    if (!file) {
      throw new Error("Please upload your study notes PDF.");
    }

    button.disabled = true;
    button.textContent = "Analysing Notes...";

    setStatus("Reading your study notes...");

    const notesText = await extractPDFText(file);

    // IMPORTANT: Send settings and notesText
    // in the same structure expected by backend.

    const requestData = {
      settings: settings,
      notesText: notesText
    };

    console.log("Subject:", settings.subject);
    console.log("Sending request to Mistral backend...");

    setStatus("Sending notes to Mistral AI...");

    const response = await fetch("/api/generate", {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify(requestData)
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.details ||
        data.error ||
        `Generation failed: HTTP ${response.status}`
      );
    }

    if (!data.result) {
      throw new Error(
        "No questions were returned by Mistral AI."
      );
    }

    setStatus("Questions generated successfully!");

    displayResult(
      data.result,
      data.sources || [],
      settings
    );

  } catch (error) {
    console.error("STUDYGEN AI Error:", error);

    setStatus(
      error.message || "Something went wrong.",
      true
    );

  } finally {
    button.disabled = false;
    button.textContent = "✦ Generate Questions";
  }
}

document.getElementById("generateBtn").addEventListener(
  "click",
  generateQuestions
);

// =============================================
// COPY RESULTS
// =============================================

document.getElementById("copyBtn").addEventListener(
  "click",
  async () => {
    if (!latestResult) return;

    try {
      await navigator.clipboard.writeText(latestResult);

      const button = document.getElementById("copyBtn");

      button.textContent = "Copied!";

      setTimeout(() => {
        button.textContent = "Copy";
      }, 1800);

    } catch {
      alert("Copy is unavailable in this browser.");
    }
  }
);

// =============================================
// DOWNLOAD RESULTS
// =============================================

document.getElementById("downloadBtn").addEventListener(
  "click",
  () => {
    if (!latestResult) return;

    const sourceText = latestSources
      .map(source =>
        `${source.title || "Source"}: ${source.uri}`
      )
      .join("\n");

    const blob = new Blob(
      [
        latestResult +
        "\n\nWEB SOURCES\n" +
        sourceText
      ],
      {
        type: "text/plain;charset=utf-8"
      }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = "STUDYGEN-AI-Questions.txt";
    link.click();

    URL.revokeObjectURL(url);
  }
);

// =============================================
// PRINT / SAVE AS PDF
// =============================================

document.getElementById("printBtn").addEventListener(
  "click",
  () => {
    if (latestResult) {
      window.print();
    }
  }
);

// =============================================
// NEW GENERATION
// =============================================

document.getElementById("newGenerationBtn").addEventListener(
  "click",
  () => {
    showSection("generator");
  }
);

// =============================================
// INITIALIZE APPLICATION
// =============================================

updateExamOptions();
showSection("dashboard");

console.log("STUDYGEN AI frontend loaded successfully.");
