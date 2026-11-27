export function gapIsInformative(question: string): boolean {
  return question.trim().split(/\s+/).filter((word) => word.length > 0).length > 1;
}
