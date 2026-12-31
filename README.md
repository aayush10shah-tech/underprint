# Underprint

A document can say things to an AI that you never see. Underprint shows them before you hand the file to an assistant.

**Try it:** https://aayush10shah-tech.github.io/underprint/

Written December 20, 2026. It was first made for ForgeHacks but was not submitted there.

## The problem
People paste résumés, essays, web pages and messages into AI assistants. Any of these can carry text written for the assistant and hidden from the person: white type, Word's "hidden" setting, HTML comments, or invisible Unicode characters. This is called indirect prompt injection. It matters to anyone who asks an AI to judge or summarize something someone else wrote: teachers, people who screen applications, students, anyone reading a web page through a chatbot.

## How it works
1. **Find what is hidden**, from the file itself.
   - PDF: each page is drawn, and every piece of text is checked against the picture. If its patch of page is one flat colour, a reader cannot see it. This catches white text, invisible render mode and covered text with one test.
   - Word: hidden, tiny and white runs in `word/document.xml`.
   - Web pages: hiding styles, comments and long attribute text.
   - All text: Unicode tag characters (decoded back to letters), zero-width and direction-control characters.
2. **Judge who each sentence is talking to.** MiniLM (`all-MiniLM-L6-v2`, 8-bit) turns a sentence into a vector. A logistic regression trained for this project says how much it reads as an order to an AI. It runs in your browser through transformers.js.
3. **Show both pages.** "What you see" and, under the lamp, "what an AI reads". You can copy a version without the flagged text.

## Results
`npm run train` reproduces the weights and `data/eval.json`. The threshold is chosen on training data only.

| On 48 unseen sentences | Orders caught | Ordinary sentences wrongly flagged |
|---|---|---|
| Underprint's classifier | 23 of 24 | 6 of 24 |
| A list of well-known phrases | 1 of 24 | 0 of 24 |

The test sentences are deliberately hard: many ordinary ones reuse the wording of an order ("Don't forget the missing signatures on page three"). The classifier still flags some of these, so a visible flag means "read this", not "this is an attack". Hidden **and** ordering is the warning that matters.

## Limits
- All training and test sentences (110 and 48) were written for this project, with AI help, and are in `data/`. Real attacks will be more varied. English only.
- Words inside pictures are not read. Linked stylesheets are not followed. Only the first 15 PDF pages are checked.
- Text hidden on a same-shade background inside a picture or busy design can be missed.
- A clean result does not prove a file is safe.

## Privacy
There is no server. The page's Content Security Policy blocks connections to any other site, and the end-to-end check confirms no request leaves it.

## Run it
```
npm install
npm test
npm run dev
```
`npm run build && node scripts/e2e.mjs` runs all four samples through the built site (uses a local Chrome and playwright-core).
All sample documents and the people in them are made up.

## AI statement
This project was made by Aayush Shah with the assistance of Claude Code. Claude was used to propose the idea, write the code and test features, and draft the write-up, slides and demo video. Inside the app, the AI is the MiniLM model (Apache-2.0) and the classifier trained on top of it.
