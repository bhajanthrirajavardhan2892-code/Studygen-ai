
module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "Gemini API key is missing. Add GEMINI_API_KEY in Vercel."
      });
    }

    const {
      notesText,
      subject,
      chapter,
      examType,
      competitiveExam,
      marks,
      questionType,
      questionCount,
      answerLanguage
    } = req.body || {};

    if (!notesText || !subject) {
      return res.status(400).json({
        error: "Please provide study notes and subject."
      });
    }

    const model =
      process.env.GEMINI_MODEL || "gemini-2.5-flash";

    const prompt = `
You are STUDYGEN AI, an educational question-generation assistant.

Analyze the following student study notes carefully.

SUBJECT: ${subject}
CHAPTER: ${chapter || "All chapters"}
EXAM TYPE: ${examType || "Normal Theory Exam"}
COMPETITIVE EXAM: ${competitiveExam || "Not applicable"}
MARKS: ${marks || "All Marks"}
QUESTION TYPE: ${questionType || "Both"}
NUMBER OF QUESTIONS: ${questionCount || 10}
ANSWER LANGUAGE: ${answerLanguage || "Simple English"}

TASKS:
1. Identify important concepts from the uploaded notes.
2. Generate exactly the requested number of useful questions.
3. Include theory questions and MCQs according to the selected type.
4. Provide correct, clear answers.
5. Organize questions according to marks when All Marks is selected.
6. For MCQs, provide four options and identify the correct answer.
7. Use simple language appropriate for students.
8. Do not invent information that is not supported by the notes.
9. If information is insufficient, clearly mention it.

Use the selected answer language.

UPLOADED STUDY NOTES:
${notesText.slice(0, 100000)}
`;

    const response = await fetch(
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
              parts: [{ text: prompt }]
            }
          ],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 8192
          },
          tools: [
            {
              google_search: {}
            }
          ]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: "Gemini API request failed.",
        details: data.error?.message || "Unknown API error"
      });
    }

    const generatedText =
      data.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("\n");

    if (!generatedText) {
      return res.status(500).json({
        error: "No questions were generated. Please try again."
      });
    }

    const groundingChunks =
      data.candidates?.[0]?.groundingMetadata
        ?.groundingChunks || [];

    const sources = groundingChunks
      .map(chunk => chunk.web)
      .filter(source => source?.uri)
      .map(source => ({
        title: source.title || "Web source",
        url: source.uri
      }));

    return res.status(200).json({
      success: true,
      result: generatedText,
      sources
    });

  } catch (error) {
    console.error("STUDYGEN AI error:", error);

    return res.status(500).json({
      error: "Something went wrong while generating questions.",
      details: error.message
    });
  }
};
