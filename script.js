if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

const sections = {
  dashboard: document.getElementById("dashboardSection"),
  generator: document.getElementById("generatorSection"),
  results: document.getElementById("resultsSection")
};
const pageTitle = document.getElementById("pageTitle");
const statusMessage = document.getElementById("statusMessage");
let notesText = "";
let latestResult = "";
let latestSources = [];

function showSection(name) {
  Object.entries(sections).forEach(([key, element]) => element.classList.toggle("hidden", key !== name));
  document.querySelectorAll(".nav-btn").forEach(button => button.classList.toggle("active", button.dataset.section === name));
  pageTitle.textContent = { dashboard: "Dashboard", generator: "Question Generator", results: "Generated Results" }[name];
  window.scrollTo({ top: 0, behavior: "smooth" });
}
document.querySelectorAll(".nav-btn").forEach(button => button.addEventListener("click", () => showSection(button.dataset.section)));
document.getElementById("startBtn").addEventListener("click", () => showSection("generator"));
document.querySelectorAll(".exam-card").forEach(card => card.addEventListener("click", () => {
  document.querySelector(`input[name="examType"][value="${card.dataset.exam}"]`).checked = true;
  updateExamOptions(); showSection("generator");
}));

function updateExamOptions() {
  const selected = document.querySelector('input[name="examType"]:checked').value;
  document.getElementById("competitiveOptions").classList.toggle("hidden", selected !== "competitive");
}
document.querySelectorAll('input[name="examType"]').forEach(input => input.addEventListener("change", updateExamOptions));
function setStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("error", isError);
}
document.getElementById("notesFile").addEventListener("change", event => {
  const file = event.target.files[0];
  document.getElementById("notesFileName").textContent = file ? file.name : "No file selected";
  notesText = "";
});

async function extractPDFText(file) {
  if (!file) throw new Error("Please upload your study notes PDF.");
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) throw new Error("Please select a PDF file.");
  if (file.size > 10 * 1024 * 1024) throw new Error("PDF must be smaller than 10 MB.");
  if (!window.pdfjsLib) throw new Error("PDF reader failed to load. Refresh the page and try again.");
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  let text = "";
  for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
    const page = await pdf.getPage(pageNo);
    const content = await page.getTextContent();
    text += "\n" + content.items.map(item => item.str).join(" ");
    if (text.length > 120000) throw new Error("Your PDF contains too much text. Please upload a shorter PDF.");
  }
  if (!text.trim()) throw new Error("No selectable text found. Scanned PDFs need OCR before uploading.");
  return text;
}
function getSettings() {
  const examType = document.querySelector('input[name="examType"]:checked').value;
  return {
    examType,
    competitiveExam: examType === "competitive" ? document.getElementById("competitiveExam").value : "",
    subject: document.getElementById("subject").value.trim(),
    chapter: document.getElementById("chapter").value.trim(),
    marks: document.getElementById("marks").value,
    questionType: document.getElementById("questionType").value,
    questionCount: Number(document.getElementById("questionCount").value),
    language: document.getElementById("language").value
  };
}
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
      if (url.protocol !== "https:" && url.protocol !== "http:") return;
      const link = document.createElement("a");
      link.href = url.href; link.target = "_blank"; link.rel = "noopener noreferrer";
      link.textContent = source.title || url.hostname;
      sourceList.appendChild(link);
    } catch {}
  });
}
function displayResult(result, sources, settings) {
  latestResult = result; latestSources = sources || [];
  document.getElementById("resultMeta").textContent =
    `${settings.subject} • ${settings.examType === "normal" ? "Normal Theory Exam" : settings.competitiveExam} • ${settings.questionType} • ${settings.language}`;
  document.getElementById("resultContent").textContent = result;
  displaySources(latestSources); showSection("results");
}
async function generateQuestions() {
  const settings = getSettings();
  if (!settings.subject) { setStatus("Please enter the subject name.", true); return; }
  const file = document.getElementById("notesFile").files[0];
  if (!file) { setStatus("Please upload your study notes PDF.", true); return; }
  const button = document.getElementById("generateBtn");
  button.disabled = true; button.textContent = "Analyzing...";
  try {
    setStatus("Reading your study notes...");
    notesText = await extractPDFText(file);
    setStatus("Analyzing your notes and searching available public exam resources...");
    const response = await fetch("/api/generate", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settings, notesText })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Question generation failed (HTTP ${response.status}).`);
    if (!data.result) throw new Error("No questions were returned. Please try again.");
    displayResult(data.result, data.sources || [], settings);
  } catch (error) {
    setStatus(error.message || "Something went wrong.", true);
  } finally {
    button.disabled = false; button.textContent = "✦ Generate Questions";
  }
}
document.getElementById("generateBtn").addEventListener("click", generateQuestions);
document.getElementById("copyBtn").addEventListener("click", async () => {
  if (!latestResult) return;
  try {
    await navigator.clipboard.writeText(latestResult);
    const button = document.getElementById("copyBtn");
    button.textContent = "Copied!";
    setTimeout(() => { button.textContent = "Copy"; }, 1800);
  } catch { alert("Copy is unavailable in this browser."); }
});
document.getElementById("downloadBtn").addEventListener("click", () => {
  if (!latestResult) return;
  const sourceText = latestSources.map(source => `${source.title || "Source"}: ${source.uri}`).join("\n");
  const blob = new Blob([latestResult + "\n\nWEB SOURCES\n" + sourceText], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = "STUDYGEN-AI-Questions.txt"; link.click();
  URL.revokeObjectURL(url);
});
document.getElementById("printBtn").addEventListener("click", () => { if (latestResult) window.print(); });
document.getElementById("newGenerationBtn").addEventListener("click", () => showSection("generator"));
updateExamOptions();
showSection("dashboard");
