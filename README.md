# GapFinder AI

A study workspace for a student who has reread a chapter but cannot tell which concepts they could explain in an exam. The student takes a short diagnostic, rates their confidence before seeing the answer, checks a supporting passage, and retries the concept. Each journal entry is tied to a material and a topic.

## Run in VS Code

1. Install Node.js 22.12 or newer with npm. Open the extracted folder containing `package.json` in VS Code.
2. Open **Terminal → New Terminal** and run the following commands.

```sh
npm ci
npm run dev
```

Open the local URL printed by Next.js, normally **http://localhost:3000**. Keep the terminal running. Use Ctrl+C to stop it. Fonts and the animated terrain ship with the app.

**First demo:** Choose **Language models → Smoothing → Begin diagnostic**. Select an incorrect answer and **Confident**. Check the answer and its source quote, finish the session, then open the gap journal. Select the topic and answer correctly with confidence on your retest. The gap clears and both attempts remain in recent diagnostics.

### Enable the live RAG pipeline

Copy `.env.example` to `.env.local` in the project root. You can do this in the VS Code Explorer on Windows or macOS. Add a Google AI Studio API key and restart the dev server.

```dotenv
GOOGLE_GENERATIVE_AI_API_KEY=your_google_ai_studio_key_here
GOOGLE_MODEL=gemini-3.5-flash-lite
GOOGLE_EMBEDDING_MODEL=gemini-embedding-001
```

Keep the real key in the environment file or Vercel settings. The browser receives only the mode flag. The API key is never included in the client bundle. AI mode sends the selected notes to Google for embeddings and retrieved passages for generation.

Without a key, three sample materials offer local question selection, lexical evidence retrieval, confidence tracking and retests. Their nine questions are authored. Custom notes can be imported and previewed, and custom question generation requires live mode. Use live mode for the assessment demonstration of embeddings and generation.

## RAG design

| Stage      | Implementation and rationale                                                                                                                                                                                                                                                                                                         |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ingestion  | The browser accepts pasted text, Markdown or a UTF-8 .txt/.md file. A diagnostic operates on one selected material. The server independently checks the 60–14,000 character range and the 64-passage limit to bound inference cost.                                                                                                  |
| Chunking   | Markdown headings define concepts. Without headings, blank-line-separated paragraphs define concepts. Each section is split into up to 120-word windows with 20 words of overlap. This preserves local context across a boundary. Chunks get document-local IDs such as S2.                                                          |
| Embeddings | Vercel AI SDK's `embedMany` sends headed chunks and the selected topic queries through `gemini-embedding-001`. Embedding queries and documents with the same model makes cosine similarity meaningful. Vectors live in memory for this request.                                                                                    |
| Retrieval  | BM25 rewards exact terminology such as TCP. Cosine similarity can find related phrasing. Reciprocal rank fusion combines the two rankings using 1/(60 + rank), with ranks starting at 1. It avoids comparing cosine scores and BM25 scores directly. Keep up to three passages, ensuring at least one belongs to the selected topic. |
| Generation | The server sends each topic and its retrieved passages to `generateText` with a Zod-constrained output. One request produces up to three application questions, their choices, explanations and exact source quotes. The model can omit a topic when evidence is insufficient.                                                       |
| Validation | The server accepts only requested topics, valid answer indices, distinct nonempty options and quotes traceable to the retrieved topic passage. It checks quote text after normalizing whitespace. It shuffles options and remaps the answer index. A fabricated source or quote triggers a retry message.                            |
| Diagnosis  | Grading is deterministic. A confident wrong answer suggests a misconception. An uncertain wrong answer marks a gap. An uncertain correct answer stays in the revision queue. Confident correct recall clears the topic on the latest attempt. The UI reveals the explanation and evidence after the student commits.                 |

For example, a student selecting **Smoothing** retrieves the passage explaining pseudo-counts. In live mode that passage supports an application question and supplies the quote shown after the answer. A confident mistake links the same material and heading into the revision queue, which becomes the retrieval target for a focused retest.

