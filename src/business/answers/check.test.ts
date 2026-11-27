import assert from "node:assert/strict";
import test from "node:test";
import { acceptDraft } from "./check";
import type { RetrievedSection } from "../../infra/store/article-store.types";

const sections: RetrievedSection[] = [{
  articleId: "kb-001",
  title: "What is a board?",
  url: "https://help.taskflow.example/articles/kb-001",
  versionId: "v1",
  heading: "What is a board?",
  text: "On the Free plan you can create up to 3 boards.",
}];

test("a quote that is in the section is kept and cited", () => {
  const result = acceptDraft(JSON.stringify({
    supported: true,
    answer: "The Free plan includes 3 boards.",
    citations: [{ articleId: "kb-001", quote: "up to 3 boards" }],
  }), sections);
  assert.equal(result.outcome, "answer");
  if (result.outcome === "answer") {
    assert.equal(result.citations[0]?.url, sections[0]?.url);
  }
});

test("markdown around a real quote is still accepted", () => {
  const marked: RetrievedSection[] = [{
    ...sections[0],
    text: "Click the **+ New** button in the right sidebar.",
  }];
  const result = acceptDraft(JSON.stringify({
    supported: true,
    answer: "Use the New button in the right sidebar.",
    citations: [{ articleId: "kb-001", quote: "Click the + New button in the right sidebar." }],
  }), marked);
  assert.equal(result.outcome, "answer");
});

test("one invented quote is dropped and a real quote is kept", () => {
  const result = acceptDraft(JSON.stringify({
    supported: true,
    answer: "The Free plan includes 3 boards.",
    citations: [
      { articleId: "kb-001", quote: "up to 30 boards" },
      { articleId: "kb-001", quote: "up to 3 boards" },
    ],
  }), sections);
  assert.equal(result.outcome, "answer");
  if (result.outcome === "answer") {
    assert.equal(result.citations.length, 1);
    assert.equal(result.citations[0]?.quote, "up to 3 boards");
  }
});

test("a quote the article never said is a gap", () => {
  const result = acceptDraft(JSON.stringify({
    supported: true,
    answer: "The Free plan includes 30 boards.",
    citations: [{ articleId: "kb-001", quote: "up to 30 boards" }],
  }), sections);
  assert.deepEqual(result, { outcome: "gap" });
});

test("an unsupported question is a gap and the draft is dropped", () => {
  const result = acceptDraft(JSON.stringify({
    supported: false,
    answer: "I think it is 3.",
    citations: [{ articleId: "kb-001", quote: "up to 3 boards" }],
  }), sections);
  assert.deepEqual(result, { outcome: "gap" });
});
