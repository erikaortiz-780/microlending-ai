# Chat Feedback Log

Thumbs-down entries from the dashboard chat. Reviewed weekly to update system prompts and CLAUDE.md.

---

## Weekly Review Prompt

Paste this into Claude Code at the start of each review session:

```
Review all feedback entries below and do the following:
1. For each entry describing a wrong field name, wrong object, or bad SOQL — update CLAUDE.md with the correction.
2. For each entry describing a bad response tone, missing context, or wrong business logic — update web/src/lib/systemPrompt.js with the correction.
3. After applying all fixes, delete the entries from feedback.md (keep the header).
List every change you made.

[paste feedback entries here or just say "see feedback.md"]
```

---

## 2026-03-06 08:19 AM
**Feedback:** In Contacts, there's a field called community director. Don't use owner to know who the commuity director of that group is. community director is the same for group as client.
**Response excerpt:** The large "Admin Aware" bucket is likely a system/unassigned owner, so let me pull the top named CD excluding that.**Caro Just manages the most JETA groups among named Community Directors.**

---

**Key Numbers**
- 🥇 Caro Just — 20 JETA groups
- 🥈 Angie Just — 16 JETA groups
- 🥉 Ivonne JUST — 8 J…