## Architecture and code map

| File                                              | Responsibility                                                                                                                                                      |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/page.js`, `app/layout.js`, `app/globals.css` | Next.js App Router entry, bundled fonts, responsive layouts and motion preferences.                                                                                 |
| `components/Workspace.jsx`                        | Materials, setup, diagnostic session, feedback, history, and revision queue. The browser stores notes and the most recent 40 completed diagnostics in localStorage. |
| `components/Terrain.jsx`                          | Canvas terrain with pulsing focus points. Respects reduced-motion settings and resizes to the viewport.                                                             |
| `app/api/check/route.js`                          | Validates HTTP input, calls the orchestrator and translates upstream errors into user-facing messages.                                                              |
| `lib/retrieval.mjs`                               | Chunking, BM25, rank fusion, topic selection and confidence classification.                                                                                         |
| `lib/diagnostic.mjs`                              | AI SDK embedding and generation calls, context selection, quote validation and sample-mode orchestration.                                                           |
| `lib/materials.mjs`                               | Three original sample decks on networks, databases and language models.                                                                                             |
| `tests/diagnostic.test.mjs`                       | Regression tests for retrieval, confidence, evidence validation, failure paths and the SDK pipeline against a local HTTP fixture.                                   |

No database account is required. For one chapter and up to 64 passages, exact vector search is small enough to run inside a stateless Next.js route. Recomputing embeddings makes the deployment simple and costs more on repeated practice. Saved notes and history are device/browser-specific. Clearing site storage removes them.

## Check and deploy

```sh
npm test
npm run build
npm start
```

Stop the development server before starting a production server on the same port. The integration fixture exercises both AI SDK calls without consuming API credits. To verify your real provider configuration, import a new set of notes with at least two Markdown headings, start a mixed diagnostic, and compare its quotes to the original text.

1. Create a GitHub repository and publish the extracted project from VS Code **Source Control → Initialize Repository → Publish to GitHub**. Include `package-lock.json`; the included `.gitignore` excludes local secrets and installed packages.
2. In Vercel, choose **Add New → Project**, import that repository, select the folder containing `package.json` as the root, and use the Next.js preset.
3. Set `GOOGLE_GENERATIVE_AI_API_KEY` in the production environment and optionally `GOOGLE_MODEL` and `GOOGLE_EMBEDDING_MODEL`. Deploy. If you add the key later, redeploy to apply it.
4. Open the deployed URL in a fresh browser, confirm **AI mode**, and complete a custom-notes diagnostic. Submit the actual Vercel project URL and a GitHub repository URL your reviewer can access.

## Trade-offs and next improvements

- One multiple-choice response offers limited evidence of understanding. The labels guide practice. Self-reported confidence varies by student, and sample retests reuse questions. Next, collect multiple independent attempts and add short-answer rubrics and delayed retests.
- A matching quote establishes provenance. It cannot establish that the model interpreted the passage correctly or that distractors are unambiguous. Evaluate manually labelled question/evidence pairs, retrieval recall@3 and answer-key accuracy before increasing scope.
- Topic headings provide readable queries; weak headings or a long unbroken paragraph reduce topic coverage. Better segmentation, semantic topic extraction and PDF ingestion would help with unstructured course notes.
- Retrieval scans a bounded document and repeats embedding work. For a larger collection, cache vectors by content hash, persist document ownership and embeddings, and apply per-student document filters before retrieval.
- This version suits an individual assessment demo. Before offering a shared public service with a funded key, add authentication, shared per-user rate limits and spending controls. Answer keys reach the browser because this is formative practice.
- Recent progress is capped at 40 sessions. Cross-device sync and a separate durable per-topic history would preserve older evidence.

### References

- [AI SDK embeddings](https://ai-sdk.dev/docs/ai-sdk-core/embeddings)
- [AI SDK text generation](https://ai-sdk.dev/docs/ai-sdk-core/generating-text)
- [Deploying Next.js on Vercel](https://vercel.com/docs/frameworks/full-stack/nextjs)
