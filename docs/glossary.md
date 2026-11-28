# Glossary

Use these words in the specs, the designs, and later in the code and the interface. The meaning is the assignment’s, or the meaning recorded in [the system spec](specs/knowledge-brain.md).

## Knowledge base

The set of help-center articles about TaskFlow. The provided file is the starting state.

Do not call it a corpus, a wiki, or a vector store.

## Article

One help-center article: an id, title, category, tags, url, and body in Markdown.

Do not call it a document, a page, or a file.

## Article version

One stored body of an article after a change, with the category and tags saved at that publish. Every edit creates a new article version. Older versions stay.

Do not call it a revision, a snapshot, or a draft.

## Latest approved version

The article version answers and new proposals are allowed to use. Accepting a proposal or saving a manual edit makes that text the latest approved version immediately.

“Live” means this version. Do not keep a second copy called the published article.

## Section

One heading-bounded part of an approved article version: a heading and its text under that heading. Sections are indexed for search in FTS5; each index row also carries the article title, category, and tags. An answer may use only sections of the latest approved version, and may quote only section text.

Do not call it a chunk, a passage, or a snippet.

## Product change

A change to TaskFlow that should be reflected in the knowledge base. It arrives from the changelog file or as free text. The file’s change types are update, new feature, and deprecation.

Do not call it a release, a ticket, or an event.

## Proposal

A full article change for one product change, including every suggestion for that article. It is a new article, an update, or a delete or archive. It records why, and which product change triggered it. One product change can have several proposals.

While it is waiting, the review queue shows it as open. Do not use draft to mean an article version. Do not call a proposal a suggestion, a patch, or a diff.

## Suggestion

One of several article changes scoped under the same proposal. The diff on that proposal shows each suggestion.

Do not call a product change a suggestion, and do not call a proposal a suggestion.

## Outdated

A proposal whose article changed after the proposal was drafted. It must be shown as outdated. Accepting it must not overwrite the newer version.

Do not call it stale as a second status, or silently merge it.

## Review decision

An accept, an edit and accept, or a reject of a proposal, with the optional reason, and the text the reviewer kept when they edited.

Do not call it a rating, a satisfaction score, or CSAT.

## Learning

Using past review decisions so a later, similar product change produces a better proposal.

Do not use learning to mean a fine-tune, a satisfaction score, or an automatic edit to an article.

## Signal

What the next proposal is told about one change type and one proposal kind. None means there is nothing to say. Information is a count the model may read. Propose and do not propose are instructions. When a change type has both, the model proposes the kind the kept and rejected counts make more probable. The calculated signal comes from the review counts. An adjusted signal is one a person set, and it is the one that is enforced.

Do not call it a pin, a rule, or a fine-tune.

## Knowledge gap

The record written when a support question cannot be answered from the latest approved version, and the question is more than one word. The text of that record is the gap. A single word that retrieves no section is not a knowledge gap. The chat asks what knowledge could not be retrieved. Any other unanswered support question is declined. A gap starts open. Acknowledged means someone is handling it. Resolved means the handling is done, or it is not needed.

Do not call the gap text a question. Do not call it a hallucination, a refusal code, or an error.

## Kind

The classification of a knowledge gap. No section and a decline after sections were found are stored as the same kind, missing knowledge. User frustration and a sensitive ask are not kinds yet.

Do not call the kind a gap, a status, or a handling.

## Support question

A question answered from the knowledge base, or declined with a knowledge gap.

Do not call it a ticket or a chat. It is not stored as an account.

## Visit

An article is visited when an answer cites it. The ten articles visited most often are listed beside the support chat, each linking to that article’s help-center url. An archived article is left off that list until it is restored.

Do not call it a click, a page view, or a popularity score.

## Enablement

The people who write and maintain the articles, and who review proposals.

In the interface they are Admin. A person enters a unique username on the admin app. That username cannot be used on the customer app.

## Customer

The interface name for support, the person who asks a support question. A person enters a unique username on the customer app. That username cannot be used on the admin app.

Do not use Customer to mean a paid TaskFlow seat.

## Admin

The interface name for enablement. A person with a username entered on the admin app. The database assigns the next integer id.

Do not use Admin to mean a permission check inside one process. The side is the app the username was entered on.

## Mode

Which process is running. Customer mode is a process that only answers support questions. Admin mode is a process for the articles, the editor, the review queue, free-text product changes, and the changelog poll.

Both processes can run at the same time. They share one article store. There is no switch inside the page. A username entered on one process is refused on the other.

## User

A username stored with the next integer id. The username is unique. The app it was entered on is its side, admin or customer. Actions store that id, and the screen shows the username.
