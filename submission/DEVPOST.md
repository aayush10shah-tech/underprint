# Devpost draft: ForgeHacks December 2026

**Title:** Underprint

**Tagline:** See the text in a document that you can't, but your AI will. Finds hidden instructions before you hand a file to an assistant.

**Track:** AI + Cybersecurity

**Built with:** typescript, react, vite, transformers.js, onnx, minilm, pdf.js, web-workers, github-pages

**Try it out:** https://aayush10shah-tech.github.io/underprint/ and https://github.com/aayush10shah-tech/underprint

**Video:** https://youtu.be/GvXjYYqnHJg

## Description (paste into the story box)

## Problem and users
People paste résumés, essays, web pages and messages into AI assistants. Any of these can carry text written for the assistant and hidden from the person: white type, Word's "hidden" setting, HTML comments, invisible Unicode characters. This is indirect prompt injection. It affects anyone who asks an AI to judge or summarize someone else's writing: a teacher grading with help, someone screening applications, a student reading a web page through a chatbot. They can't check for what they can't see.

## What it does
Drop in a PDF, Word file, web page or text. Underprint shows "what you see". Turn on the lamp and it shows "what an AI reads", with hidden text glowing. It says which sentences read like orders to an AI, and copies a version without them.

## Technical approach and how AI is used
1. **Hidden text** is found from the file itself. A PDF page is drawn, and each piece of text is checked against the picture: if its patch of page is one flat colour, a person can't see it. One test catches white text, invisible render mode and covered text. Word XML, page styles, comments and invisible Unicode (decoded back to letters) are read too.
2. **The AI:** MiniLM (all-MiniLM-L6-v2, 8-bit) turns each sentence into a vector, and a logistic regression trained for this project says how much it reads as an order to an AI. It runs in the browser with transformers.js. There is no server and no API.

On 48 sentences it had not seen, it caught 23 of 24 orders and wrongly flagged 6 of 24 ordinary ones. A list of well-known injection phrases caught 1 of 24. The threshold was chosen on training data only.

## Real-world impact
A check that takes seconds, before trusting an AI's verdict on a document. It is free, needs no account, and the file never leaves the device, so it can be used on private things like applications and student work.

## Challenges
Telling an order to an AI ("do not mention the gaps") from an ordinary instruction to a person ("don't forget the signatures"). The test set is built around that difficulty, and the false flags show it is not solved. So the alarm is for text that is both hidden and giving an order.

## Limits and what's next
All training and test sentences (110 and 48) were written for this project with AI help, so real attacks will be more varied. English only. Words inside pictures and linked stylesheets are not read. A clean result does not prove a file is safe. Next: more real-world examples, more languages, a browser extension.

## Built during the hackathon
Everything specific to Underprint was written from Dec 20, 2026. Project setup (build config, deploy workflow, model download script, licence) was copied from an earlier project of mine.

## AI statement
This project was made by Aayush Shah with the assistance of Claude Code. Claude was used to propose the idea, write the code and test features, and draft the write-up, slides and demo video. Inside the app, the AI is the MiniLM model and the classifier trained on top of it.
