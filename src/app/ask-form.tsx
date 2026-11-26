"use client";

import { useState, type FormEvent } from "react";

type Citation = { articleId: string; title: string; url: string; quote: string };
type AskResult =
  | { outcome: "answer"; answer: string; citations: Citation[] }
  | { outcome: "gap" }
  | { outcome: "error"; error: string; message?: string };

export function AskForm({ maxLength }: { maxLength: number }) {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<AskResult | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setResult(null);
    try {
      const response = await fetch("/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ question }),
      });
      setResult(await response.json() as AskResult);
    } catch {
      setResult({ outcome: "error", error: "model", message: "The model call failed. Nothing was published." });
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <form onSubmit={onSubmit}>
        <h1>Ask about TaskFlow</h1>
        <label htmlFor="question">Support question</label>
        <textarea id="question" name="question" rows={5} maxLength={maxLength} required value={question} onChange={(event) => setQuestion(event.target.value)} />
        <button type="submit" disabled={pending}>{pending ? "Checking the articles" : "Ask"}</button>
      </form>
      {result?.outcome === "answer" ? (
        <section>
          <h2>Answer</h2>
          <p>{result.answer}</p>
          <h2>Articles used</h2>
          <ul>
            {result.citations.map((citation) => (
              <li key={`${citation.articleId}-${citation.quote}`}>
                <a href={citation.url}>{citation.title}</a> ({citation.articleId})
                <blockquote>{citation.quote}</blockquote>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {result?.outcome === "gap" ? (
        <p className="notice">The knowledge base does not cover that question. The gap is flagged, and no answer was given.</p>
      ) : null}
      {result?.outcome === "error" ? (
        <p className="notice">{result.message ?? (result.error === "empty" ? "Enter a support question." : "That support question is too long.")}</p>
      ) : null}
    </>
  );
}
