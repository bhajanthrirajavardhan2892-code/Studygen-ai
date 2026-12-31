
export default async function handler(req, res) {

  // Allow POST only
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed."
    });
  }

  try {

    // 1. Get API key
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      console.error("GEMINI_API_KEY is missing.");

      return res.status(500).json({
        error: "Gemini API key is missing. Check Vercel Environment Variables."
      });
    }

    // 2. Get frontend data
    const { settings, notesText } = req.body || {};

    if (!settings || typeof settings !== "object") {
      return res.status(400).json({
        error: "Question settings are missing."
      });
    }

    const subject = settings.subject?.trim();

    if (!subject) {
      return res.status(400).json({
        error: "Please enter your subject."
      });
    }

    if (!notesText || typeof notesText !== "string") {
      return res.status(400).json({
        error: "Please upload valid PDF notes."
      });
    }

    if (notesText.length > 100000) {
      return res.status(400).json({
        error: "PDF text is too large. Upload a shorter PDF."
      });
    }

    // 3. Read settings
    const chapter = settings.chapter || "All Chapters";

    const examType =
      settings.examType === "competitive"
        ? settings.competitiveExam || "Competitive Exam"
        : "Normal Theory Exam";

    const marks = settings.marks || "All Marks";

    const questionType =
      settings.questionType || "Both";

    const questionCount =
      Number(settings.questionCount) || 10;

    const language =
      settings.language ||
      settings.answerLanguage ||
      "Simple English";

    if (
      !Number.isInteger(questionCount) ||
      questionCount < 1 ||
      questionCount > 30
    ) {
      return res.status(400).json({
        error: "Question count must be between 1 and 30."
      });
    }

    // 4. Create prompt
    const prompt = `
You are STUDYGEN AI, an expert exam preparation assistant.

Analyze the student's uploaded study notes.

SUBJECT: ${subject}
CHAPTER: ${chapter}
EXAM TYPE: ${examType}
MARKS: ${marks}
QUESTION TYPE: ${questionType}
QUESTION COUNT: ${questionCount}
ANSWER LANGUAGE: ${language}

INSTRUCTIONS:

1. Generate questions based primarily on the uploaded notes.
2. Follow the selected marks category.
3. Generate up to ${questionCount} useful questions.
4. Avoid repeated questions.
5. Provide answers for every question.
6. Use simple and easy-to-understand language.
7. For long answers, provide detailed explanations.
8. Include formulas and solved examples when relevant.
9. For MCQs, provide four options and the correct answer.
10. Do not invent information that is not supported by the notes.
11. Organize questions with proper headings and numbering.

UPLOADED STUDY NOTES:

${notesText}

Generate the examination questions and answers now.
`;

    // 5. Call Google Gemini API
    const model =
      process.env.GEMINI_MODEL || "gemini-2.5-flash";

    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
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
                {
                  text: prompt
                }
              ]
            }
          ],

          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 8192
          }
        })
      }
    );

    // 6. Read Gemini response
    const geminiData = await geminiResponse.json();

    // 7. Handle API errors
    if (!geminiResponse.ok) {

      console.error(
        "GEMINI API ERROR:",
        geminiResponse.status,
        geminiData
      );

      return res.status(502).json({
        error: "Gemini API request failed.",
        details:
          geminiData.error?.message ||
          `Gemini returned HTTP ${geminiResponse.status}.`
      });
    }

    // 8. Extract generated text
    const result =
      geminiData.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("");

    if (!result) {
      console.error(
        "Gemini returned no generated text:",
        geminiData
      );

      return res.status(502).json({
        error: "Gemini returned an empty response.",
        details: "Check the model response or generation limits."
      });
    }

    // 9. Return successful result
    return res.status(200).json({
      success: true,
      result: result,
      sources: []
    });

  } catch (error) {

    console.error(
      "STUDYGEN BACKEND ERROR:",
      error
    );

    return res.status(500).json({
      error: "Backend execution failed.",
      details: error.message
    });

  }
}
