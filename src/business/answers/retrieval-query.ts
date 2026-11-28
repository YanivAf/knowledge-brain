const stopWords = new Set(["a", "an", "the", "is", "are", "to", "of", "on", "in", "for", "and", "or", "how", "do", "i", "what", "can", "my", "me", "does", "with", "when", "where"]);

function termStem(term: string): string {
  return term.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "").toLowerCase();
}

export function retrievalTerms(query: string): { terms: string[]; useful: string[] } {
  const terms = query
    .replaceAll('"', " ")
    .split(/\s+/)
    .map((term) => term.trim())
    .filter((term) => term.length > 1);
  const useful: string[] = [];
  const seen = new Set<string>();
  for (const term of terms) {
    const stem = termStem(term);
    if (stem.length <= 1 || stopWords.has(stem) || seen.has(stem)) {
      continue;
    }
    seen.add(stem);
    useful.push(stem);
  }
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