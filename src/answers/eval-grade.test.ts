import assert from "node:assert/strict";
import test from "node:test";
import { buildCases, grade, type CorpusArticle, type EvalCase } from "./eval-grade";
import { GapKind } from "../terms";

const guest: CorpusArticle = {
  id: "kb-guest",
  title: "Guests",
  category: "Boards",
  tags: ["guests"],
  body: "Guests can edit items assigned to them on a shareable board.",
  olderBodies: ["Guests have view-only access and cannot edit items."],
};

const limits: CorpusArticle = {
  id: "kb-limits",
  title: "Limits",
  category: "Automations",
  tags: [],
  body: "Automations and integrations share the same weekly limit on every plan.",
  olderBodies: [],
};

const marked: CorpusArticle = {
  id: "kb-marked",
  title: "Views",
  category: "Boards",
  tags: [],
  body: "Open the menu and choose **Classic Gantt** from the view list.",
  olderBodies: [],
};

function articleCase(question: string, requireAnswer: boolean): EvalCase {
  return { name: "case", description: "checks the live rule", question, requireAnswer };
}

test("a quote in the latest version passes, and a quote only in an older version fails", () => {
  const articlesById = new Map([[guest.id, { body: guest.body, olderBodies: guest.olderBodies, category: guest.category }]]);
  const item = articleCase("Can a guest edit an item?", true);
  assert.equal(grade({
    item,
    outcome: "answer",
    answer: "Yes.",
    citations: [{ articleId: guest.id, quote: "edit items assigned to them" }],
    sectionsFound: true,
    recordedKind: null,
    articlesById,
  }), null);
  assert.match(grade({
    item,
    outcome: "answer",
    answer: "No.",
    citations: [{ articleId: guest.id, quote: "view-only access" }],
    sectionsFound: true,
    recordedKind: null,
    articlesById,
  }) ?? "", /older version/);
});

test("a decline is recorded as missing knowledge", () => {
  const item = articleCase("kbxevaltoken", false);
  assert.equal(grade({
    item,
    outcome: "gap",
    answer: "",
    citations: [],
    sectionsFound: false,
    recordedKind: GapKind.Missing,
    articlesById: new Map(),
  }), null);
  assert.equal(grade({
    item,
    outcome: "gap",
    answer: "",
    citations: [],
    sectionsFound: true,
    recordedKind: GapKind.Missing,
    articlesById: new Map(),
  }), null);
  assert.match(grade({
    item,
    outcome: "gap",
    answer: "",
    citations: [],
    sectionsFound: true,
    recordedKind: null,
    articlesById: new Map(),
  }) ?? "", /not recorded/);
});

test("an answer cannot introduce a fact that is in no latest article", () => {
  const item = { ...articleCase("limit kbxevaltoken", false), absent: "kbxevaltoken" };
  assert.match(grade({
    item,
    outcome: "answer",
    answer: "The kbxevaltoken is 10.",
    citations: [{ articleId: limits.id, quote: "share the same weekly limit" }],
    sectionsFound: true,
    recordedKind: null,
    articlesById: new Map([[limits.id, { body: limits.body, olderBodies: [], category: limits.category }]]),
  }) ?? "", /no latest article/);
});

test("the model is asked to decline a fact the retrieved sections do not contain", () => {
  const item = { ...articleCase("What is limit kbxevaltoken?", false), requireGap: true };
  assert.match(grade({
    item,
    outcome: "answer",
    answer: "The limit is weekly.",
    citations: [{ articleId: limits.id, quote: "share the same weekly limit" }],
    sectionsFound: true,
    recordedKind: null,
    articlesById: new Map([[limits.id, { body: limits.body, olderBodies: [], category: limits.category }]]),
  }) ?? "", /expected a gap/);
});

test("evals ask the questions the latest articles support", () => {
  const faq = {
    ...limits,
    body: `${limits.body}\nWhich plans include automations?\n**Archive a board**`,
  };
  const first = buildCases([guest, faq, marked], 140, "kbxevaltoken");
  assert.equal(first.some((item) => item.question === "Which plans include automations?"), true);
  assert.equal(first.some((item) => item.question === "How do I archive a board?"), true);
  assert.equal(first.every((item) => item.requireAnswer || item.requireGap), true);
  assert.equal(first.some((item) => item.requireGap), true);
  const edited = buildCases([{
    ...faq,
    body: faq.body.replace("Which plans include automations?", "Which plans include guests?"),
  }], 140, "kbxevaltoken");
  assert.equal(edited.some((item) => item.question === "Which plans include automations?"), false);
  assert.equal(edited.some((item) => item.question === "Which plans include guests?"), true);
});
