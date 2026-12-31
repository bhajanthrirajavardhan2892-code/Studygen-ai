
module.exports = async function handler(req, res) {
  // Allow only POST requests
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      success: false,
      error: "Method not allowed. Use POST."
    });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        success: false,
        error: "Gemini API key is missing. Add GEMINI_API_KEY in Vercel Environment Variables."
      });
    }

    const body = req.body || {};
    const settings = body.settings || {};
    const notesText = body.notesText;

    // Validate request
    if (typeof notesText !== "string" || !notesText.trim()) {
      return res.status(400).json({
        success: false,
        error: "PDF notes text is missing. Upload a readable PDF."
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
      ? String(settings.marks)
      : "All Marks";

    const questionType = allowedTypes.includes(settings.questionType)
      ? settings.questionType
      : "Both";

    const language = allowedLanguages.includes(settings.language)
      ? settings.language
      : "Simple English";

    const questionCount = allowedCounts.includes(String(settings.questionCount))
      ? String(settings.questionCount)
      : "10";

    const subject = String(settings.subject).slice(0, 150);
    const chapter = String(settings.chapter).slice(0, 200);
    const exam = String(settings.exam || "Normal Exam").slice(0, 100);

    // Build the prompt
    const prompt = `
You are STUDYGEN AI, an expert university exam question paper setter and tutor.

Your task is to create exam questions and accurate answers using ONLY the study notes provided below.

EXAM DETAILS

Exam: ${exam}
Subject: ${subject}
Chapter / Unit: ${chapter}
Marks: ${marks}
Question type: ${questionType}
Number of questions: ${questionCount}
Answer language: ${language}

IMPORTANT RULES

1. Use the supplied notes as the main and only source of subject content.
2. Do not invent topics, facts, formulas, definitions, or examples that are not supported by the notes.
3. Cover the important topics from the selected chapter or unit.
4. Follow the selected number of questions.
5. If the marks option is "All Marks", include a suitable mixture of short and long questions.
6. If the question type is "Theory", generate theory questions only.
7. If the question type is "MCQ", generate multiple-choice questions with four options and clearly identify the correct answer.
8. If the question type is "Both", include both theory questions and MCQs.
9. Write answers in ${language}.
10. Keep explanations clear, accurate, and easy to study.
11. For long-answer questions, provide enough explanation for the selected marks. Include definitions, headings, steps, formulas, examples, and conclusions wherever relevant.
12. For numerical problems, show the formula, substitution, calculation, and final answer.
13. Do not repeat the same question.
14. If a requested topic is not present in the notes, do not create a question about it.
15. Do not include an introduction about yourself or unnecessary closing messages.
16. Use plain text only. Do not use Markdown symbols, asterisks, hashtags, or decorative bullet symbols.
17. Use clear labels such as QUESTION 1, ANSWER, and OPTIONS.
18. Keep the output organized and readable.

REQUIRED OUTPUT FORMAT

STUDYGEN AI
Subject: ${subject}
Chapter: ${chapter}

SECTION A - QUESTIONS AND ANSWERS

QUESTION 1: [Write the question]
ANSWER:
[Write the complete answer]

QUESTION 2: [Write the question]
ANSWER:
[Write the complete answer]

For MCQs, use this format:

QUESTION:
[Question]

A. [Option]
B. [Option]
C. [Option]
D. [Option]

CORRECT ANSWER: [Option and answer]
EXPLANATION:
[Explain briefly]

STUDY NOTES

${notesText.slice(0, 100000)}
`;

    const model = "gemini-3.5-flash-lite";

    const apiUrl =
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 55000);

    let geminiResponse;

    try {
      geminiResponse = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { text: prompt }
              ]
            }
          ]
        }),
        signal: controller.signal
      });
    } finally {
      clearTimeout(timeout);
    }

    const data = await geminiResponse.json().catch(() => ({}));

    if (!geminiResponse.ok) {
      console.error("Gemini API error:", data);

      const googleMessage =
        data?.error?.message ||
        "Gemini could not process the request.";

      return res.status(geminiResponse.status >= 500 ? 502 : 400).json({
        success: false,
        error: googleMessage
      });
    }

    const result = (data.candidates || [])
      .flatMap(candidate => candidate.content?.parts || [])
      .map(part => part.text || "")
      .join("\n")
      .trim();

    if (!result) {
      console.error("Empty Gemini response:", data);

      return res.status(502).json({
        success: false,
        error: "Gemini returned an empty answer. Please try again."
      });
    }

    return res.status(200).json({
      success: true,
      result: result,
      sources: [],
      model: model
    });

  } catch (error) {
    console.error("Backend error:", error);

    if (error.name === "AbortError") {
      return res.status(504).json({
        success: false,
        error: "The AI request took too long. Please try again with shorter PDF notes."
      });
    }

    return res.status(500).json({
      success: false,
      error: "Server error: " + (error.message || "Unknown error")
    });
  }
};
