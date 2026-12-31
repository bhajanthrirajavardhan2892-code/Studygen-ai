
/* =========================================
   STUDYGEN AI - BACKEND
   Mistral AI Integration
   Vercel Node.js 26
========================================= */

export default async function handler(req, res) {
  // 1. Allow POST requests only
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed. Use POST."
    });
  }

  try {
    // 2. Read Mistral API key
    const apiKey = process.env.MISTRAL_API_KEY;

    if (!apiKey) {
      console.error("MISTRAL_API_KEY is missing.");

      return res.status(500).json({
        error: "Mistral API configuration is missing."
      });
    }

    // 3. Read frontend request data
    const {
      notesText,
      subject,
      chapter = "",
      examType = "Normal Theory Exam",
      competitiveExam = "",
      marks = "All Marks",
      questionType = "Both",
      questionCount = "10",
      answerLanguage = "Simple English"
    } = req.body || {};

    // 4. Validate input
    if (!notesText || typeof notesText !== "string") {
      return res.status(400).json({
        error: "Please provide valid study notes."
      });
    }

    if (!subject || typeof subject !== "string" ||
        !subject.trim()) {
      return res.status(400).json({
        error: "Please provide the subject."
      });
    }

    if (notesText.length > 100000) {
      return res.status(400).json({
        error: "Notes are too large. Maximum 100,000 characters."
      });
    }

    // 5. Prepare AI prompt
    const prompt = `
You are STUDYGEN AI, an expert university
exam preparation assistant.

Generate important examination questions and
answers using the uploaded study notes.

SUBJECT: ${subject}
CHAPTER: ${chapter}
EXAM TYPE: ${examType}
COMPETITIVE EXAM: ${competitiveExam}
MARKS: ${marks}
QUESTION TYPE: ${questionType}
NUMBER OF QUESTIONS: ${questionCount}
ANSWER LANGUAGE: ${answerLanguage}

IMPORTANT INSTRUCTIONS:

1. Use the supplied notes as the main source.
2. Generate relevant and important exam questions.
3. Provide accurate answers.
4. Use clear headings and numbering.
5. Use simple language when requested.
6. Include definitions, explanations and examples
   where appropriate.
7. For long answers, provide sufficient detail.
8. Avoid unnecessary repetition.
9. Do not invent syllabus topics that are not
   supported by the supplied notes.
10. Organize questions according to marks.

UPLOADED STUDY NOTES:

${notesText}

Generate the questions and answers now.
`;

    // 6. Send request to Mistral AI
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

    // 7. Handle Mistral API errors
    if (!mistralResponse.ok) {
      const errorText = await mistralResponse.text();

      console.error(
        "Mistral API Error:",
        mistralResponse.status,
        errorText
      );

      return res.status(502).json({
        error: "Mistral AI request failed.",
        details:
          `Mistral returned status ${mistralResponse.status}.`
      });
    }

    // 8. Read AI response
    const resultData = await mistralResponse.json();

    const result =
      resultData?.choices?.[0]?.message?.content;

    if (!result) {
      console.error(
        "Invalid Mistral response:",
        resultData
      );

      return res.status(502).json({
        error: "Mistral returned an empty response."
      });
    }

    // 9. Return generated questions to frontend
    return res.status(200).json({
      success: true,
      result: result
    });

  } catch (error) {

    // 10. Handle unexpected errors
    console.error(
      "STUDYGEN AI Backend Error:",
      error
    );

    return res.status(500).json({
      error: "Internal server error.",
      details: error.message
    });
  }
}
