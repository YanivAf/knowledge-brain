export function gapIsInformative(question: string): boolean {
  return question.trim().split(/\s+/).filter((word) => word.length > 0).length > 1;
}

export const missingDetailReply = "That last message was a bit short. Can you please add more details? It would help me to provide better answers or better communicate a gap to our enablement team if needed.";

export function categoryWidenReply(category: string): string {
  return `I searched in ${category} and did not find an answer. Choose another category below, or ask your question again to search all categories.`;
}

import { questionIsOnlyStopWords } from "./retrieval-query";

export function asksForMissingDetail(question: string, sectionCount: number): boolean {
  if (questionIsOnlyStopWords(question)) {
    return true;
  }
  return sectionCount === 0 && !gapIsInformative(question);
}
