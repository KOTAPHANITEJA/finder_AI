// Each sample item is attached to a heading. The evidence text lives in the notes.
const datasets = [
  [
    "networks",
    "Computer networks",
    "Networks",
    "Packet switching",
    [
      [
        "Packet switching",
        "Packet switching divides a message into packets that can travel independently. A router forwards each packet toward its destination. Under load, packets may take different routes and arrive out of order.",
        "Two packets from the same message arrive in reverse order. Which property explains this?",
        [
          "Packets may travel independently along different routes.",
          "Each message reserves a dedicated circuit.",
          "Routers reassemble every message before forwarding it.",
          "Packets must wait for an acknowledgment at every router.",
        ],
        "Independent routing allows packets to experience different delays.",
      ],
      [
        "TCP reliability",
        "TCP numbers bytes and uses acknowledgments to track delivery. When data appears to be missing, TCP can retransmit it. The receiver puts bytes back in order before presenting them to the application.",
        "A file transfer loses part of its byte stream. How can TCP repair it?",
        [
          "Retransmit missing data and deliver the bytes in order.",
          "Ignore missing bytes to keep latency low.",
          "Assign the receiver a different IP address.",
          "Ask DNS for the missing bytes.",
        ],
        "Acknowledgments and sequence numbers let TCP track delivery and recover missing data.",
      ],
      [
        "DNS resolution",
        "DNS maps human-readable hostnames to records such as IP addresses. A resolver may cache a response until its time to live expires. Caching reduces lookup time but can temporarily preserve an old address.",
        "A website moves servers, but a resolver still returns its old address. What explains this?",
        [
          "A cached DNS record is still within its time to live.",
          "The old server still owns the TCP sequence numbers.",
          "Packets always remember the first route they used.",
          "DNS converts every address into a permanent value.",
        ],
        "A cached address can remain in use until its time to live expires.",
      ],
    ],
  ],
  [
    "databases",
    "Database systems",
    "Databases",
    "Indexes",
    [
      [
        "Indexes",
        "An index stores search keys with references to rows. It can speed up selective reads because the database can avoid scanning the entire table. Inserts and updates may cost more because the index also needs maintenance.",
        "A team adds an index to a frequently searched column. Which trade-off should it expect?",
        [
          "Faster selective lookups with additional write overhead.",
          "Faster writes with no storage cost.",
          "Every query will return fewer rows.",
          "All transactions will become read-only.",
        ],
        "The index narrows a lookup, but changes to indexed data require maintenance.",
      ],
      [
        "Atomicity",
        "Atomicity treats the operations in a transaction as one unit. If a later operation fails, earlier changes in that transaction can be rolled back. This prevents a half-completed bank transfer.",
        "A debit succeeds and the matching credit fails. Which behavior demonstrates atomicity?",
        [
          "Roll back the debit as part of the failed transaction.",
          "Keep the debit and discard the credit.",
          "Add an index to the accounts table.",
          "Cache the original balance indefinitely.",
        ],
        "Rolling back the unit of work prevents a partial transfer.",
      ],
      [
        "Normalization",
        "Normalization separates related facts into tables to reduce redundant storage. Updating a fact in one place reduces the risk of inconsistent copies. Reconstructing related data may require joins.",
        "A department name is copied into every student row. Why move it to a department table?",
        [
          "One update can change the name without inconsistent copies.",
          "It guarantees that no query needs a join.",
          "It makes transactions unnecessary.",
          "It removes the need for primary keys.",
        ],
        "A single stored fact avoids conflicting copies after an update.",
      ],
    ],
  ],
  [
    "nlp",
    "Language models",
    "NLP",
    "Smoothing",
    [
      [
        "Smoothing",
        "An unsmoothed count-based language model gives an unseen n-gram zero probability. Add-one smoothing adds one to every possible continuation count and adjusts the denominator by the vocabulary size. This assigns some probability mass to unseen continuations.",
        "An unseen bigram gives a sentence zero probability. How does add-one smoothing help?",
        [
          "It assigns probability mass to unseen continuations.",
          "It removes all rare words from the vocabulary.",
          "It uses the entire paragraph as context.",
          "It preserves the original denominator for every count.",
        ],
        "Adding pseudo-counts and renormalizing gives unseen continuations a nonzero probability.",
      ],
      [
        "Trigram context",
        "A trigram model estimates a word using the previous two words. Limiting context reduces the number of histories to estimate. Dependencies outside that short window may be lost.",
        "Which history does a standard trigram model use to predict the next word?",
        [
          "The previous two words.",
          "All previous sentences.",
          "The next three words.",
          "Only the first word of the document.",
        ],
        "A trigram consists of two history words and the predicted word.",
      ],
      [
        "Perplexity",
        "Perplexity measures how surprised a language model is by a test sequence. Lower perplexity indicates higher average assigned probability when models use the same tokenization and test data. Scores with different tokenizations are difficult to compare directly.",
        "Two models report perplexity on different tokenizations. Why is ranking them directly unreliable?",
        [
          "Their prediction units differ, changing the basis of comparison.",
          "Perplexity counts only training examples.",
          "Higher perplexity always means higher accuracy.",
          "A model can only have one token in its vocabulary.",
        ],
        "Tokenization changes the units on which average probability is measured.",
      ],
    ],
  ],
];
export const starters = datasets.map(([id, title, tag, , rows]) => ({
  id,
  title,
  tag,
  sample: true,
  text: rows
    .map(([heading, paragraph]) => "## " + heading + "\n" + paragraph)
    .join("\n\n"),
}));
export function findSampleQuestion(text, heading) {
  const sample = starters.find((s) => s.text === text);
  const row = datasets
    .find((d) => d[0] === sample?.id)?.[4]
    .find((r) => r[0] === heading);
  return (
    row && {
      prompt: row[2],
      options: [...row[3]],
      correct: 0,
      explanation: row[4],
      quote: row[1],
    }
  );
}
