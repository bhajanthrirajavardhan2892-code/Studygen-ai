
module.exports = async function handler(req, res) {

    // Only allow POST requests
    if (req.method !== "POST") {

        res.setHeader("Allow", "POST");

        return res.status(405).json({
            success: false,
            error: "Only POST requests are allowed."
        });

    }

    try {

        // Get Gemini API key from Vercel
        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {

            return res.status(500).json({
                success: false,
                error: "Gemini API key is missing. Add GEMINI_API_KEY in Vercel Environment Variables."
            });

        }

        // Get frontend data
        const body = req.body || {};

        const settings = body.settings || {};

        const notesText = body.notesText;

        // Validate PDF text
        if (
            typeof notesText !== "string" ||
            notesText.trim().length === 0
        ) {

            return res.status(400).json({
                success: false,
                error: "No PDF notes received. Upload your study PDF again."
            });

        }

        // Validate subject and chapter
        if (
            !settings.subject ||
            !settings.chapter
        ) {

            return res.status(400).json({
                success: false,
                error: "Subject and chapter are required."
            });

        }

        // Validate settings
        const allowedMarks = [
            "All Marks",
            "2",
            "5",
            "10",
            "15"
        ];

        const allowedTypes = [
            "Both",
            "Theory",
            "MCQ"
        ];

        const allowedLanguages = [
            "Simple English",
            "Telugu",
            "Hindi"
        ];

        const allowedCounts = [
            "5",
            "10",
            "15",
            "20",
            "30"
        ];

        const marks = allowedMarks.includes(
            String(settings.marks)
        )
            ? String(settings.marks)
            : "All Marks";

        const questionType = allowedTypes.includes(
            settings.questionType
        )
            ? settings.questionType
            : "Both";

        const language = allowedLanguages.includes(
            settings.language
        )
            ? settings.language
            : "Simple English";

        const count = allowedCounts.includes(
            String(settings.questionCount)
        )
            ? String(settings.questionCount)
            : "10";

        const subject = String(settings.subject).slice(0, 150);

        const chapter = String(settings.chapter).slice(0, 200);

        const exam = String(
            settings.exam || "Normal Exam"
        ).slice(0, 100);

        // Build AI prompt
        const prompt = `
You are STUDYGEN AI, an expert exam preparation tutor.

Your task is to prepare exam questions and complete answers
using only the study notes supplied below.

EXAM: ${exam}

SUBJECT: ${subject}

CHAPTER: ${chapter}

MARKS: ${marks}

QUESTION TYPE: ${questionType}

NUMBER OF QUESTIONS: ${count}

ANSWER LANGUAGE: ${language}

IMPORTANT INSTRUCTIONS:

1. Generate exactly ${count} questions.

2. Use the supplied study notes as the main source.

3. Do not invent syllabus topics or unsupported facts.

4. Cover the important topics in the selected chapter.

5. Follow the selected marks and question type.

6. For theory questions, provide clear and complete answers.

7. For 2-mark questions, provide short and accurate answers.

8. For 5-mark questions, provide explanations with important points.

9. For 10-mark and 15-mark questions, provide detailed,
   exam-ready answers with definitions, headings, explanations,
   examples, formulas and conclusions where relevant.

10. For MCQs, provide four options, the correct answer
    and a short explanation.

11. For numerical problems, show the formula, substitution,
    calculation and final answer.

12. Use simple and understandable ${language}.

13. Do not repeat questions.

14. If the supplied notes do not contain enough information
    to answer a question, do not invent an answer.

15. Use clean plain text.

16. Do not use Markdown asterisks, hashtags or decorative symbols.

17. Use clear labels such as:

QUESTION 1:
ANSWER:

QUESTION 2:
ANSWER:

For MCQs use:

OPTIONS:
A.
B.
C.
D.

CORRECT ANSWER:
EXPLANATION:

STUDY NOTES:

${notesText.slice(0, 100000)}
`;

        // Gemini model
        const model = "gemini-3.5-flash-lite";

        const apiURL =
            "https://generativelanguage.googleapis.com/v1beta/models/" +
            model +
            ":generateContent";

        // Create timeout controller
        const controller = new AbortController();

        const timeout = setTimeout(function () {
            controller.abort();
        }, 55000);

        let googleResponse;

        try {

            googleResponse = await fetch(apiURL, {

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
                        temperature: 0.4,
                        topP: 0.9,
                        maxOutputTokens: 8192
                    }

                }),

                signal: controller.signal

            });

        } finally {

            clearTimeout(timeout);

        }

        // Read Gemini response
        const responseData = await googleResponse.json().catch(function () {
            return {};
        });

        // Handle Gemini API errors
        if (!googleResponse.ok) {

            console.error(
                "Gemini API error:",
                responseData
            );

            return res.status(502).json({

                success: false,

                error:
                    responseData.error &&
                    responseData.error.message
                        ? responseData.error.message
                        : "Gemini API request failed. Check your model access, API key and quota."

            });

        }

        // Extract generated text
        const result = (responseData.candidates || [])

            .flatMap(function (candidate) {

                return candidate.content &&
                    candidate.content.parts
                    ? candidate.content.parts
                    : [];

            })

            .map(function (part) {
                return part.text || "";
            })

            .join("\n")

            .trim();

        // Check generated result
        if (!result) {

            console.error(
                "Gemini returned no text:",
                responseData
            );

            return res.status(502).json({

                success: false,

                error: "Gemini returned an empty response. Try reducing the number of questions or uploading a smaller PDF."

            });

        }

        // Send result to frontend
        return res.status(200).json({

            success: true,

            result: result

        });

    } catch (error) {

        console.error(
            "STUDYGEN AI backend error:",
            error
        );

        if (error.name === "AbortError") {

            return res.status(504).json({

                success: false,

                error: "AI request timed out. Please try a smaller PDF or fewer questions."

            });

        }

        return res.status(500).json({

            success: false,

            error: error.message ||
                "Internal server error. Please try again."

        });

    }

};
