export function gapIsInformative(question: string): boolean {
  return question.trim().split(/\s+/).filter((word) => word.length > 0).length > 1;
}

export const missingDetailReply = "What knowledge couldn't be retrieved? Add a little more detail.";

export function asksForMissingDetail(question: string, sectionCount: number): boolean {
  return sectionCount === 0 && !gapIsInformative(question);
}
