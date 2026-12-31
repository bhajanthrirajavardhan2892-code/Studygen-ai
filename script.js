
// =============================================
// STUDYGEN AI - FRONTEND
// GOOGLE GEMINI API INTEGRATION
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
    element.classList.toggle("hidden", key !== name);
  });

  document.querySelectorAll(".nav-btn").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.section === name
    );
  });

  const titles = {
    dashboard: "Dashboard",
    generator: "Question Generator",
    results: "Generated Results"
  };

  pageTitle.textContent = titles[name] || "Dashboard";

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

document.getElementById("startBtn").addEventListener("click", () => {
  showSection("generator");
});

// =============================================
// EXAM TYPE
// =============================================

function updateExamOptions() {
  const selected = document.querySelector(
    'input[name="examType"]:checked'
  );

  const competitiveOptions =
    document.getElementById("competitiveOptions");

  competitiveOptions.classList.toggle(
    "hidden",
    !selected || selected.value !== "competitive"
  );
}

document.querySelectorAll('input[name="examType"]').forEach(input => {
  input.addEventListener("change", updateExamOptions);
});

document.querySelectorAll(".exam-card").forEach(card => {
  card.addEventListener("click", () => {
    const exam = card.dataset.exam;

    const radio = document.querySelector(
      `input[name="examType"][value="${exam}"]`
    );

    if (radio) {
      radio.checked = true;
    }

    updateExamOptions();
    showSection("generator");
  });
});

// =============================================
// STATUS MESSAGE
// =============================================

function setStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("error", isError);
}

// =============================================
// PDF UPLOAD
// =============================================

document.getElementById("notesFile").addEventListener("change", event => {
  const file = event.target.files[0];

  document.getElementById("notesFileName").textContent =
    file ? file.name : "No file selected";

  setStatus("");
});

// =============================================
// EXTRACT PDF TEXT
// =============================================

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
    throw new Error("PDF size must be below 10 MB.");
  }

  if (!window.pdfjsLib) {
    throw new Error("PDF reader failed to load. Refresh the page.");
  }

  const pdf = await pdfjsLib.getDocument({
    data: new Uint8Array(await file.arrayBuffer())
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
      .map(item => item.str)
      .join(" ");

    extractedText +=
      `\n\nPAGE ${pageNumber}\n${pageText}`;

    if (extractedText.length > 100000) {
      throw new Error(
        "PDF text exceeds 100,000 characters. Upload shorter notes."
      );
    }
  }

  if (!extractedText.trim()) {
    throw new Error(
      "No selectable text found. Scanned PDFs need OCR."
    );
  }

  return extractedText;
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
      document.getElementById("competitiveExam").value,

    subject:
      document.getElementById("subject").value.trim(),

    chapter:
      document.getElementById("chapter").value.trim(),

    marks:
      document.getElementById("marks").value,

    questionType:
      document.getElementById("questionType").value,

    questionCount:
      Number(document.getElementById("questionCount").value),

    language:
      document.getElementById("language").value
  };
}

// =============================================
// DISPLAY SOURCES
// =============================================

function displaySources(sources) {
  const sourceList = document.getElementById("sourceList");

  sourceList.replaceChildren();

  if (!sources || sources.length === 0) {
    return;
  }

  const heading = document.createElement("h3");
  heading.textContent = "Web Sources Used";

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
      console.warn("Invalid source URL:", error);
    }
  });
}

// =============================================
// DISPLAY GENERATED QUESTIONS
// =============================================

function displayResult(result, sources, settings) {
  latestResult = result;
  latestSources = sources || [];

  const examName =
    settings.examType === "normal"
      ? "Normal Theory Exam"
      : settings.competitiveExam;

  document.getElementById("resultMeta").textContent =
    `${settings.subject} | ${examName} | ${settings.marks} | ${settings.questionType} | ${settings.language}`;

  // textContent prevents generated content from being treated as HTML.
  document.getElementById("resultContent").textContent = result;

  displaySources(latestSources);

  showSection("results");
}

// =============================================
// GENERATE QUESTIONS USING GEMINI
// =============================================

async function generateQuestions() {
  const button = document.getElementById("generateBtn");

  if (button.disabled) {
    return;
  }

  const settings = getSettings();

  if (!settings.subject) {
    setStatus("Please enter the subject name.", true);
    return;
  }

  const file = document.getElementById("notesFile").files[0];

  if (!file) {
    setStatus("Please upload your study notes PDF.", true);
    return;
  }

  button.disabled = true;
  button.textContent = "Analyzing Notes...";

  try {
    setStatus("Reading your PDF notes...");

    const notesText = await extractPDFText(file);

    setStatus("Connecting to Google Gemini AI...");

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
    `Request failed: HTTP ${response.status}`
  );
    }`
      );
    }

    if (!data.result) {
      throw new Error("Gemini did not return any questions.");
    }

    setStatus("Questions generated successfully!");

    displayResult(
      data.result,
      data.sources || [],
      settings
    );

  } catch (error) {
    console.error("STUDYGEN AI ERROR:", error);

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
// COPY QUESTIONS
// =============================================

document.getElementById("copyBtn").addEventListener(
  "click",
  async () => {
    if (!latestResult) {
      return;
    }

    try {
      await navigator.clipboard.writeText(latestResult);

      const button = document.getElementById("copyBtn");

      button.textContent = "Copied!";

      setTimeout(() => {
        button.textContent = "Copy";
      }, 1800);

    } catch (error) {
      alert("Copy is unavailable in this browser.");
    }
  }
);

// =============================================
// DOWNLOAD QUESTIONS
// =============================================

document.getElementById("downloadBtn").addEventListener(
  "click",
  () => {
    if (!latestResult) {
      return;
    }

    const sourceText = latestSources
      .map(source => `${source.title || "Source"}: ${source.uri}`)
      .join("\n");

    const content =
      latestResult +
      (sourceText ? "\n\nWEB SOURCES\n" + sourceText : "");

    const blob = new Blob(
      [content],
      { type: "text/plain;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = "STUDYGEN-AI-Questions.txt";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  }
);

// =============================================
// SAVE AS PDF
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
// INITIALIZE WEBSITE
// =============================================

updateExamOptions();
showSection("dashboard");

console.log("STUDYGEN AI - Gemini frontend loaded.");
