const stop = new Set(
  "the and from that into this with are can for an in is to of a as by on has its it or when be may".split(
    " ",
  ),
);
export function terms(text) {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(
    (t) => !stop.has(t),
  );
}
export function chunksOf(raw) {
  const chunks = [];
  let heading = "",
    buffer = [],
    section = 0;
  function flush() {
    const words = buffer.join(" ").trim().split(/\s+/).filter(Boolean);
    if (!words.length) return;
    section++;
    const label =
      heading || words.slice(0, 6).join(" ") + (words.length > 6 ? "…" : "");
    for (let start = 0; start < words.length; start += 100) {
      chunks.push({
        id: "S" + (chunks.length + 1),
        section,
        heading: label,
        text: words.slice(start, start + 120).join(" "),
      });
      if (start + 120 >= words.length) break;
    }
    buffer = [];
  }
  for (const line of raw.replace(/\r/g, "").split("\n")) {
    const match = line.match(/^\s*#{1,6}\s+(.+)$/);
    if (match) {
      flush();
      heading = match[1].trim().slice(0, 120);
    } else if (!line.trim() && !heading) flush();
    else if (line.trim()) buffer.push(line.trim());
  }
  flush();
  return chunks;
}
export function lexicalScores(query, chunks) {
  const docs = chunks.map((c) => terms(c.heading + " " + c.text));
  const avg = docs.reduce((n, d) => n + d.length, 0) / docs.length || 1;
  const scores = docs.map(() => 0);
  for (const t of new Set(terms(query))) {
    const counts = docs.map((d) => d.filter((v) => v === t).length);
    const df = counts.filter(Boolean).length;
    const idf = Math.log(1 + (docs.length - df + 0.5) / (df + 0.5));
    counts.forEach((tf, i) => {
      scores[i] +=
        (idf * tf * 2.2) / (tf + 1.2 * (0.25 + (0.75 * docs[i].length) / avg));
    });
  }
  return scores;
}
export function retrieve(query, chunks, similarities) {
  const lexical = lexicalScores(query, chunks);
  const ids = chunks.map((_, i) => i);
  const ranks = (scores) => [...ids].sort((a, b) => scores[b] - scores[a]);
  const scores = ids.map(() => 0);
  for (const ranking of [
    ranks(lexical).filter((i) => lexical[i] > 0),
    ...(similarities ? [ranks(similarities)] : []),
  ]) {
    ranking.forEach((i, rank) => {
      scores[i] += 1 / (60 + rank + 1);
    });
  }
  return ranks(scores)
    .slice(0, 3)
    .map((i) => chunks[i]);
}
export function shuffle(items, random = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
export function targetsFor(chunks, focus) {
  const distinct = [...new Map(chunks.map((c) => [c.heading, c])).values()];
  if (focus) return distinct.filter((c) => c.heading === focus);
  return shuffle(distinct).slice(0, 3);
}
export function verdict(correct, confident) {
  if (correct) return confident ? "Confident recall" : "Needs reinforcement";
  return confident ? "Likely misconception" : "Knowledge gap";
}
