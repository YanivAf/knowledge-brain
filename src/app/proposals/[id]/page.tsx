import Link from "next/link";
import { notFound } from "next/navigation";
import { readConfig } from "../../../config";
import { getArticleStore } from "../../../store/runtime";
import { decideProposal } from "./actions";

export const dynamic = "force-dynamic";

export default async function ProposalPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const config = readConfig();
  if (config.mode !== "admin") {
    notFound();
  }
  const { id } = await params;
  const proposal = getArticleStore().getProposal(id);
  if (!proposal) {
    notFound();
  }
  const { error } = await searchParams;
  const outdated = proposal.articleId !== null && proposal.baseVersionId !== proposal.currentVersionId;
  const before = proposal.action === "new" ? null : proposal.currentBody;
  const after = proposal.action === "archive" ? null : proposal.proposedBody;
  return (
    <>
      <p><Link href="/proposals">Review queue</Link></p>
      <h1>{proposal.action}: {proposal.title || proposal.articleId}</h1>
      <p>Triggered by {proposal.productChangeId}. {proposal.why}</p>
      {outdated ? <p className="notice">This proposal is outdated. The article changed after it was drafted. Accepting it will not overwrite the newer version.</p> : null}
      {error === "conflict" ? <p className="notice">Nothing was written. The article is no longer the version this proposal used.</p> : null}
      {error === "already_decided" ? <p className="notice">This proposal was already decided.</p> : null}
      <h2>Before</h2>
      {before ? <pre>{before}</pre> : <p>No earlier article.</p>}
      <h2>After</h2>
      {after ? <pre>{after}</pre> : <p>No replacement text.</p>}
      {outdated ? null : (
        <>
          <form action={decideProposal}>
            <input type="hidden" name="proposalId" value={proposal.id} />
            <input type="hidden" name="decision" value="accept" />
            <label htmlFor="accept-reason">Reason, optional</label>
            <input id="accept-reason" name="reason" />
            <button type="submit">Accept</button>
          </form>
          <form action={decideProposal}>
            <input type="hidden" name="proposalId" value={proposal.id} />
            <input type="hidden" name="decision" value="edit_and_accept" />
            <label htmlFor="body">Edit, then accept</label>
            <textarea id="body" name="body" rows={12} defaultValue={proposal.proposedBody} maxLength={config.maxInputChars} />
            <label htmlFor="edit-reason">Reason, optional</label>
            <input id="edit-reason" name="reason" />
            <button type="submit">Edit and accept</button>
          </form>
        </>
      )}
      <form action={decideProposal}>
        <input type="hidden" name="proposalId" value={proposal.id} />
        <input type="hidden" name="decision" value="reject" />
        <label htmlFor="reject-reason">Reason for rejecting, optional</label>
        <input id="reject-reason" name="reason" />
        <button type="submit">Reject</button>
      </form>
    </>
  );
}
