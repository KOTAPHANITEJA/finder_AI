import test from "node:test";
import assert from "node:assert/strict";
import { starters } from "../lib/materials.mjs";
import { chunksOf, retrieve, targetsFor, verdict } from "../lib/retrieval.mjs";
import { makeCheck, validateQuestion } from "../lib/diagnostic.mjs";
import { POST } from "../app/api/check/route.js";
import { GET as getStatus } from "../app/api/status/route.js";

test("long sections retain 20 words across the chunk boundary and stable IDs", () => {
  const words = Array.from({ length: 145 }, (_, i) => "word" + i);
  const chunks = chunksOf("## Memory\n" + words.join(" "));
  assert.deepEqual(
    chunks.map((c) => c.id),
    ["S1", "S2"],
  );
  assert.equal(chunks[0].text.split(" ").length, 120);
  assert.equal(chunks[1].text.split(" ")[0], "word100");
  assert.equal(chunks[1].heading, "Memory");
});
test("a plain-text paragraph can stand alone as a concept", () => {
  assert.equal(chunksOf("First idea.\n\nAnother idea.").length, 2);
  assert.deepEqual(chunksOf("## Empty"), []);
});
test("a selective term retrieves its evidence and focused retests select one topic", () => {
  const chunks = chunksOf(starters[1].text);
  assert.equal(retrieve("rollback atomicity", chunks)[0].heading, "Atomicity");
  assert.equal(targetsFor(chunks, "Indexes").length, 1);
});
test("hybrid ranks include a semantically matched passage with no term overlap", () => {
  const result = retrieve(
    "unseen",
    chunksOf(starters[0].text),
    [0.04, 0.99, 0.12],
  );
  assert.equal(result[0].heading, "TCP reliability");
});
test("all three sample decks generate answerable questions with verbatim evidence", async () => {
  for (const sample of starters) {
    const run = await makeCheck({ text: sample.text }, "");
    assert.equal(run.questions.length, 3);
    for (const q of run.questions) {
      assert.equal(new Set(q.options).size, 4);
      assert.ok(q.options[q.correct]);
      assert.ok(q.source.text.includes(q.quote));
    }
  }
});
test("missing topics, short notes, and custom notes without a key yield useful errors", async () => {
  await assert.rejects(makeCheck({ text: "small" }, ""), /60/);
  await assert.rejects(
    makeCheck({ text: starters[0].text, focus: "Other" }, ""),
    /no passage/,
  );
  await assert.rejects(
    makeCheck({ text: starters[0].text + " extra" }, ""),
    /Gemini API key/,
  );
});
test("reject invented quotes and source IDs even when the model returns a valid schema", () => {
  const [c] = chunksOf(starters[0].text);
  const q = {
    sourceId: c.id,
    quote: "This quote is invented.",
    prompt: "Question?",
    explanation: "Example",
    options: ["A", "B", "C", "D"],
    correct: 0,
  };
  assert.throws(() => validateQuestion(q, c, [c]), /verified/);
  assert.throws(
    () => validateQuestion({ ...q, quote: c.text, sourceId: "S999" }, c, [c]),
    /verified/,
  );
});
test("grading separates uncertainty from likely misconceptions", () => {
  assert.equal(verdict(true, false), "Needs reinforcement");
  assert.equal(verdict(false, true), "Likely misconception");
  assert.equal(verdict(true, true), "Confident recall");
  assert.equal(verdict(false, false), "Knowledge gap");
});
test("HTTP errors for wrong content type and malformed JSON", async () => {
  const request = (type, body) =>
    new Request("http://localhost/api/check", {
      method: "POST",
      headers: { "Content-Type": type },
      body,
    });
  assert.equal((await POST(request("text/plain", "hello"))).status, 415);
  assert.equal((await POST(request("application/json", "{"))).status, 400);
});
test("status reports live mode only when the Gemini key is configured", async () => {
  const oldGeminiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  const oldOpenAIKey = process.env.OPENAI_API_KEY;
  delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  process.env.OPENAI_API_KEY = "legacy-key";
  try {
    assert.deepEqual(await (await getStatus()).json(), { live: false });
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";
    assert.deepEqual(await (await getStatus()).json(), { live: true });
  } finally {
    if (oldGeminiKey === undefined)
      delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    else process.env.GOOGLE_GENERATIVE_AI_API_KEY = oldGeminiKey;
    if (oldOpenAIKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = oldOpenAIKey;
  }
});
test("Gemini SDK pipeline embeds notes and validates generated evidence", async () => {
  const requests = [];
  const providerFetch = async (input, init) => {
    const url = new URL(input);
    const body = JSON.parse(init.body);
    requests.push({ path: url.pathname, body });

    if (url.pathname.endsWith(":batchEmbedContents")) {
      return Response.json({
        embeddings: body.requests.map((request) => ({
          values: request.content.parts[0].text.includes("Cache")
            ? [1, 0]
            : [0, 1],
        })),
      });
    }

    assert.ok(url.pathname.endsWith(":generateContent"));
    const context = JSON.parse(
      body.contents.find((content) => content.role === "user").parts[0].text,
    );
    const questions = context.map(({ topic, passages }) => {
      const source = passages.find((passage) => passage.heading === topic);
      return {
        topic,
        prompt: "Which statement matches the notes?",
        options: [
          source.text,
          "None of the data is reused.",
          "Every lookup misses.",
          "Memory is unlimited.",
        ],
        correct: 0,
        explanation: source.text,
        quote: source.text,
        sourceId: source.id,
      };
    });

    return Response.json({
      candidates: [
        {
          content: {
            role: "model",
            parts: [{ text: JSON.stringify({ questions }) }],
          },
          finishReason: "STOP",
        },
      ],
      usageMetadata: {
        promptTokenCount: 10,
        candidatesTokenCount: 20,
        totalTokenCount: 30,
      },
    });
  };
  const text =
    "## Cache\nA cache stores reusable values to avoid redundant computations.\n\n## Eviction\nAn eviction policy chooses which item to discard when space is limited.";
  const run = await makeCheck({ text, focus: "Cache" }, "test-only", providerFetch);

  assert.equal(run.mode, "AI diagnostic");
  assert.equal(run.questions[0].source.heading, "Cache");
  assert.deepEqual(
    requests.map(({ path }) => path.split("/").pop()),
    [
      "gemini-embedding-001:batchEmbedContents",
      "gemini-3.5-flash-lite:generateContent",
    ],
  );
});
