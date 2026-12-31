
export default async function handler(req, res) {

    // Allow only POST requests
    if (req.method !== "POST") {
        return res.status(405).json({
            success: false,
            error: "Method not allowed. Use POST."
        });
    }

    try {

        // Get Gemini API key from Vercel
        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return res.status(500).json({
                success: false,
                error: "GEMINI_API_KEY is missing in Vercel environment variables."
            });
        }

        // Get frontend data
        const { settings, notesText } = req.body || {};

        if (!settings || !notesText) {
            return res.status(400).json({
                success: false,
                error: "Settings or PDF notes are missing."
            });
        }

        // Validate subject
        if (!settings.subject || !settings.subject.trim()) {
            return res.status(400).json({
                success: false,
                error: "Please enter a subject name."
            });
        }

        // Validate notes
        if (typeof notesText !== "string" || notesText.length > 100000) {
            return res.status(400).json({
                success: false,
                error: "PDF text is invalid or exceeds the 100000 character limit."
            });
        }

        // Read settings
        const subject = settings.subject;
        const chapter = settings.chapter || "All Chapters";
        const examType = settings.examType || "normal";
        const competitiveExam = settings.competitiveExam || "";
        const marks = settings.marks || "All Marks";
        const questionType = settings.questionType || "Both";
        const questionCount = Math.min(
            30,
            Math.max(1, Number(settings.questionCount) || 10)
        );
        const language = settings.language || "Simple English";

        // Create AI prompt
        const prompt = `
You are STUDYGEN AI, an expert university exam preparation assistant.

Your task is to generate accurate exam questions and detailed answers
using ONLY the uploaded study notes provided below.

EXAM DETAILS:

Subject: ${subject}
Chapter / Unit: ${chapter}
Exam Type: ${examType}
Competitive Exam: ${competitiveExam}
Marks: ${marks}
Question Type: ${questionType}
Number of Questions: ${questionCount}
Answer Language: ${language}

IMPORTANT INSTRUCTIONS:

1. Read the uploaded notes carefully.
2. Generate questions only from the provided notes.
3. Do not invent topics or facts outside the notes.
4. Cover the important concepts.
5. Avoid repeating questions.
6. Give clear and correct answers.
7. Use simple language.
8. For long-answer questions, provide sufficient explanation.
9. Include definitions, examples, formulas and steps wherever needed.
10. For numerical problems, show step-by-step solutions.
11. For MCQs, provide four options and clearly identify the correct answer.
12. Organize questions according to marks.
13. If the requested information is not present in the notes, do not invent it.

OUTPUT FORMAT:

STUDYGEN AI - GENERATED QUESTIONS AND ANSWERS

Subject: ${subject}
Chapter: ${chapter}

SECTION A - SHORT ANSWER QUESTIONS

Generate suitable short questions if the selected marks require them.
Give each question followed by its answer.

SECTION B - LONG ANSWER QUESTIONS

Generate suitable long questions if the selected marks require them.
Provide detailed, exam-ready answers with headings and examples.

SECTION C - MULTIPLE CHOICE QUESTIONS

If MCQs are selected, provide four options and the correct answer.

FINAL INSTRUCTION:

Generate ${questionCount} questions in total.
Follow the selected marks and question type.
Write all answers in ${language}.

UPLOADED STUDY NOTES:

${notesText}
`;

        // Use Gemini Interactions API
        const model = "gemini-3.5-flash-lite";

        const response = await fetch(
            "https://generativelanguage.googleapis.com/v1beta/interactions",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json",
                    "x-goog-api-key": apiKey
                },

                body: JSON.stringify({
                    model: model,
                    input: prompt,
                    generation_config: {
                        max_output_tokens: 12000,
                        thinking_level: "medium"
                    },
                    store: false
                })
            }
        );

        // Read Gemini response
        const data = await response.json();

        // Handle Gemini API errors
        if (!response.ok) {

            console.error("Gemini API Error:", data);

            return res.status(502).json({
                success: false,
                error: "Gemini API request failed.",
                details: data.error?.message ||
                    `Gemini returned HTTP ${response.status}.`
            });

        }

        // Extract generated text from interaction steps
        const result = (data.steps || [])
            .filter(step => step.type === "model_output")
            .flatMap(step => step.content || [])
            .filter(item => item.type === "text")
            .map(item => item.text || "")
            .join("\n");

        // Check generated result
        if (!result.trim()) {

            console.error("Empty Gemini response:", data);

            return res.status(502).json({
                success: false,
                error: "Gemini returned an empty response.",
                details: `Interaction status: ${data.status || "unknown"}`
            });

        }

        // Send result to frontend
        return res.status(200).json({

            success: true,

            result: result,

            sources: [
                "Uploaded PDF Notes"
            ]

        });

    } catch (error) {

        console.error("Backend Error:", error);

        return res.status(500).json({

            success: false,

            error: "Backend execution failed.",

            details: error.message

        });

    }

}
