export function gapIsInformative(question: string): boolean {
  return question.trim().split(/\s+/).filter((word) => word.length > 0).length > 1;
}

export const missingDetailReply = "That last message was a bit short. Can you please add more details? It would help me to provide better answers or better communicate a gap to our enablement team if needed.";

import { questionIsOnlyStopWords } from "./retrieval-query";

export function asksForMissingDetail(question: string, sectionCount: number): boolean {
  if (questionIsOnlyStopWords(question)) {
    return true;
  }
  return sectionCount === 0 && !gapIsInformative(question);
}
