---
'@mastra/core': patch
---

Fixed workflow steps receiving the unvalidated previous output when their `inputSchema` stripped every key. A step now receives the empty object the schema produced, so a step with `inputSchema: z.object({})` no longer sees keys it did not declare. If a step relied on those keys, declare them in its `inputSchema`.
