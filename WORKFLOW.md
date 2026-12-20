# ProjectPilot workflow

How one student message moves through the system. Every box below exists in the code.

```mermaid
flowchart TD
  A[Student sends a WhatsApp message] --> B[Meta POSTs to /webhook]
  B --> C{Signature valid?<br/>X-Hub-Signature-256}
  C -- no --> X[401, nothing happens]
  C -- yes --> D[Reply 200 straight away]
  D --> E{Message id already seen?}
  E -- yes --> Y[Ignore the repeat]
  E -- no --> F[Load this student's saved session]
  F --> G{Where is the student?}
  G -- new or typed menu --> M[Send menu with 3 reply buttons]
  G -- Check my topic --> T[Topic rules: action, group, scope + 2 questions]
  G -- Mock defence --> P[Wait for a pasted paragraph]
  P --> Q[Panel rules pick up to 4 questions from the student's own words]
  Q --> R[Ask one question at a time]
  R --> S[Rule check of the answer, plus optional AI feedback]
  S --> R
  G -- Supervisor notes --> N[add / done / list / clear]
  G -- typed guide --> GU[3 guide buttons, then a numbered list, then one guide]
  G -- typed privacy --> PR[What is kept + link to the privacy note]
  G -- typed delete my data --> DC{Student types yes?}
  DC -- yes --> DEL[Erase the student's record, confirm]
  DC -- anything else --> M
  M --> Z[Save session in MongoDB, send reply through the Graph API]
  T --> Z
  S --> Z
  N --> Z
  GU --> Z
  PR --> Z
```

## Rules the bot follows

- It only replies. It never starts a conversation. Meta's docs say free-form messages can be sent while the 24-hour customer-service window is open, and only approved templates outside it.
- Reply buttons: at most 3, titles up to 20 characters (Meta's limit).
- Meta retries a POST that is not acknowledged, so repeated deliveries are ignored by message id.
- A student's record is removed on "delete my data" + "yes", or 12 months after their last message (a MongoDB TTL index).
- Panel questions come from fixed rules in `docs/js/panel.js`. Guides come from `docs/js/guides.js`. The website uses the same two files. The optional AI step only comments on an answer. It never writes one for the student.
