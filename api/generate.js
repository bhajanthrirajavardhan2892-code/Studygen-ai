
 // =============================================
 // STUDYGEN AI - BACKEND
 // MISTRAL AI INTEGRATION
 // VERCEL NODE.JS
 // =============================================

export default async function handler(req, res) {
  // 1. Check request method
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      error: "Method not allowed."
    });
  }

  try {
    // 2. Check API key
    const apiKey = process.env.MISTRAL_API_KEY;

    if (!apiKey) {
      console.error("MISTRAL_API_KEY is missing.");

      return res.status(500).json({
        success: false,
        error: "Mistral API key is not configured."
      });
    }

    // 3. Read frontend data
    const body = req.body || {};
    const settings = body.settings;
    const notesText = body.notesText;

    if (!settings || typeof settings !== "object") {
      return res.status(400).json({
        success: false,
        error: "Question settings are missing."
      });
    }

    // 4. Read settings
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
        error: "Please upload valid study notes."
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

    // 8. Prepare exam details
    const examName =
      examType === "competitive"
        ? competitiveExam || "Competitive Exam"
        : "Normal Theory Exam";

    // 9. Prepare AI prompt
    const prompt = `
You are STUDYGEN AI, an expert university
exam preparation assistant.

Analyze the uploaded study notes and generate
important examination questions with answers.

STUDENT DETAILS:

Subject: ${subject.trim()}
Chapter: ${chapter || "All chapters"}
Exam: ${examName}
Marks: ${marks}
Question Type: ${questionType}
Number of Questions: ${count}
Answer Language: ${answerLanguage}

IMPORTANT INSTRUCTIONS:

1. Analyze the uploaded notes carefully.
2. Generate questions based mainly on the notes.
3. Generate ${count} questions.
4. Follow the selected marks category.
5. Follow the selected question type.
6. Give correct and clear answers.
7. Use simple language when Simple English is selected.
8. Give detailed answers for long questions.
9. Include formulas and examples when necessary.
10. Avoid duplicate questions.
11. Do not invent syllabus topics.
12. Organize answers using headings and numbering.

QUESTION FORMAT:

For Theory:
Give the question followed by its answer.

For MCQ:
Give four options and clearly identify the
correct answer with an explanation.

For Both:
Include theory questions and MCQs.

For 2-mark questions:
Give short, accurate answers.

For 5-mark questions:
Give definitions, explanations and examples.

For 10-mark and 15-mark questions:
Give detailed, well-organized answers with
sufficient explanation.

UPLOADED STUDY NOTES:

${notesText}

Generate the questions and answers now.
`;

    // 10. Send request to Mistral
    const mistralResponse = await fetch(
      "https://api.mistral.ai/v1/chat/completions",
      {
        method: "POST",

        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },

        body: JSON.stringify({
          model:
            process.env.MISTRAL_MODEL ||
            "mistral-small-latest",

          messages: [
            {
              role: "system",
              content:
                "You are STUDYGEN AI. Generate accurate exam preparation material."
            },
            {
              role: "user",
              content: prompt
            }
          ],

          temperature: 0.3,
          max_tokens: 6000
        }),

        signal: AbortSignal.timeout(55000)
      }
    );

    // 11. Check Mistral API response
    
if (!mistralResponse.ok) {
  const errorText = await mistralResponse.text();

  console.error(
    "MISTRAL API ERROR:",
    mistralResponse.status,
    errorText
  );

  let errorData = {};

  try {
    errorData = JSON.parse(errorText);
  } catch {
    errorData = { message: errorText };
  }

  const exactMessage =
    errorData?.message ||
    errorData?.detail?.message ||
    errorData?.detail ||
    errorData?.error?.message ||
    "Unknown Mistral API error";

  const errorCode =
    errorData?.code ||
    errorData?.detail?.code ||
    errorData?.error?.code ||
    null;

  return res.status(502).json({
    success: false,
    error: "Mistral API request failed.",
    status: mistralResponse.status,
    code: errorCode,
    details: String(exactMessage)
  });
}


    // 12. Read AI response
    const mistralData = await mistralResponse.json();

    const result =
      mistralData?.choices?.[0]?.message?.content;

    if (!result || typeof result !== "string") {
      console.error("Invalid Mistral response:", mistralData);

      return res.status(502).json({
        success: false,
        error: "Mistral AI returned an empty response."
      });
    }

    // 13. Return generated questions
    return res.status(200).json({
      success: true,
      result: result,
      sources: []
    });

  } catch (error) {
    // 14. Handle unexpected errors
    console.error(
      "STUDYGEN AI BACKEND ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      error: "Internal server error.",
      details: error.message || "Unknown server error."
    });
  }
}
