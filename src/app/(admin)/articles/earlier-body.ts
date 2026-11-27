import { archivedArticleBody } from "../../../business/proposals/archive.constants";

export function earlierArticleBody(
  versions: Array<{ id: string }>,
  versionId: string,
  bodyFor: (id: string) => string | null,
): string | null {
  const index = versions.findIndex((item) => item.id === versionId);
  for (let i = index - 1; i >= 0; i -= 1) {
    const body = bodyFor(versions[i]!.id);
    if (body && body !== archivedArticleBody) {
      return body;
    }
  }
  return null;
}
