
module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      success: false,
      error: "Only POST requests are allowed."
    });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        success: false,
        error: "GEMINI_API_KEY is missing in Vercel Environment Variables."
      });
    }

    const { settings = {}, notesText = "" } = req.body || {};

    if (typeof notesText !== "string" || !notesText.trim()) {
      return res.status(400).json({
        success: false,
        error: "No PDF notes text received."
      });
    }

    if (!settings.subject || !settings.chapter) {
      return res.status(400).json({
        success: false,
        error: "Subject and chapter are required."
      });
    }

    const allowedMarks = ["All Marks", "2", "5", "10", "15"];
    const allowedTypes = ["Both", "Theory", "MCQ"];
    const allowedLanguages = ["Simple English", "Telugu", "Hindi"];
    const allowedCounts = ["5", "10", "15", "20", "30"];

    const marks = allowedMarks.includes(String(settings.marks))
      ? String(settings.marks) : "All Marks";
    const questionType = allowedTypes.includes(settings.questionType)
      ? settings.questionType : "Both";
    const language = allowedLanguages.includes(settings.language)
      ? settings.language : "Simple English";
    const count = allowedCounts.includes(String(settings.questionCount))
      ? String(settings.questionCount) : "10";

    const subject = String(settings.subject).slice(0, 150);
    const chapter = String(settings.chapter).slice(0, 200);
    const exam = String(settings.exam || "Normal Exam").slice(0, 100);

    const prompt = `
You are STUDYGEN AI, an expert exam preparation tutor.

Create ${count} questions and complete answers using the supplied notes.

EXAM: ${exam}
SUBJECT: ${subject}
CHAPTER: ${chapter}
MARKS: ${marks}
QUESTION TYPE: ${questionType}
ANSWER LANGUAGE: ${language}

INSTRUCTIONS:
1. Use the supplied notes as the source. Do not invent syllabus topics.
2. Cover important topics in the selected chapter.
3. Generate exactly ${count} questions.
4. Follow the requested marks and question type.
5. Theory questions must have complete, exam-ready answers.
6. Long answers must contain sufficient detail for their marks, including definitions, explanations, examples, formulas and conclusions where relevant.
7. MCQs must have four options, the correct answer and a short explanation.
8. Numerical problems must show formula, substitution, calculation and final answer.
9. Use clear and simple language in ${language}.
10. Avoid repeated questions.
11. If the notes do not contain enough information for a topic, do not invent an answer.
12. Use plain text. Do not use Markdown asterisks, hashtags, or decorative formatting.
13. Use clear labels: QUESTION 1, ANSWER, OPTIONS, CORRECT ANSWER.

STUDY NOTES:
${notesText.slice(0, 100000)}
`;

    const model = "gemini-3.5-flash-lite";
    const url =
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 55000);

    let googleResponse;

    try {
      googleResponse = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [{
            role: "user",
            parts: [{ text: prompt }]
          }]
        }),
        signal: controller.signal
      });
    } finally {
      clearTimeout(timeout);
    }

    const resultData = await googleResponse.json().catch(() => ({}));

    if (!googleResponse.ok) {
      console.error("Gemini response error:", resultData);
      return res.status(502).json({
        success: false,
        error: resultData?.error?.message ||
          "Gemini API request failed. Check your API key, model access and quota."
      });
    }

    const result = (resultData.candidates || [])
      .flatMap(item => item.content?.parts || [])
      .map(item => item.text || "")
      .join("\n")
      .trim();

    if (!result) {
      return res.status(502).json({
        success: false,
        error: "Gemini returned an empty response. Please try again."
      });
    }

    return res.status(200).json({
      success: true,
      result: result,
      sources: []
    });

  } catch (error) {
    console.error("STUDYGEN backend error:", error);

    if (error.name === "AbortError") {
      return res.status(504).json({
        success: false,
        error: "AI request timed out. Try a smaller PDF."
      });
    }

    return res.status(500).json({
      success: false,
      error: "Server error: " + (error.message || "Unknown error")
    });
  }
};
