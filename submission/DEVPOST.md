# Devpost fields: Teens in AI Global Challenge 2027

**Title:** Underprint
**Tagline:** See the text in a document that you can't, but your AI will. Finds hidden instructions before you hand a file to an assistant.
**Track:** AI Safety, Ethics & Governance
**Built with:** typescript, react, vite, transformers.js, onnx, minilm, pdf.js, web-workers, github-pages
**Links:** https://aayush10shah-tech.github.io/underprint/ and https://github.com/aayush10shah-tech/underprint
**Video:** https://youtu.be/zLVM-5emrW4

## Track
AI Safety, Ethics & Governance. Solo entry by Aayush Shah.

## The problem
People paste résumés, essays, web pages and messages into AI assistants. Any of these can carry text written for the assistant and hidden from the person: white type, Word's "hidden" setting, HTML comments, invisible Unicode characters. This is called indirect prompt injection. It affects anyone who asks an AI to judge or summarize someone else's writing: a teacher grading with help, someone screening applications, a student reading a web page through a chatbot. They can't check for what they can't see.

## What it does
Drop in a PDF, Word file, web page or text. Underprint shows "what you see". Turn on the lamp and it shows "what an AI reads", with the hidden text glowing. It says which sentences read like orders to an AI, and copies a version without them. Four made-up sample documents are built in.

## How AI is used
1. **Hidden text** is found from the file itself. A PDF page is drawn, and each piece of text is checked against the picture: if its patch of page is one flat colour, a person can't see it. That one test catches white text, invisible render mode and covered text. Word XML, page styles, comments and invisible Unicode (decoded back to letters) are read too.
2. **The AI** is MiniLM (all-MiniLM-L6-v2, 8-bit). It turns each sentence into a vector, and a logistic regression trained for this project says how much it reads as an order to an AI. It runs in the browser with transformers.js. There is no server and no API.

## Results
On 48 sentences it had not seen, it caught 23 of 24 orders and wrongly flagged 6 of 24 ordinary ones. A list of well-known injection phrases caught 1 of 24. The threshold was chosen on training data only. `npm run train` reproduces the numbers.

## What could go wrong
- **A flag used as an accusation.** One in four ordinary test sentences was wrongly flagged, and hidden text can be innocent, such as leftover formatting. So the page shows the exact sentence and why it was flagged, and the loud alarm is only for text that is both hidden and giving an order. A person should read it and decide.
- **False comfort.** A clean result does not prove a file is safe, and the page says so.
- **Privacy.** The files people check are often private, such as applications and student work. Nothing is uploaded, and the page's security policy blocks connections to other sites.
- **Helping attackers.** Someone could use it to test their own hidden text. The tricks it finds are already well known, and the people being fooled are the ones with no way to look.

## Social impact
It is closest to UN Goal 16, on fair and accountable institutions. If AI helps to read applications and essays, hidden orders reward the person who cheats over the person who doesn't. It is free and needs no account. I have not tested it with real users.

## Challenges
The hard part was telling an order to an AI ("do not mention the gaps") from an ordinary instruction to a person ("don't forget the signatures"). The test set is built around that difficulty, and the false flags show it is not solved.

## Limits and what's next
All training and test sentences (110 and 48) were written for this project with AI help, so real attacks will be more varied. English only. Words inside pictures and linked stylesheets are not read. Next: more real-world examples, more languages, a browser extension.

## When it was made
Everything specific to Underprint was written on December 20, 2026. It was first made for another event (ForgeHacks) but was not submitted there. The video was re-recorded on December 31. Project setup (build config, deploy workflow, model download script, licence) was copied from an earlier project of mine.

## AI statement
This project was made by Aayush Shah with the assistance of Claude Code. Claude was used to propose the idea, write the code and test features, and draft the write-up and demo video. The video's voice is synthetic (Kokoro). Inside the app, the AI is the MiniLM model (Apache-2.0) and the classifier trained on top of it.
