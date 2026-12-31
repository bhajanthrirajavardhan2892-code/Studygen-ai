
module.exports = async function handler(req, res) {

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");

    function send(status, data) {
        return res.status(status).json(data);
    }

    // Health check
    if (req.method === "GET") {
        return send(200, {
            success: true,
            message: "STUDYGEN AI backend is working.",
            endpoint: "/api/generate"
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

        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return send(500, {
                success: false,
                error: "GEMINI_API_KEY is missing in Vercel Environment Variables."
            });
        }

        const body = req.body || {};

        const settings = body.settings || {};
        const notesText = body.notesText;

        if (typeof notesText !== "string" || !notesText.trim()) {
            return send(400, {
                success: false,
                error: "No PDF notes received. Upload your PDF again."
            });
        }

        if (!settings.subject || !settings.chapter) {
            return send(400, {
                success: false,
                error: "Subject and chapter are required."
            });
        }

        if (notesText.length > 100000) {
            return send(413, {
                success: false,
                error: "The extracted notes are too large. Please use a smaller PDF."
            });
        }

        const allowedMarks = ["All Marks", "2", "5", "10", "15"];
        const allowedTypes = ["Both", "Theory", "MCQ"];
        const allowedLanguages = ["Simple English", "Telugu", "Hindi"];
        const allowedCounts = ["5", "10", "15", "20", "30"];

        const marks = allowedMarks.includes(String(settings.marks))
            ? String(settings.marks)
            : "All Marks";

        const questionType = allowedTypes.includes(settings.questionType)
            ? settings.questionType
            : "Both";

        const language = allowedLanguages.includes(settings.language)
            ? settings.language
            : "Simple English";

        const count = allowedCounts.includes(String(settings.questionCount))
            ? String(settings.questionCount)
            : "10";

        const subject = String(settings.subject).slice(0, 150);
        const chapter = String(settings.chapter).slice(0, 200);
        const exam = String(settings.exam || "Normal Exam").slice(0, 100);

        const prompt = `
You are STUDYGEN AI, an expert exam preparation tutor.

Generate exactly ${count} questions and complete answers.

EXAM: ${exam}
SUBJECT: ${subject}
CHAPTER: ${chapter}
MARKS: ${marks}
QUESTION TYPE: ${questionType}
LANGUAGE: ${language}

INSTRUCTIONS:

1. Use the supplied notes as the main source.
2. Do not invent syllabus topics.
3. Cover important topics.
4. Give complete and exam-ready answers.
5. For 2-mark questions, give short answers.
6. For 5-mark questions, give clear explanations.
7. For 10-mark and 15-mark questions, provide detailed answers.
8. Include definitions, headings, examples and formulas where relevant.
9. For MCQs, provide four options and the correct answer.
10. For numerical problems, show formula, substitution and calculation.
11. Use simple ${language}.
12. Avoid repeated questions.
13. Do not use Markdown asterisks or hashtags.
14. Use plain text with clear question and answer labels.

STUDY NOTES:

${notesText}
`;

        const model = "gemini-3.5-flash-lite";

        const apiURL =
            "https://generativelanguage.googleapis.com/v1beta/models/" +
            model +
            ":generateContent";

        const controller = new AbortController();

        const timeout = setTimeout(function () {
            controller.abort();
        }, 55000);

        let googleResponse;
        let rawResponse;

        try {

            googleResponse = await fetch(apiURL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-goog-api-key": apiKey
                },
                body: JSON.stringify({
                    contents: [{
                        role: "user",
                        parts: [{
                            text: prompt
                        }]
                    }],
                    generationConfig: {
                        temperature: 0.4,
                        topP: 0.9,
                        maxOutputTokens: 8192
                    }
                }),
                signal: controller.signal
            });

            rawResponse = await googleResponse.text();

        } finally {
            clearTimeout(timeout);
        }

        let googleData;

        try {
            googleData = JSON.parse(rawResponse);
        } catch (error) {
            console.error("Invalid Gemini response:", rawResponse);

            return send(502, {
                success: false,
                error: "Gemini returned an invalid response. Please check the API request."
            });
        }

        if (!googleResponse.ok) {

            console.error("Gemini API error:", googleData);

            return send(502, {
                success: false,
                error: googleData.error?.message ||
                    "Gemini API request failed. Check your API key and quota."
            });
        }

        const result = (googleData.candidates || [])
            .flatMap(function (candidate) {
                return candidate.content?.parts || [];
            })
            .map(function (part) {
                return part.text || "";
            })
            .join("\n")
            .trim();

        if (!result) {

            const finishReason =
                googleData.candidates?.[0]?.finishReason || "Unknown";

            return send(502, {
                success: false,
                error: "Gemini returned no text. Finish reason: " + finishReason
            });
        }

        return send(200, {
            success: true,
            result: result
        });

    } catch (error) {

        console.error("STUDYGEN backend error:", error);

        if (error.name === "AbortError") {
            return send(504, {
                success: false,
                error: "Gemini request timed out. Try a smaller PDF."
            });
        }

        return send(500, {
            success: false,
            error: error.message || "Unknown backend error."
        });
    }
};
