
// =====================================
// STUDYGEN AI - FRONTEND JAVASCRIPT
// Mistral AI Backend Integration
// =====================================

if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

// Existing page sections
const sections = {
  dashboard: document.getElementById("dashboardSection"),
  generator: document.getElementById("generatorSection"),
  results: document.getElementById("resultsSection")
};

// Find fields using common IDs or names
function findField(ids, names) {
  for (const id of ids) {
    const element = document.getElementById(id);
    if (element) return element;
  }

  for (const name of names) {
    const element = document.querySelector(
      `[name="${name}"]`
    );
    if (element) return element;
  }

  return null;
}

const notesFile = document.getElementById("notesFile");

const subjectField = findField(
  ["subject", "subjectInput", "subjectName"],
  ["subject"]
);

const chapterField = findField(
  ["chapter", "chapterInput", "topic"],
  ["chapter", "topic"]
);

const examTypeField = findField(
  ["examType", "examTypeSelect"],
  ["examType"]
);

const competitiveExamField = findField(
  ["competitiveExam", "competitiveExamSelect"],
  ["competitiveExam"]
);

const marksField = findField(
  ["marks", "marksSelect"],
  ["marks"]
);

const questionTypeField = findField(
  ["questionType", "questionTypeSelect"],
  ["questionType"]
);

const questionCountField = findField(
  ["questionCount", "numberOfQuestions"],
  ["questionCount"]
);

const languageField = findField(
  ["answerLanguage", "language"],
  ["answerLanguage"]
);

// Find the generate button
const generateButton =
  document.getElementById("generateBtn") ||
  document.getElementById("generateButton") ||
  [...document.querySelectorAll("button")].find(
    button =>
      button.textContent.toLowerCase().includes("generate questions")
  );

// Find or create a status message
function getStatusElement() {
  let status = document.getElementById("generationStatus");

  if (!status) {
    status = document.createElement("p");
    status.id = "generationStatus";

    if (generateButton) {
      generateButton.insertAdjacentElement("afterend", status);
    }
  }

  return status;
}

function showStatus(message, isError = false) {
  const status = getStatusElement();

  status.textContent = message;
  status.style.color = isError ? "#ff8295" : "#65d6a5";
  status.style.marginTop = "15px";
}

// Extract text from uploaded PDF
async function extractPDFText(file) {
  if (!window.pdfjsLib) {
    throw new Error(
      "PDF reader is unavailable. Please reload the website."
    );
  }

  const buffer = await file.arrayBuffer();

  const pdf = await pdfjsLib.getDocument({
    data: new Uint8Array(buffer)
  }).promise;

  let extractedText = "";

  for (let pageNumber = 1;
       pageNumber <= pdf.numPages;
       pageNumber++) {

    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();

    const pageText = content.items
      .map(item => item.str)
      .join(" ");

    extractedText +=
      `\n\nPAGE ${pageNumber}\n${pageText}`;
  }

  if (!extractedText.trim()) {
    throw new Error(
      "No selectable text found in this PDF. Scanned PDFs need OCR."
    );
  }

  return extractedText;
}

// Display generated questions
function displayResults(text) {
  let resultsSection =
    document.getElementById("resultsSection");

  if (!resultsSection) {
    resultsSection = document.createElement("section");
    resultsSection.id = "resultsSection";
    resultsSection.style.padding = "20px";

    document.querySelector("main")?.appendChild(
      resultsSection
    );

    if (!resultsSection.parentElement) {
      document.body.appendChild(resultsSection);
    }
  }

  resultsSection.innerHTML = "";

  const heading = document.createElement("h2");
  heading.textContent = "Your Important Questions";

  const output = document.createElement("pre");
  output.id = "generatedQuestions";
  output.textContent = text;
  output.style.whiteSpace = "pre-wrap";
  output.style.overflowWrap = "anywhere";
  output.style.padding = "16px";
  output.style.borderRadius = "12px";
  output.style.background = "#151d35";
  output.style.color = "#ffffff";
  output.style.lineHeight = "1.7";

  const copyButton = document.createElement("button");
  copyButton.textContent = "Copy Questions";

  copyButton.onclick = async () => {
    await navigator.clipboard.writeText(text);
    copyButton.textContent = "Copied!";
  };

  const downloadButton = document.createElement("button");
  downloadButton.textContent = "Download TXT";

  downloadButton.onclick = () => {
    const blob = new Blob([text], {
      type: "text/plain;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "STUDYGEN-AI-Questions.txt";
    link.click();

    URL.revokeObjectURL(url);
  };

  resultsSection.append(
    heading,
    copyButton,
    downloadButton,
    output
  );

  resultsSection.scrollIntoView({
    behavior: "smooth"
  });
}

// Main question generation function
async function generateQuestions() {
  try {
    if (!notesFile || !notesFile.files.length) {
      throw new Error("Please upload your study notes PDF.");
    }

    if (!subjectField || !subjectField.value.trim()) {
      throw new Error("Please enter your subject.");
    }

    const file = notesFile.files[0];

    if (file.type !== "application/pdf") {
      throw new Error("Please upload a PDF file.");
    }

    if (file.size > 10 * 1024 * 1024) {
      throw new Error("PDF size must be below 10 MB.");
    }

    if (generateButton) {
      generateButton.disabled = true;
      generateButton.textContent = "Analysing Notes...";
    }

    showStatus("Reading your PDF notes...");

    const notesText = await extractPDFText(file);

    if (notesText.length > 100000) {
      showStatus(
        "Large PDF detected. Analysing the first 100,000 characters."
      );
    } else {
      showStatus("Sending notes to Mistral AI...");
    }

    const requestData = {
      notesText: notesText,
      subject: subjectField.value.trim(),

      chapter: chapterField?.value?.trim() || "",

      examType: examTypeField?.value || "Normal Theory Exam",

      competitiveExam:
        competitiveExamField?.value || "",

      marks: marksField?.value || "All Marks",

      questionType:
        questionTypeField?.value || "Both",

      questionCount:
        questionCountField?.value || "10",

      answerLanguage:
        languageField?.value || "Simple English"
    };

    const response = await fetch("/api/generate", {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify(requestData)
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.details ||
        data.error ||
        "Question generation failed."
      );
    }

    if (!data.result) {
      throw new Error("No questions were returned by the AI.");
    }

    showStatus("Questions generated successfully!");

    displayResults(data.result);

  } catch (error) {
    console.error("STUDYGEN AI Error:", error);

    showStatus(error.message, true);

  } finally {
    if (generateButton) {
      generateButton.disabled = false;
      generateButton.textContent = "✦ Generate Questions";
    }
  }
}

// Connect generate button
if (generateButton) {
  generateButton.addEventListener("click", event => {
    event.preventDefault();
    generateQuestions();
  });
} else {
  console.error("Generate Questions button not found.");
}

// PDF upload confirmation
if (notesFile) {
  notesFile.addEventListener("change", () => {
    if (notesFile.files.length) {
      showStatus(
        "PDF selected: " + notesFile.files[0].name
      );
    }
  });
}

console.log("STUDYGEN AI frontend loaded successfully.");
