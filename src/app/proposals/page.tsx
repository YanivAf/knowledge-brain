import Link from "next/link";
import { readConfig } from "../../config";
import { getArticleStore } from "../../store/runtime";

export const dynamic = "force-dynamic";

export default async function ProposalsPage() {
  const config = readConfig();
  if (config.mode !== "admin") {
    return null;
  }
  const proposals = getArticleStore().listWaitingProposals();
  return (
    <>
      <p><Link href="/">Library</Link></p>
      <h1>Review queue</h1>
      {proposals.length === 0 ? (
        <p className="notice">No proposals are waiting. <Link href="/changes">Describe a product change</Link></p>
      ) : (
        proposals.map((proposal) => {
          const outdated = proposal.articleId !== null && proposal.baseVersionId !== proposal.currentVersionId;
          return (
            <article key={proposal.id}>
              <Link href={`/proposals/${proposal.id}`}>{proposal.action}: {proposal.title || proposal.articleId}</Link>
              <div>{proposal.productChangeId}{outdated ? " · outdated" : ""}</div>
            </article>
          );
        })
      )}
    </>
  );
}
