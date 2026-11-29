# Answers

The system behavior is in [the system spec](knowledge-brain.md). This page is only answering.

## Behavior

```mermaid
flowchart TD
  ask[Support question] --> limit{Within the rate limit?}
  limit -->|No| refuse[Refuse the question]
  limit -->|Yes| search[Search latest approved sections]
  search --> found{Any section?}
  found -->|No| detail{Asks for more detail?}
  detail -->|Yes| more[Ask for detail]
  detail -->|No| scoped{Category still chosen?}
  scoped -->|Yes| widen[Offer other categories]
  scoped -->|No| gap[Store a knowledge gap]
  found -->|Yes| model[One model call]
  model --> check{Quotes accepted?}
  check -->|Yes| answer[Cited answer]
  check -->|No| scoped
```

- Every support question is answered by this path. There is no second path that calls the model on its own.
- A signed-in customer can send at most 20 questions per minute on this path. A later question in that minute is refused and the model is not called. The limit is per username on this process. Admin proposal drafts are not limited this way.
- The answer uses only sections of the latest approved version, and it cites those articles.
- When no section is retrieved and the question is more than one word, the question is declined, a knowledge gap is stored, and the generator is not called.
- When no section is retrieved and the question is a single word, nothing is stored and the generator is not called. The chat asks for more detail.
- When every searchable word is a stop word, nothing is retrieved, nothing is stored, and the generator is not called. The chat asks for more detail.
- A draft that the check does not accept is discarded. The asker sees the knowledge gap, not the draft.
- The chat shows a loading state while the server action runs. The answer text appears only after the quote check has accepted it.
- The model cannot publish, cannot read a proposal, and cannot search again while drafting.
- The first message can be answered by choosing an existing article category, by typing that category name in any capitalization, or by asking a support question directly. Choosing or typing a category does not call the model. The reply is: Got it, what is your specific question regarding {selected category}? The support question that follows is searched only in articles of that category.
- While a category is chosen, a later support question stays in that category until the asker clears it by searching all categories. When the outcome would be a decline and a category is still chosen, the chat names the category, offers the category choices again, and does not store a knowledge gap yet. Choosing another category re-asks the same question in that category. Typing a category name does the same. Any other reply clears the category filter and searches all categories with the text the asker sent. When the widened search still declines, the knowledge gap is stored and the asker sees the decline.
- An answer that cites an article counts as one visit of that article. The same article cited more than once in one answer is still one visit. Beside the chat, the ten most visited articles are shown, each linking to its help-center url. An archived article is left off that list until it is restored.

## Edges

- A quote that is not in a retrieved section, or an article id that was not retrieved, is a failed check. The result is a knowledge gap unless a category is chosen and widening is still allowed.
- Recording the same unanswered question again while that gap is still open does not store a second gap.
- The evaluation script turns category widening off so a decline in a chosen category is recorded on the first try.
- A question the articles do support is answered. Declining that question is a failed outcome in the evaluation.
