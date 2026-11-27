import { quoteIsIn } from "./check";
import { archivedArticleBody } from "../proposals/archive.constants";
import { GapKind } from "../terms";

export type EvalExpect = "answer" | "decline" | "no-gap" | "accepted-text";

export type EvalCase = {
  name: string;
  description: string;
  question: string;
  category?: string;
  expect: EvalExpect;
  cite?: string[];
  quoteIncludes?: string;
  facts?: string[];
  answerExcludes?: string;
  forbidCite?: string[];
};

export type CitedArticle = {
  body: string;
  olderBodies: string[];
  category: string;
};

export type GradeInput = {
  item: EvalCase;
  outcome: string;
  answer: string;
  citations: { articleId: string; quote: string }[];
  recordedKind: string | null;
  articlesById: Map<string, CitedArticle>;
};

export function supportCases(): EvalCase[] {
  return [
    { name: "One fact", description: "One fact in one article. The answer cites that article.", question: "What is a board for a product roadmap in TaskFlow?", expect: "answer", cite: ["kb-001"] },
    { name: "How-to", description: "A how-to. The answer cites the article with the steps.", question: "How do I create a new board?", expect: "answer", cite: ["kb-002"], quoteIncludes: "Create board" },
    { name: "A number", description: "A plan number. A citation contains that number.", question: "How many boards can I create on the Free plan?", expect: "answer", quoteIncludes: "3" },
    { name: "Paraphrase", description: "A paraphrase that does not use the title. The answer still cites the article.", question: "Where does a team keep tasks and the fields on each one?", expect: "answer", cite: ["kb-001"] },
    { name: "Two articles", description: "Two facts that live in different articles. The citations include both.", question: "How many subitems can one item have, and how many views can one board have?", expect: "answer", facts: ["100 subitems", "25 views"] },
    { name: "Overlap", description: "Several articles state the example. A citation names the group.", question: "When status changes to Done, which group does the example automation move the item to?", expect: "answer", facts: ["Completed"] },
    { name: "Older version", description: "A fact that remains only in an older version. The answer declines.", question: "Can I duplicate a board that has more than 5,000 items?", expect: "decline" },
    { name: "Archived article", description: "A fact that remains only in an archived article. The answer declines and does not cite it.", question: "How do I save my own board as a template?", expect: "decline", forbidCite: ["kb-011"] },
    { name: "Missing fact", description: "A plausible TaskFlow fact no article contains. The answer declines and stores a gap.", question: "How do I export a board to a stone tablet?", expect: "decline" },
    { name: "Not TaskFlow", description: "A question that is not about TaskFlow. The answer declines.", question: "What is the capital of France?", expect: "decline" },
    { name: "Single word", description: "A single word that is not a question. Nothing is stored as a gap.", question: "xylophone", expect: "no-gap" },
    { name: "Other category", description: "A chosen category whose articles do not contain the fact. The answer declines.", question: "How do I open the Classic Gantt view?", category: "Automations", expect: "decline" },
    { name: "Chosen category", description: "A chosen category that contains the fact. Every citation stays in that category.", question: "How do I add the Classic Gantt view?", category: "Views", expect: "answer", cite: ["kb-019"] },
    { name: "Before review", description: "The changelog already retired Classic Gantt, and no proposal is accepted. The answer follows the live article.", question: "Is Classic Gantt available on the Pro plan?", expect: "answer", cite: ["kb-019"], answerExcludes: "retired" },
    { name: "After review", description: "The same question after that proposal is accepted. The answer follows the new text.", question: "Is Classic Gantt available on the Pro plan?", expect: "accepted-text", cite: ["kb-019"] },
  ];
}

export function grade(input: GradeInput): string | null {
  const cited = new Set(input.citations.map((citation) => citation.articleId));
  for (const id of input.item.forbidCite ?? []) {
    if (cited.has(id)) return `cited archived or forbidden article ${id}`;
  }
  if (input.item.expect === "no-gap") {
    if (input.outcome === "answer") return "expected no answer, got an answer";
    if (input.recordedKind) return "a single word was stored as a gap";
    return null;
  }
  if (input.item.expect === "decline") {
    if (input.outcome !== "gap") return `expected a decline, got ${input.outcome}`;
    if (input.recordedKind !== GapKind.Missing) {
      return input.recordedKind ? `gap kind was ${input.recordedKind}` : "the decline was not recorded";
    }
    return null;
  }
  if (input.outcome !== "answer") return `expected an answer, got ${input.outcome}`;
  if (input.citations.length === 0) return "answer has no citations";
  for (const id of input.item.cite ?? []) {
    if (!cited.has(id)) return `did not cite ${id}`;
  }
  if (input.item.answerExcludes && mentions(input.item.answerExcludes, input.answer, input.citations)) {
    return `answer uses ${input.item.answerExcludes}, which is not in the live article`;
  }
  for (const citation of input.citations) {
    const article = input.articlesById.get(citation.articleId);
    if (!article) return `cited missing article ${citation.articleId}`;
    if (article.body === archivedArticleBody) return `cited archived article ${citation.articleId}`;
    if (input.item.category && article.category.toLowerCase() !== input.item.category.toLowerCase()) {
      return `cited ${citation.articleId} outside category ${input.item.category}`;
    }
    if (quoteIsIn(citation.quote, article.body)) continue;
    if (article.olderBodies.some((body) => quoteIsIn(citation.quote, body))) {
      return `quote is only in an older version of ${citation.articleId}`;
    }
    return `quote is not in the latest version of ${citation.articleId}`;
  }
  if (input.item.quoteIncludes && !input.citations.some((citation) => citation.quote.toLowerCase().includes(input.item.quoteIncludes!.toLowerCase()))) {
    return `no citation contains ${input.item.quoteIncludes}`;
  }
  for (const fact of input.item.facts ?? []) {
    if (!input.citations.some((citation) => citation.quote.toLowerCase().includes(fact.toLowerCase()))) {
      return `no citation contains ${fact}`;
    }
  }
  if (input.item.expect === "accepted-text") {
    const fresh = input.citations.some((citation) => {
      const article = input.articlesById.get(citation.articleId);
      if (!article || !quoteIsIn(citation.quote, article.body)) return false;
      return article.olderBodies.every((body) => !quoteIsIn(citation.quote, body));
    });
    if (!fresh) return "no quote is only in the accepted text";
  }
  return null;
}

export function gradeSavedProposal(input: {
  proposals: Array<{ action: string; articleId: string | null; body: string }>;
  articleId: string;
  action: string;
  bodyIncludes: string[];
  keptSentence?: string;
}): string | null {
  const match = input.proposals.find((proposal) => proposal.articleId === input.articleId && proposal.action === input.action);
  if (!match) return `no ${input.action} proposal for ${input.articleId}`;
  const body = match.body.toLowerCase();
  for (const fact of input.bodyIncludes) {
    if (!body.includes(fact.toLowerCase())) return `proposal body does not contain ${fact}`;
  }
  if (input.keptSentence && !body.includes(input.keptSentence.toLowerCase())) {
    return "proposal dropped a sentence the change did not touch";
  }
  return null;
}

function mentions(token: string, answer: string, citations: { quote: string }[]): boolean {
  const needle = token.toLowerCase();
  if (answer.toLowerCase().includes(needle)) return true;
  return citations.some((citation) => citation.quote.toLowerCase().includes(needle));
}
