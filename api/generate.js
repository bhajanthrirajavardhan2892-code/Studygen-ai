
"use strict";

const MODEL = "gemini-3.5-flash-lite";

module.exports = async function handler(req, res) {

    res.setHeader("Content-Type", "application/json");

    if (req.method === "GET") {
        return res.status(200).json({
            success: true,
            message: "STUDYGEN AI backend is working.",
            model: MODEL
        });
    }

    if (req.method !== "POST") {
        return res.status(405).json({
            success: false,
            error: "Only POST requests are allowed."
        });
    }

    try {

        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return res.status(500).json({
                success: false,
                error: "GEMINI_API_KEY is missing in Vercel Environment Variables."
            });
        }

        let body = req.body;

        if (typeof body === "string") {
            body = JSON.parse(body);
        }

        const settings = body?.settings || {};
        const notesText = body?.notesText;

        if (!settings.subject || !settings.chapter) {
            return res.status(400).json({
                success: false,
                error: "Subject and chapter are required."
            });
        }

        if (typeof notesText !== "string" || !notesText.trim()) {
            return res.status(400).json({
                success: false,
                error: "Study notes are missing."
            });
        }

        if (notesText.length > 100000) {
            return res.status(413).json({
                success: false,
                error: "PDF text is too large. Upload shorter notes."
            });
        }

        const prompt = `
You are STUDYGEN AI, an expert exam question paper generator.

Generate questions and answers based on the supplied study notes.

EXAM DETAILS

Exam: ${settings.examCategory || "College Examination"}
Exam Name: ${settings.competitiveExam || "Not specified"}
Subject: ${settings.subject}
Chapter: ${settings.chapter}
Marks: ${settings.marks || "All Marks"}
Question Type: ${settings.questionType || "Both"}
Number of Questions: ${settings.questionCount || "10"}
Language: ${settings.language || "Simple English"}

INSTRUCTIONS

1. Use the supplied notes as the source.
2. Do not invent unrelated topics.
3. Generate the requested number of questions.
4. Provide correct answers.
5. Use simple, clear language.
6. Organize the output with headings and numbering.
7. Make long answers sufficiently detailed.
8. For MCQs, give four options and identify the correct answer.
9. Do not use unnecessary hashtags or decorative asterisks.
10. Do not include explanations about how you generated the questions.

STUDY NOTES:

${notesText}

Generate the questions and answers now.
`;

        const apiResponse = await fetch(
            "https://generativelanguage.googleapis.com/v1beta/models/" +
            MODEL +
            ":generateContent",
            {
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
                                { text: prompt }
                            ]
                        }
                    ]
                })
            }
        );

        const raw = await apiResponse.text();

        let geminiData;

        try {
            geminiData = JSON.parse(raw);
        } catch {
            console.error("Invalid Gemini response:", raw);

            return res.status(502).json({
                success: false,
                error: "Gemini returned an invalid response."
            });
        }

        if (!apiResponse.ok) {

            const apiError =
                geminiData.error?.message ||
                "Gemini API request failed.";

            console.error("Gemini error:", apiError);

            return res.status(apiResponse.status).json({
                success: false,
                error: apiError
            });
        }

        const parts =
            geminiData.candidates?.[0]?.content?.parts || [];

        const result = parts
            .filter(part => typeof part.text === "string")
            .map(part => part.text)
            .join("\n")
            .trim();

        if (!result) {
            return res.status(502).json({
                success: false,
                error: "Gemini returned no generated questions."
            });
        }

        return res.status(200).json({
            success: true,
            result: result,
            model: MODEL
        });

    } catch (error) {

        console.error("Backend error:", error);

        return res.status(500).json({
            success: false,
            error: error.message || "Internal server error."
        });
    }
};
