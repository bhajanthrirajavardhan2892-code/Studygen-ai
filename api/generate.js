
// =============================================
// STUDYGEN AI - BACKEND
// GOOGLE GEMINI API INTEGRATION
// VERCEL NODE.JS
// =============================================

export default async function handler(req, res) {

  // 1. Allow POST requests only
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      error: "Method not allowed."
    });
  }

  try {

    // 2. Get Gemini API key
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      console.error("GEMINI_API_KEY is missing.");

      return res.status(500).json({
        success: false,
        error: "Gemini API key is not configured."
      });
    }

    // 3. Read frontend request
    const { settings, notesText } = req.body || {};

    if (!settings || typeof settings !== "object") {
      return res.status(400).json({
        success: false,
        error: "Question settings are missing."
      });
    }

    // 4. Read student settings
    const {
      subject,
      chapter = "",
      examType = "normal",
      competitiveExam = "",
      marks = "All Marks",
      questionType = "Both",
      questionCount = 10,
      language = "Simple English",
      answerLanguage = language
    } = settings;

    // 5. Validate subject
    if (
      typeof subject !== "string" ||
      !subject.trim()
    ) {
      return res.status(400).json({
        success: false,
        error: "Please provide the subject."
      });
    }

    // 6. Validate PDF text
    if (
      typeof notesText !== "string" ||
      !notesText.trim()
    ) {
      return res.status(400).json({
        success: false,
        error: "Please upload your study notes PDF."
      });
    }

    if (notesText.length > 100000) {
      return res.status(400).json({
        success: false,
        error: "PDF text exceeds the 100000 character limit."
      });
    }

    // 7. Validate question count
    const count = Number(questionCount);

    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count > 30
    ) {
      return res.status(400).json({
        success: false,
        error: "Question count must be between 1 and 30."
      });
    }

    // 8. Prepare exam information
    const examName =
      examType === "competitive"
        ? competitiveExam || "Competitive Exam"
        : "Normal Theory Exam";

    // 9. Create STUDYGEN AI prompt
    const prompt = `
You are STUDYGEN AI, an expert university
professor and examination question paper setter.

Analyze the student's uploaded study notes and
generate important examination questions with
accurate answers.

STUDENT DETAILS:

Subject: ${subject.trim()}
Chapter: ${chapter || "All chapters"}
Exam Type: ${examName}
Marks: ${marks}
Question Type: ${questionType}
Number of Questions: ${count}
Answer Language: ${answerLanguage}

IMPORTANT INSTRUCTIONS:

1. Read and analyze the complete study notes.
2. Give priority to topics in the uploaded notes.
3. Generate ${count} relevant questions.
4. Follow the selected marks category.
5. Follow the selected question type.
6. Provide accurate answers.
7. Use simple and understandable language.
8. Avoid unnecessary complicated explanations.
9. Do not repeat questions.
10. Do not invent syllabus topics.
11. Include definitions, examples and formulas
    wherever necessary.
12. Give step-by-step solutions for numerical
    problems.

ANSWER LENGTH:

2 MARKS:
Give short and precise answers.

5 MARKS:
Give definitions, explanations and examples.

10 MARKS:
Give detailed answers with headings,
important points and examples.

15 MARKS:
Give comprehensive exam-ready answers with
sufficient explanation.

QUESTION TYPES:

THEORY:
Generate theory questions with answers.

MCQ:
Generate four options and identify the
correct answer with an explanation.

BOTH:
Generate both theory questions and MCQs.

UPLOADED STUDY NOTES:

${notesText}

Generate the examination questions and answers
in a clean, well-organized format.
`;

    // 10. Select Gemini model
    const model =
      process.env.GEMINI_MODEL ||
      "gemini-3.5-flash";

    // 11. Call Google Gemini API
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

        }),

        signal: AbortSignal.timeout(55000)
      }
    );

    // 12. Handle Gemini API errors
    if (!geminiResponse.ok) {

      const errorText = await geminiResponse.text();

      console.error(
        "GEMINI API ERROR:",
        geminiResponse.status,
        errorText
      );

      let errorData = {};

      try {
        errorData = JSON.parse(errorText);
      } catch {
        errorData = {
          message: errorText
        };
      }

      const exactMessage =
        errorData?.error?.message ||
        "Unknown Gemini API error.";

      return res.status(502).json({
        success: false,
        error: "Gemini API request failed.",
        status: geminiResponse.status,
        details: exactMessage
      });
    }

    // 13. Read Gemini response
    const geminiData = await geminiResponse.json();

    const result =
      geminiData?.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("")
        .trim();

    // 14. Check generated result
    if (!result) {

      console.error(
        "Empty Gemini response:",
        JSON.stringify(geminiData)
      );

      return res.status(502).json({
        success: false,
        error: "Gemini returned an empty response.",
        details:
          geminiData?.promptFeedback?.blockReason ||
          geminiData?.candidates?.[0]?.finishReason ||
          "No generated text was returned."
      });
    }

    // 15. Return successful response
    return res.status(200).json({
      success: true,
      result: result,
      sources: [],
      model: model
    });

  } catch (error) {

    // 16. Handle server errors
    console.error(
      "STUDYGEN AI BACKEND ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      error: "Internal server error.",
      details:
        error.message || "Unknown server error."
    });

  }

}
