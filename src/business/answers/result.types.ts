export type Citation = {
  articleId: string;
  title: string;
  url: string;
  quote: string;
};

export type AskResult =
  | { outcome: "answer"; answer: string; citations: Citation[] }
  | { outcome: "gap"; detail?: true; widenCategory?: string };
