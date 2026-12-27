---
'@mastra/core': patch
---

Fixed resume with invalid `resumeData` on a step inside a nested workflow. It now rejects and the run stays suspended, instead of failing permanently.
