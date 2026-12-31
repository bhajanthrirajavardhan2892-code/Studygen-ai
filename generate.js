
module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    const apiKey = process.env.MISTRAL_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "Mistral API key is missing. Add MISTRAL_API_KEY in Vercel."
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
        error: "Please upload notes and enter the subject."
      });
    }

    const prompt = `
You are STUDYGEN AI, an educational assistant.

Carefully analyse the student's uploaded study notes.

SUBJECT: ${subject}
CHAPTER: ${chapter || "All chapters"}
EXAM TYPE: ${examType || "Normal Theory Exam"}
COMPETITIVE EXAM: ${competitiveExam || "Not applicable"}
MARKS: ${marks || "All Marks"}
QUESTION TYPE: ${questionType || "Both"}
QUESTION COUNT: ${questionCount || 10}
ANSWER LANGUAGE: ${answerLanguage || "Simple English"}

YOUR TASK:

1. Analyse all the provided study notes.
2. Identify important topics, definitions and concepts.
3. Generate exactly the requested number of questions.
4. Include theory questions and MCQs according to the selection.
5. Organise questions by marks if All Marks is selected.
6. For MCQs, provide four options and the correct answer.
7. Give clear and understandable answers.
8. Use the requested answer language.
9. Do not invent facts that are not supported by the notes.
10. If the notes do not contain enough information, mention it.

IMPORTANT:
Do not claim that you analysed previous examination papers.
Analyse only the uploaded study notes.
Do not guarantee that generated questions will appear in an exam.

UPLOADED NOTES:

${notesText.slice(0, 100000)}
`;

    const response = await fetch(
      "https://api.mistral.ai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: "mistral-small-latest",
          messages: [
            {
              role: "system",
              content: "You are STUDYGEN AI, an accurate educational question-generation assistant."
            },
            {
              role: "user",
              content: prompt
            }
          ],
          temperature: 0.3,
          max_tokens: 8000
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: "Mistral API request failed.",
        details: data.message ||
          data.error?.message ||
          "Please check your API key and account limits."
      });
    }

    const generatedText =
      data.choices?.[0]?.message?.content;

    if (!generatedText) {
      return res.status(500).json({
        error: "The AI did not generate questions. Please try again."
      });
    }

    return res.status(200).json({
      success: true,
      result: generatedText,
      sources: []
    });

  } catch (error) {
    console.error("STUDYGEN AI error:", error);

    return res.status(500).json({
      error: "Something went wrong.",
      details: error.message
    });
  }
};
