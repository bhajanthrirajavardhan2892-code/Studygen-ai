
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
        error: "MISTRAL_API_KEY is missing in Vercel."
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
You are STUDYGEN AI, an educational question-generation assistant.

Analyse the uploaded study notes carefully.

Subject: ${subject}
Chapter: ${chapter || "All chapters"}
Exam Type: ${examType || "Normal Theory Exam"}
Competitive Exam: ${competitiveExam || "Not applicable"}
Marks: ${marks || "All Marks"}
Question Type: ${questionType || "Both"}
Question Count: ${questionCount || 10}
Answer Language: ${answerLanguage || "Simple English"}

TASKS:
1. Identify important concepts and topics.
2. Generate exactly the requested number of questions.
3. Generate theory questions and MCQs according to the selection.
4. Organise questions by marks.
5. Provide clear and correct answers.
6. MCQs must have four options and the correct answer.
7. Use the selected answer language.
8. Base answers on the uploaded notes.
9. Do not invent unsupported information.
10. Do not claim to analyse previous question papers.

NOTES:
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
              content: "You are STUDYGEN AI. Generate accurate educational questions and answers."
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
        details:
          data.message ||
          data.error?.message ||
          "Check your API key and account limits."
      });
    }

    const generatedText =
      data.choices?.[0]?.message?.content;

    if (!generatedText) {
      return res.status(500).json({
        error: "No questions generated."
      });
    }

    return res.status(200).json({
      success: true,
      result: generatedText,
      sources: []
    });

  } catch (error) {
    console.error("STUDYGEN AI Error:", error);

    return res.status(500).json({
      error: "Something went wrong.",
      details: error.message
    });
  }
};
