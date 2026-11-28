const stopWords = new Set(["a", "an", "the", "is", "are", "to", "of", "on", "in", "for", "and", "or", "how", "do", "i", "what", "can", "my", "me", "does", "with", "when", "where"]);

export function retrievalTerms(query: string): { terms: string[]; useful: string[] } {
  const terms = query
    .replaceAll('"', " ")
    .split(/\s+/)
    .map((term) => term.trim())
    .filter((term) => term.length > 1);
  const useful = terms.filter((term) => !stopWords.has(term.toLowerCase()));
  return { terms, useful };
}

export function ftsMatchQuery(query: string): string {
  const { useful } = retrievalTerms(query);
  if (useful.length === 0) {
    return "";
  }
  return useful.map((term) => `"${term.replaceAll('"', "")}"`).join(" OR ");
}

export function questionIsOnlyStopWords(question: string): boolean {
  const { terms, useful } = retrievalTerms(question);
  return terms.length > 0 && useful.length === 0;
}