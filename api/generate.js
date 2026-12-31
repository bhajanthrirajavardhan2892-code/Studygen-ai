
// =============================================
// STUDYGEN AI - BACKEND
// MISTRAL AI INTEGRATION
// VERCEL NODE.JS 26
// =============================================

export default async function handler(req, res) {
  // Only POST requests are allowed
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed."
    });
  }

  try {
    // 1. Get Mistral API key
    const apiKey = process.env.MISTRAL_API_KEY;

    if (!apiKey) {
      console.error("MISTRAL_API_KEY is missing.");

      return res.status(500).json({
        error: "Mistral API key is not configured."
      });
    }

    // 2. Read frontend request
    const { settings, notesText } = req.body || {};

    // 3. Validate request
    if (!settings || typeof settings !== "object") {
      return res.status(400).json({
        error: "Question settings are missing."
      });
    }

    const {
      subject,
      chapter = "",
      examType = "normal",
      competitiveExam = "",
      marks = "All Marks",
      questionType = "Both",
      questionCount = 10,
      answerLanguage = "Simple English"
    } = settings;

    // 4. Validate subject
    if (!subject || typeof subject !== "string" ||
        !subject.trim()) {
      return res.status(400).json({
        error: "Please provide the subject."
      });
    }

    // 5. Validate PDF text
    if (!notesText || typeof notesText !== "string") {
      return res.status(400).json({
        error: "Please upload valid study notes."
      });
    }

    if (notesText.length > 100000) {
      return res.status(400).json({
        error: "Study notes exceed the allowed text limit."
      });
    }

    // 6. Validate question count
    const count = Number(questionCount);

    if (!Number.isInteger(count) || count < 1 || count > 30) {
      return res.status(400).json({
        error: "Question count must be between 1 and 30."
      });
    }

    // 7. Prepare exam information
    const examName =
      examType === "competitive"
        ? competitiveExam || "Competitive Exam"
        : "Normal Theory Exam";

    // 8. Prepare Mistral prompt
    const prompt = `
You are STUDYGEN AI, an expert university
exam preparation assistant.

Your task is to analyze the student's uploaded
study notes and generate useful examination
questions with answers.

STUDENT SETTINGS:

Subject: ${subject}
Chapter / Topic: ${chapter || "All chapters"}
Exam Type: ${examName}
Marks: ${marks}
Question Type: ${questionType}
Number of Questions: ${count}
Answer Language: ${answerLanguage}

INSTRUCTIONS:

1. Carefully analyze the uploaded study notes.
2. Generate questions based primarily on the
   information in the supplied notes.
3. Generate exactly ${count} questions where
   the available material supports them.
4. Follow the selected question type.
5. Follow the selected marks category.
6. Provide accurate and understandable answers.
7. Use simple language when Simple English is
   selected.
8. For long-answer questions, provide enough
   explanation, important points and examples.
9. Include formulas and step-by-step solutions
   when relevant to the subject.
10. Avoid repeating the same question.
11. Do not invent topics or claim unsupported
    information comes from the uploaded notes.
12. Organize the output using clear headings
    and question numbering.

QUESTION TYPE:

If Theory is selected, generate theory questions.

If MCQ is selected, generate multiple-choice
questions with four options and the correct answer.

If Both is selected, include both theory
questions and MCQs.

UPLOADED STUDY NOTES:

${notesText}

Now generate the examination questions
and detailed answers.
`;

    // 9. Call Mistral AI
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
                "You are STUDYGEN AI, an expert exam preparation assistant."
            },
            {
              role: "user",
              content: prompt
            }
          ],

          temperature: 0.3,
          max_tokens: 6000
        })
      }
    );

    // 10. Check Mistral response
    if (!mistralResponse.ok) {
      const errorText = await mistralResponse.text();

      console.error(
        "MISTRAL API ERROR:",
        mistralResponse.status,
        errorText
      );

      return res.status(502).json({
        error: "Mistral AI request failed.",
        details:
          `Mistral API returned HTTP ${mistralResponse.status}.`
      });
    }

    // 11. Read generated content
    const mistralData = await mistralResponse.json();

    const result =
      mistralData?.choices?.[0]?.message?.content;

    if (!result || typeof result !== "string") {
      console.error(
        "Empty or invalid Mistral response."
      );

      return res.status(502).json({
        error: "Mistral AI returned an empty response."
      });
    }

    // 12. Send result to frontend
    return res.status(200).json({
      success: true,
      result: result,
      sources: []
    });

  } catch (error) {
    // 13. Handle unexpected errors
    console.error(
      "STUDYGEN AI BACKEND ERROR:",
      error
    );

    return res.status(500).json({
      error: "Internal server error.",
      details: error.message
    });
  }
}
