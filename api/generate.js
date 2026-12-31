
"use strict";

module.exports = async function handler(req, res) {

    // ==========================================
    // JSON RESPONSE SETTINGS
    // ==========================================

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");

    function send(statusCode, data) {
        return res.status(statusCode).json(data);
    }

    // ==========================================
    // HEALTH CHECK
    // ==========================================

    if (req.method === "GET") {

        return send(200, {
            success: true,
            message: "STUDYGEN AI backend is working.",
            endpoint: "/api/generate",
            model: "gemini-3.5-flash-lite"
        });

    }

    // ==========================================
    // ALLOW POST ONLY
    // ==========================================

    if (req.method !== "POST") {

        res.setHeader("Allow", "GET, POST");

        return send(405, {
            success: false,
            error: "Method not allowed. Use POST."
        });

    }

    try {

        // ==========================================
        // CHECK API KEY
        // ==========================================

        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {

            return send(500, {
                success: false,
                error: "GEMINI_API_KEY is missing. Add it in Vercel Environment Variables."
            });

        }

        // ==========================================
        // READ REQUEST BODY
        // ==========================================

        let body = req.body;

        if (typeof body === "string") {

            try {
                body = JSON.parse(body);
            } catch (error) {
                return send(400, {
                    success: false,
                    error: "Invalid JSON request."
                });
            }

        }

        if (!body || typeof body !== "object") {

            return send(400, {
                success: false,
                error: "Request body is missing."
            });

        }

        const settings = body.settings || {};
        const notesText = body.notesText;

        // ==========================================
        // VALIDATE INPUT
        // ==========================================

        if (typeof notesText !== "string" || !notesText.trim()) {

            return send(400, {
                success: false,
                error: "Please upload a PDF containing readable text."
            });

        }

        if (notesText.length > 100000) {

            return send(413, {
                success: false,
                error: "The extracted notes are too large. Please upload a smaller PDF."
            });

        }

        const subject = String(settings.subject || "").trim();
        const chapter = String(settings.chapter || "").trim();
        const exam = String(settings.exam || "College / University Exam");
        const examCategory = String(settings.examCategory || "Normal Exam");
        const marks = String(settings.marks || "All Marks");
        const questionType = String(settings.questionType || "Both");
        const questionCount = Number(settings.questionCount || 10);
        const language = String(settings.language || "Simple English");

        if (!subject || !chapter) {

            return send(400, {
                success: false,
                error: "Subject and chapter are required."
            });

        }

        if (![5, 10, 15, 20, 30].includes(questionCount)) {

            return send(400, {
                success: false,
                error: "Invalid question count."
            });

        }

        if (!["All Marks", "2", "5", "10", "15"].includes(marks)) {

            return send(400, {
                success: false,
                error: "Invalid marks selection."
            });

        }

        if (!["Both", "Theory", "MCQ"].includes(questionType)) {

            return send(400, {
                success: false,
                error: "Invalid question type."
            });

        }

        if (!["Simple English", "Telugu", "Hindi"].includes(language)) {

            return send(400, {
                success: false,
                error: "Invalid answer language."
            });

        }

        // ==========================================
        // CREATE AI PROMPT
        // ==========================================

        const prompt = `
You are STUDYGEN AI, an expert university examination question paper setter and teacher.

Your task is to prepare accurate, useful exam questions AND answers using the student's supplied study material.

EXAM DETAILS

Exam category: ${examCategory}
Exam: ${exam}
Subject: ${subject}
Chapter or unit: ${chapter}
Marks: ${marks}
Question type: ${questionType}
Number of questions: ${questionCount}
Answer language: ${language}

IMPORTANT INSTRUCTIONS

1. Use the supplied notes as the main source.
2. Do not invent facts, formulas, definitions or topics that are not supported by the notes.
3. Cover the important concepts from the supplied chapter.
4. Generate exactly ${questionCount} questions.
5. Include a clear and correct answer for every question.
6. Use simple, understandable language.
7. For 2-mark questions, give short and direct answers.
8. For 5-mark questions, give a properly explained answer.
9. For 10-mark and 15-mark questions, give detailed exam-ready answers with headings, explanations and examples where appropriate.
10. If All Marks is selected, include a suitable mixture of short and long questions.
11. If Theory Only is selected, generate only theory questions.
12. If MCQ Only is selected, provide four options (A, B, C, D), the correct answer and a short explanation.
13. If Both is selected, include both theory and MCQ questions.
14. Avoid duplicate questions.
15. Do not add an introduction about yourself.
16. Do not use Markdown asterisks, hashtag headings, decorative symbols or unnecessary formatting.
17. Use clean plain text with numbered questions and clearly labelled answers.
18. Follow the requested language: ${language}.
19. For numerical problems, show the formula, substitution, calculation and final answer.
20. Do not claim a question is guaranteed to appear in an examination.

OUTPUT FORMAT

STUDYGEN AI
QUESTION AND ANSWER MATERIAL

Subject: ${subject}
Chapter: ${chapter}

PART A - SHORT ANSWER QUESTIONS

Question 1. [Question]
Answer: [Answer]

PART B - LONG ANSWER QUESTIONS

Question 2. [Question]
Answer:
[Detailed answer]

For MCQs, use:

Question:
A.
B.
C.
D.
Correct Answer:
Explanation:

Continue until exactly ${questionCount} questions have been completed.

STUDENT STUDY MATERIAL

${notesText}
`;

        // ==========================================
        // CALL GEMINI API
        // ==========================================

        const model = "gemini-3.5-flash-lite";

        const apiURL =
            "https://generativelanguage.googleapis.com/v1beta/models/" +
            model +
            ":generateContent?key=" +
            encodeURIComponent(apiKey);

        const geminiResponse = await fetch(apiURL, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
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
                    maxOutputTokens: 8192
                }

            })

        });

        // ==========================================
        // READ GEMINI RESPONSE
        // ==========================================

        const responseText = await geminiResponse.text();

        let geminiData;

        try {
            geminiData = JSON.parse(responseText);
        } catch (error) {

            console.error("Gemini returned invalid JSON:", responseText);

            return send(502, {
                success: false,
                error: "Gemini returned an invalid response."
            });

        }

        if (!geminiResponse.ok) {

            console.error(
                "Gemini API error:",
                geminiResponse.status,
                geminiData
            );

            const googleMessage =
                geminiData.error &&
                geminiData.error.message
                    ? geminiData.error.message
                    : "Unknown Gemini API error.";

            return send(502, {
                success: false,
                error: "Gemini API error (" +
                    geminiResponse.status +
                    "): " +
                    googleMessage
            });

        }

        // ==========================================
        // EXTRACT GENERATED TEXT
        // ==========================================

        const candidates = geminiData.candidates || [];

        if (!candidates.length) {

            return send(502, {
                success: false,
                error: "Gemini did not return a generated answer. Please try again."
            });

        }

        const parts =
            candidates[0].content &&
            candidates[0].content.parts
                ? candidates[0].content.parts
                : [];

        const result = parts
            .map(function (part) {
                return part.text || "";
            })
            .join("\n")
            .trim();

        if (!result) {

            return send(502, {
                success: false,
                error: "Gemini returned an empty answer. Please try again."
            });

        }

        // ==========================================
        // SUCCESS
        // ==========================================

        return send(200, {
            success: true,
            result: result,
            model: model
        });

    } catch (error) {

        console.error("STUDYGEN backend error:", error);

        return send(500, {
            success: false,
            error: error.name === "AbortError"
                ? "The AI request timed out. Please try again."
                : error.message || "Internal server error."
        });

    }

};
