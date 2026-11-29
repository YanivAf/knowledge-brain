export function articleListRevision(articles: Array<{ id: string; title: string; category: string; tags: string[]; live: boolean }>): string {
  return articles.map((article) => `${article.id}:${article.title}:${article.category}:${article.tags.join(",")}:${article.live ? "live" : "archived"}`).join("\n");
}

export function proposalListRevision(proposals: Array<{ id: string; action: string; outcome: string | null; baseVersionId: string | null; currentVersionId: string | null }>): string {
  return proposals.map((proposal) => `${proposal.id}:${proposal.action}:${proposal.outcome ?? ""}:${proposal.baseVersionId ?? ""}:${proposal.currentVersionId ?? ""}`).join("\n");
}

export function changeListRevision(changes: Array<{ id: string; status: string; title: string }>): string {
  return changes.map((change) => `${change.id}:${change.status}:${change.title}`).join("\n");
}

export function gapRevision(gaps: Array<{ id: string; status: string }>): string {
  return gaps.map((gap) => `${gap.id}:${gap.status}`).join("\n");
}

export function gapStatusIn(revision: string, id: string): string {
  const line = revision.split("\n").find((row) => row.startsWith(`${id}:`));
  return line?.slice(id.length + 1) ?? "missing";
}

export function customerRevision(categories: string[], articles: Array<{ id: string; title: string; visitCount: number }>): string {
  return `${categories.join("\n")}\n${articles.map((article) => `${article.id}:${article.visitCount}:${article.title}`).join("\n")}`;
}
