import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { starters } from "../lib/materials.mjs";
import { chunksOf, retrieve, targetsFor, verdict } from "../lib/retrieval.mjs";
import { makeCheck, validateQuestion } from "../lib/diagnostic.mjs";
import { POST } from "../app/api/check/route.js";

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
    /API key/,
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
test("full AI SDK pipeline sends retrieved context and validates a provider-shaped reply", async () => {
  const oldBase = process.env.OPENAI_BASE_URL;
  const paths = [];
  const server = createServer(async (req, res) => {
    const buffers = [];
    for await (const part of req) buffers.push(part);
    const body = JSON.parse(Buffer.concat(buffers).toString());
    paths.push(req.url);
    res.setHeader("content-type", "application/json");
    if (req.url.endsWith("/embeddings")) {
      const arr = Array.isArray(body.input) ? body.input : [body.input];
      res.end(
        JSON.stringify({
          object: "list",
          model: "fixture",
          usage: { prompt_tokens: 10, total_tokens: 10 },
          data: arr.map((s, i) => ({
            object: "embedding",
            index: i,
            embedding: s.includes("Cache") ? [1, 0] : [0, 1],
          })),
        }),
      );
    } else {
      const ctx = JSON.parse(
        body.messages.find((m) => m.role === "user").content,
      );
      const questions = ctx.map(({ topic, passages }) => {
        const c = passages.find((x) => x.heading === topic);
        return {
          topic,
          prompt: "Which statement matches the notes?",
          options: [
            c.text,
            "None of the data is reused.",
            "Every lookup misses.",
            "Memory is unlimited.",
          ],
          correct: 0,
          explanation: c.text,
          quote: c.text,
          sourceId: c.id,
        };
      });
      res.end(
        JSON.stringify({
          id: "test",
          model: "fixture",
          created: 1,
          choices: [
            {
              index: 0,
              message: {
                role: "assistant",
                content: JSON.stringify({ questions }),
              },
              finish_reason: "stop",
            },
          ],
          usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 },
        }),
      );
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  process.env.OPENAI_BASE_URL =
    "http://127.0.0.1:" + server.address().port + "/v1";
  try {
    const text =
      "## Cache\nA cache stores reusable values to avoid redundant computations.\n\n## Eviction\nAn eviction policy chooses which item to discard when space is limited.";
    const run = await makeCheck({ text, focus: "Cache" }, "test-only");
    assert.equal(run.mode, "AI diagnostic");
    assert.equal(run.questions[0].source.heading, "Cache");
    assert.deepEqual(paths, ["/v1/embeddings", "/v1/chat/completions"]);
  } finally {
    if (oldBase === undefined) delete process.env.OPENAI_BASE_URL;
    else process.env.OPENAI_BASE_URL = oldBase;
    await new Promise((resolve) => server.close(resolve));
  }
});
