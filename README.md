STUDYGEN AI
A student-facing exam preparation web app. Students upload one PDF containing their study notes and generate theory questions, MCQs, and answers.
Files
index.html — app interface
style.css — responsive styling
script.js — PDF text extraction and browser interactions
api/generate.js — Vercel serverless API that calls Gemini
vercel.json — Vercel deployment configuration
Deploy to Vercel
Upload these files and the api folder to a GitHub repository.
Import the repository into Vercel.
In Vercel Project Settings → Environment Variables, add:
Name: GEMINI_API_KEY
Value: your private Google AI Studio API key
Optionally add GEMINI_MODEL with a model name enabled for your API project. The default in this project is gemini-2.5-flash.
Redeploy after adding or changing environment variables.
Never put the Gemini API key in HTML, CSS, JavaScript, GitHub, or a public screenshot.
Important limitations
The browser extracts selectable text from PDFs. Image-only/scanned PDFs need OCR and are not supported by this version.
Web search grounding can only use sources returned by the provider; it does not search every website or guarantee that all previous papers are found.
The app does not include accounts or persistent result storage. Download results if you want to keep them.
GEMINI_API_KEY must be configured in Vercel before AI generation can work.
