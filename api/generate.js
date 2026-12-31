
"use strict";

module.exports = async function handler(req, res) {

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");

    function send(status, data) {
        return res.status(status).json(data);
    }

    // API HEALTH CHECK

    if (req.method === "GET") {
        return send(200, {
            success: true,
            message: "STUDYGEN AI backend is working.",
            model: "gemini-3.5-flash-lite"
        });
    }

    if (req.method !== "POST") {
        res.setHeader("Allow", "GET, POST");
        return send(405, {
            success: false,
            error: "Only POST requests are allowed."
        });
    }

    try {

        // API KEY

        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return send(500, {
                success: false,
                error: "GEMINI_API_KEY is missing from Vercel Environment Variables."
            });
        }

        // REQUEST BODY

        let body = req.body;

        if (typeof body === "string") {
            try {
                body = JSON.parse(body);
            } catch {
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

        if (typeof notesText !== "string" || !notesText.trim()) {
            return send(400, {
                success: false,
                error: "Please upload a readable PDF."
            });
        }

        if (notesText.length > 100000) {
            return send(413, {
                success: false,
                error: "Your PDF text is too large. Please upload a smaller PDF."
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
                error: "Invalid language."
            });
        }

        // AI PROMPT

        const prompt = `
You are STUDYGEN AI, an expert exam teacher and question paper setter.

Generate exam questions AND answers using the student's supplied notes.

EXAM DETAILS

Exam category: ${examCategory}
Exam: ${exam}
Subject: ${subject}
Chapter: ${chapter}
Marks: ${marks}
Question type: ${questionType}
Number of questions: ${questionCount}
Language: ${language}

INSTRUCTIONS

1. Generate exactly ${questionCount} questions.
2. Base the questions on the supplied study material.
3. Do not invent facts or unrelated topics.
4. Avoid duplicate questions.
5. Provide a correct answer for every question.
6. Use simple and clear language.
7. For 2-mark questions, give short answers.
8. For 5-mark questions, provide explained answers.
9. For 10-mark and 15-mark questions, provide detailed exam-ready answers.
10. For MCQs, provide four options, correct answer and explanation.
11. If question type is Both, include theory and MCQs.
12. For numerical problems, show formula, substitution and calculation.
13. Use the requested language.
14. Do not use asterisks, hashtag headings or decorative Markdown.
15. Use clean plain text.
16. Do not guarantee that questions will appear in the actual exam.

OUTPUT

STUDYGEN AI
EXAM QUESTIONS AND ANSWERS

Subject: ${subject}
Chapter: ${chapter}

PART A - SHORT ANSWER QUESTIONS

Question 1.
Answer:

PART B - LONG ANSWER QUESTIONS

Question 2.
Answer:

Continue until exactly ${questionCount} questions are completed.

STUDY MATERIAL:

${notesText}
`;

        // GEMINI REQUEST

        const model = "gemini-3.5-flash-lite";

        const apiURL =
            "https://generativelanguage.googleapis.com/v1beta/models/" +
            model +
            ":generateContent";

        const response = await fetch(apiURL, {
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
                    maxOutputTokens: 8192
                }
            })
        });

        const responseText = await response.text();

        let geminiData;

        try {
            geminiData = JSON.parse(responseText);
        } catch {
            console.error("Gemini invalid response:", responseText);

            return send(502, {
                success: false,
                error: "Gemini returned an invalid response."
            });
        }

        if (!response.ok) {

            console.error("Gemini API error:", geminiData);

            return send(502, {
                success: false,
                error: geminiData.error?.message ||
                    "Gemini API request failed."
            });
        }

        const parts =
            geminiData.candidates?.[0]?.content?.parts || [];

        const result = parts
            .map(part => part.text || "")
            .join("\n")
            .trim();

        if (!result) {
            return send(502, {
                success: false,
                error: "Gemini did not generate any questions."
            });
        }

        return send(200, {
            success: true,
            result: result,
            model: model
        });

    } catch (error) {

        console.error("STUDYGEN backend error:", error);

        return send(500, {
            success: false,
            error: error.message || "Internal server error."
        });

    }
};
