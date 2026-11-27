# Interface

Behavior of each screen stays in its spec. Words are in [the glossary](../glossary.md). The choice of Mantine is proposed in [decision 3](../decisions/0003-use-mantine-for-the-interface.md). Next.js, SQLite, and the draft functions stay in [decision 5](../decisions/0005-async-drafts-and-one-sql-script.md).

## Place in the system

The Next.js pages are the only place a person sees the product. Mantine supplies the shell, the navigation, the tables, the inputs, and the buttons. A page still reads and writes through `ArticleStore`. It does not import Drizzle or a model client.

Customer mode is one chat, with the ten most visited articles beside it. Admin mode is articles, gaps, product changes, review, learning, and the article editor. The header stays visible and names the page.

## Support chat

The opening message asks how to help. Existing article categories are optional answers to that message. Choosing one replies “Got it, what is your specific question regarding {category}?” and the next support question is searched only in that category. Asking a question directly skips that choice. Beside the chat, ten article titles link to their help-center urls. An article moves up that list when an answer cites it. An archived article is left off that list until it is restored.

## Articles

The articles table filters by article id, title, category, and tags. Each column has its own filter. A filter applies when its value changes, after a short pause, so one burst of typing makes one request. The query runs in SQLite and returns those columns only, up to 1,000 rows, which is the size this table is built for. The page states how many rows matched. New article opens a blank article. Question answering still searches section text. That search is not this table.

On an article, the id and the version select stay above the editor. Title and article text take the wider left side. Category and tags are on the right. A version select opens that saved text. Latest version returns to the current article. Only that latest version can be edited. Archive saves a new version whose text says the article is no longer true, and answers stop using it. Restore saves the newest earlier text that is not archived. An older version is read only. Category is one choice. Opening the field lists existing categories, and choosing one replaces the current value. A category that is not in the list can be created from what was typed. Tags stay a list of pills.

## Gaps

Gaps lists the declined gaps. The text column is the gap, and the next column is its kind. A search that found nothing and sections that did not support an answer are stored as one kind, missing knowledge. A single word is not listed. Each row shows when it was asked and a status the reviewer can change to open, acknowledged, or resolved. The status is a segmented control. Open is gray, acknowledged is blue, and resolved is green. The selected segment is filled with that color. Hide resolved leaves resolved gaps off the list. New article opens a blank article. Edit an article opens the articles list. On an article, tags are a Mantine tags field: each tag is its own value, Enter adds one, and a comma splits what was typed. Category is a single searchable choice: another category replaces the current one, and a new category can be created from the typed text.

## Product changes

The product-change table lists what changed in TaskFlow. A column that shows an id is named for that id. The rows are sorted by published date, newest first. Each row shows the plans affected and whether the change was automatic or manual. The stored source already records that: the changelog is automatic, and a change typed on this page is manual. A manual change records the same published date and plans affected as a changelog row. The title opens that product change. The product change itself names the change type with the same words as Learning. Draft is whether a proposal was produced: queued, drafting, failed, saved, or no proposal. It is not the review state of a proposal. The draft column uses those pills. The draft filter is a multi-select of the same pills. The proposals column opens Review proposals for that change when at least one proposal exists.

## Learning

Learning lists every change type and proposal kind. Proposal kind uses the same pills as Review proposals. Kept and rejected are the review counts. The signal is a segmented control. None is gray, information is blue, propose is green, and do not propose is red. The selected segment is filled with that color. Beside the field, a green check and the words system recommendation show while the selected value is the calculated signal. After a different value is selected, a yellow warning and the word recommended name the calculated signal. When a change type has both propose and do not propose, the next proposal uses the kind the kept and rejected counts make more probable. Context is optional text the counts do not show. The next proposal reads it with the signals. It does not replace Propose or Do not propose.

## Review proposals

The table lists proposals, newest stored first. Each column has its own filter, applied when the value changes after a short pause. The state filter starts on Open. A link from a product change leaves that filter empty. Show only open is the same choice: it is on when the state filter is Open, and choosing another state turns it off. A suggestion stays a changed part of one proposal. The column is named Proposal kind. Its value is a pill: green for a new article, blue for an update, and red for an archive. The proposal kind filter and the state filter are multi-selects of those same pills. On the proposal, every suggestion sits in one section, open by default, at the same level as the article text and the notes. The section title includes how many suggestions there are. That section opens and closes as a whole. Adopt is one button. It applies a suggestion when the whole changed block, including a multi-line block, is still together between the unchanged lines around it. After it is used, the button stays off for the rest of the visit. The disabled button explains that the suggestion was already adopted, or that it no longer applies because the article text changed. Save is the only write of the article. After a decision, the article is shown once. Red lines are proposal text that was not kept. Green lines are text the article has after review. The page links to the article version before the proposal and, after a decision, the version after it. Each link opens that version. A new article has no version before it. Those versions are the same when the proposal was rejected. The live version links to the latest article and shows its number. Reviewer notes appear when the reviewer left any.
