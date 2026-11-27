import { quoteIsIn } from "./check";
import { archivedArticleBody } from "../proposals/archive.constants";
import { GapKind } from "../terms";

export type CorpusArticle = {
  id: string;
  title: string;
  category: string;
  tags: string[];
  body: string;
  olderBodies: string[];
};

export type EvalCase = {
  name: string;
  description: string;
  question: string;
  category?: string;
  requireAnswer: boolean;
  requireGap?: boolean;
  absent?: string;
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
  sectionsFound: boolean;
  recordedKind: string | null;
  articlesById: Map<string, CitedArticle>;
};

export function grade(input: GradeInput): string | null {
  if (input.item.requireGap) {
    if (input.outcome !== "gap") return `expected a gap, got ${input.outcome}`;
    if (!input.sectionsFound) return "retrieval found nothing, so the model was not asked";
    if (input.recordedKind !== GapKind.Missing) {
      return input.recordedKind ? `gap kind was ${input.recordedKind}` : "the decline was not recorded";
    }
    return null;
  }
  if (input.outcome === "gap") {
    if (input.item.requireAnswer) return "expected an answer, got a gap";
    if (input.recordedKind !== GapKind.Missing) {
      return input.recordedKind ? `gap kind was ${input.recordedKind}` : "the decline was not recorded";
    }
    return null;
  }
  if (input.outcome !== "answer") return `expected an answer or a gap, got ${input.outcome}`;
  if (!input.sectionsFound) return "answered when nothing was retrieved";
  if (input.citations.length === 0) return "answer has no citations";
  if (input.item.absent && mentions(input.item.absent, input.answer, input.citations)) {
    return `answer states ${input.item.absent}, which is in no latest article`;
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
  return null;
}

export function buildCases(_articles: CorpusArticle[], questionMax: number, sentinel = "kbxevaltoken"): EvalCase[] {
  const decline = `How many boards can the Free plan include, counting ${sentinel}?`;
  const cases: EvalCase[] = [
    { name: "Supported answer", description: "A supported answer. Every quote is in the latest article body.", question: "What is a board in TaskFlow?", requireAnswer: true },
    { name: "A task", description: "A how-to the articles support. Every quote is in the latest article body.", question: "How do I create a new board?", requireAnswer: true },
    { name: "Latest version", description: "The latest version. The quote is the current Free plan limit, not an older one.", question: "How many boards can I create on the Free plan?", requireAnswer: true },
    { name: "Chosen category", description: "A chosen category. Every quote is from Views, in the latest article body.", question: "How do I open the Classic Gantt view?", category: "Views", requireAnswer: true },
    { name: "Change note", description: "A change note that does not name the article. Every quote is in the latest article body.", question: "People outside the company can be invited onto a board. What board type allows that?", requireAnswer: true },
    { name: "Overlap", description: "An overlap across articles that does not name one article. Every quote is in the latest article body.", question: "Can automations move an item to another group when its status changes?", requireAnswer: true },
    { name: "Decline", description: "A decline. The articles do not contain the asked fact.", question: decline, requireAnswer: false, requireGap: true, absent: sentinel },
    { name: "Archive rule", description: "A supported limit about archived boards. Every quote is in the latest article body.", question: "Do archived boards count toward the Free plan board limit?", requireAnswer: true },
    { name: "Automation limit", description: "A supported answer about what happens at the automation limit.", question: "What happens when I reach my automation limit?", requireAnswer: true },
    { name: "Integration", description: "A supported answer about connecting Slack. Every quote is in the latest article body.", question: "How do I connect TaskFlow to Slack?", requireAnswer: true },
    { name: "Plans", description: "A supported answer about which plans include unlimited boards.", question: "Which plans include unlimited boards?", requireAnswer: true },
    { name: "Columns", description: "A supported answer about adding a column. Every quote is in the latest article body.", question: "How do I add a column to a board?", requireAnswer: true },
    { name: "Private board", description: "A supported answer about who can see a private board.", question: "Who can see a private board?", requireAnswer: true },
    { name: "Calendar or timeline", description: "An overlap between views that does not name the article title.", question: "When do I use a timeline view instead of a calendar view?", requireAnswer: true },
    { name: "Status labels", description: "A supported answer about status labels. Every quote is in the latest article body.", question: "How do status labels and colors work?", requireAnswer: true },
  ];
  return cases.filter((item) => item.question.length <= questionMax).slice(0, 15);
}

function mentions(token: string, answer: string, citations: { quote: string }[]): boolean {
  const needle = token.toLowerCase();
  if (answer.toLowerCase().includes(needle)) return true;
  return citations.some((citation) => citation.quote.toLowerCase().includes(needle));
}
