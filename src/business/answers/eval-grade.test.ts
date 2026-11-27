import assert from "node:assert/strict";
import test from "node:test";
import { grade, gradeSavedProposal, supportCases, type CitedArticle, type EvalCase } from "./eval-grade";
import { GapKind } from "../terms";

const article: CitedArticle = {
  body: "On the Free plan you can create up to 3 boards.",
  olderBodies: ["On the Free plan you can create up to 10 boards."],
  category: "Boards",
};

function input(item: Partial<EvalCase> & Pick<EvalCase, "expect">, extra: Partial<Parameters<typeof grade>[0]> = {}) {
  const full: EvalCase = {
    name: "case",
    description: "check",
    question: "How many boards?",
    ...item,
  };
  return grade({
    item: full,
    outcome: "answer",
    answer: "Up to 3 boards.",
    citations: [{ articleId: "kb-001", quote: "up to 3 boards" }],
    recordedKind: null,
    articlesById: new Map([["kb-001", article]]),
    ...extra,
  });
}

test("the fifteen questions are fixed kinds and stay within the length limit", () => {
  const cases = supportCases();
  assert.equal(cases.length, 15);
  assert.equal(new Set(cases.map((item) => item.name)).size, 15);
  assert.equal(cases.every((item) => item.question.length <= 140), true);
  assert.equal(cases.filter((item) => item.expect === "decline").length >= 4, true);
  assert.equal(cases.some((item) => item.expect === "accepted-text"), true);
});

test("a quote in the latest version passes, and a quote only in an older version fails", () => {
  assert.equal(input({ expect: "answer" }), null);
  assert.match(input({ expect: "answer" }, {
    citations: [{ articleId: "kb-001", quote: "up to 10 boards" }],
  }) ?? "", /older version/);
});

test("facts that live in more than one article pass when the citations contain each fact", () => {
  const articlesById = new Map([["kb-001", {
    body: "Each item can have up to 100 subitems. Each board can have up to 25 views.",
    olderBodies: [],
    category: "Boards",
  }]]);
  assert.equal(input({ expect: "answer", facts: ["100 subitems", "25 views"] }, {
    citations: [
      { articleId: "kb-001", quote: "up to 100 subitems" },
      { articleId: "kb-001", quote: "up to 25 views" },
    ],
    articlesById,
  }), null);
  assert.match(input({ expect: "answer", facts: ["100 subitems", "25 views"] }, {
    citations: [{ articleId: "kb-001", quote: "up to 100 subitems" }],
    articlesById,
  }) ?? "", /25 views/);
});

test("a decline is recorded, and a single word is not a gap", () => {
  assert.equal(input({ expect: "decline" }, { outcome: "gap", answer: "", citations: [], recordedKind: GapKind.Missing }), null);
  assert.match(input({ expect: "decline" }, { outcome: "gap", answer: "", citations: [], recordedKind: null }) ?? "", /not recorded/);
  assert.equal(input({ expect: "no-gap" }, { outcome: "gap", answer: "", citations: [], recordedKind: null }), null);
  assert.match(input({ expect: "no-gap" }, { outcome: "gap", answer: "", citations: [], recordedKind: GapKind.Missing }) ?? "", /single word/);
});

test("an accepted proposal must contain the new fact and a sentence the change left alone", () => {
  assert.equal(gradeSavedProposal({
    proposals: [{ action: "update", articleId: "kb-024", body: "Standard: 1,500 actions per month. Triggers and conditions don't count, only actions." }],
    articleId: "kb-024",
    action: "update",
    bodyIncludes: ["1,500"],
    keptSentence: "Triggers and conditions don't count",
  }), null);
  assert.match(gradeSavedProposal({
    proposals: [{ action: "archive", articleId: "kb-024", body: "" }],
    articleId: "kb-024",
    action: "update",
    bodyIncludes: ["1,500"],
  }) ?? "", /no update proposal/);
});

test("the answer after a review must use a quote that the accepted text added", () => {
  const fresh: CitedArticle = {
    body: "Classic Gantt is available on the Pro and Enterprise plans. New boards cannot add that view.",
    olderBodies: ["Classic Gantt is available on the Pro and Enterprise plans."],
    category: "Views",
  };
  assert.equal(input({ expect: "accepted-text" }, {
    citations: [{ articleId: "kb-001", quote: "New boards cannot add that view." }],
    articlesById: new Map([["kb-001", fresh]]),
  }), null);
  assert.match(input({ expect: "accepted-text" }, {
    citations: [{ articleId: "kb-001", quote: "Classic Gantt is available on the Pro and Enterprise plans" }],
    articlesById: new Map([["kb-001", fresh]]),
  }) ?? "", /accepted text/);
});
