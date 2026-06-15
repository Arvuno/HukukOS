# HukukOS MCP — Agent Usage Examples

This file shows how an MCP-compatible agent (Claude Desktop, an IDE
plugin, or a custom agent) drives a HukukOS matter through the
MCP server. The shapes shown are the wire format that comes back
from `client.callTool({ name, arguments })`.

## 1. Citizen intake — end-to-end

```text
User: "I was unfairly dismissed from my job last month."

Agent:
  1. hukukos_create_matter({ title: "Isten cikarilma - Temmuz 2026" })
     → { ok: true, data: { id: "m-uuid", status: "intake", createdAt: "..." }, confidence: 1 }
  2. hukukos_classify_issue({ matterId: "m-uuid" })
     → { ok: true, data: { runId: "r1", status: "completed", output: { domain: "is_hukuku", authorityLevel: "yargisal" } }, confidence: 0.7, warnings: [] }
  3. hukukos_extract_facts({ matterId: "m-uuid" })
     → { ok: true, data: { runId: "r2", output: { parties: ["isci", "isveren"], dates: ["2026-05-15"], amounts: [] } }, confidence: 0.6 }
  4. hukukos_generate_missing_questions({ matterId: "m-uuid" })
     → { ok: true, data: { output: { questions: [
         { id: "q1", question: "Toplu sözleşmeniz var mı?", blocking: false },
         { id: "q2", question: "İhbar süresi doldu mu?", blocking: true }
       ]}}, confidence: 0.6 }
  5. Agent asks the user the questions, then:
  6. hukukos_update_matter({ id: "m-uuid", structuredDslJson: { ... }, status: "drafted" })
  7. hukukos_generate_petition_draft({ matterId: "m-uuid", title: "Is Davasi Dilekcesi" })
     → { ok: true, data: { id: "d-uuid", bodyJson: {...} }, confidence: 0.7 }
  8. hukukos_validate_draft({ matterId: "m-uuid", documentId: "d-uuid" })
     → { ok: true, data: { passed: true, warnings: [], errors: [] }, confidence: 0.8 }
  9. hukukos_export_document({ documentId: "d-uuid", format: "docx" })
     → { ok: true, data: { dataBase64: "...", sizeBytes: 21314 }, warnings: ["The returned payload is base64-encoded..."] }
```

The agent then writes the decoded bytes to disk and tells the user.

## 2. Lawyer review

```text
Lawyer: "Review the draft and flag anything missing."

Agent:
  1. hukukos_get_matter({ id: "m-uuid" })
     → { ok: true, data: { id: "m-uuid", status: "drafted", ... }, confidence: 1 }
  2. hukukos_validate_draft({ matterId: "m-uuid", documentId: "d-uuid" })
     → { ok: true, data: { passed: false, warnings: ["delil zinciri eksik"], errors: [{ code: "MISSING_EVIDENCE" }] }, confidence: 0.7 }
  3. Agent discusses the warnings with the lawyer, then:
  4. hukukos_lawyer_review_notes({ matterId: "m-uuid", documentId: "d-uuid", decision: "request_changes", notes: "Delil listesi eksik, ekleyiniz." })
     → { ok: true, data: { runId: "r5", runStatus: "completed", decision: "request_changes" }, confidence: 1 }
```

## 3. Precedent research

```text
User: "Are there Yargitay decisions on TBK 11?"

Agent:
  1. hukukos_search_precedents({ matterId: "m-uuid", query: "TBK 11 sözleşme serbestisi", courtLevel: "supreme", limit: 5 })
     → { ok: true, data: { passages: [
         { sourceId: "YARG-2023-1234", title: "Yarg. 3. HD 2023/1234", quote: "...", score: 0.91 }
       ]}, confidence: 0.6,
       warnings: ["Requested courtLevel=\"supreme\" is recorded but not enforced by the retriever."] }
  2. For each passage, hukukos_explain_sources({ sourceId: "YARG-2023-1234" })
     → { ok: true, data: { explanation: { summary: "Yarg. 3. HD 2023/1234 is a supreme_court source..." } }, confidence: 0.3,
       warnings: ["Explanation is metadata-only and is NOT an LLM-grounded legal interpretation."] }
  3. hukukos_lawyer_review_notes({ matterId: "m-uuid", decision: "note", notes: "Benzer karar: Yarg. 3. HD 2023/1234." })
```

## 4. Using prompts

The 5 prompts are static templates. The agent calls them via
`client.getPrompt({ name, arguments })`. The rendered message
instructs the agent which tools to call in which order.

```text
User: "I need a petition for my unfair dismissal case."

Agent calls getPrompt("petition_drafting_prompt", {
  matterId: "m-uuid",
  documentType: "dilekce",
  title: "İş Davası Dilekçesi"
})
→ {
    description: "Petition drafting — create, validate, iterate.",
    messages: [
      { role: "user", content: { type: "text", text: "Aşağıdaki görev için yapılandırılmış..." } }
    ]
  }
```

The agent then follows the instruction embedded in the prompt,
calling `hukukos_retrieve_for_matter`, `hukukos_generate_petition_draft`, etc.

## 5. Reading a resource

```text
Agent calls readResource({ uri: "hukukos://matters/m-uuid" })
→ {
    contents: [
      { uri: "hukukos://matters/m-uuid", mimeType: "application/json", text: "{...full matter JSON...}" }
    ]
  }
```

The 4 supported URI templates:

- `hukukos://matters/:id`
- `hukukos://documents/:id`
- `hukukos://sources/:id`
- `hukukos://templates/:id`

Unsupported URIs return a JSON `{"error": "Unsupported URI scheme: ..."}` resource.

## 6. Error handling

The agent should always inspect `result.isError` and the parsed
`error.code`. Examples:

```javascript
const r = await client.callTool({ name: 'hukukos_get_matter', arguments: { id: 'm-uuid' } });
const parsed = JSON.parse(r.content[0].text);
if (!parsed.ok) {
  switch (parsed.error.code) {
    case 'NOT_FOUND':        // matter doesn't exist
    case 'UNAUTHORIZED':     // token expired — re-mint
    case 'FORBIDDEN':        // token's allowedTools excludes this
    case 'RATE_LIMITED':     // wait for parsed.error.resetAt, then retry
    case 'UPSTREAM_UNAVAILABLE':  // API is down — back off
    case 'TIMEOUT':          // re-call with the same args
    case 'NOT_IMPLEMENTED':  // the tool is not wired to a workflow yet
  }
}
```

## 7. Using the dev HTTP surface

For local debugging without a full MCP host:

```bash
# List all tools with their JSON-Schema
curl -s http://localhost:8133/tools | jq

# Call a tool
curl -s -X POST http://localhost:8133/tools/hukukos_search_legislation \
  -H 'content-type: application/json' \
  -d '{"matterId":"m-uuid","query":"sözleşme serbestisi"}' | jq
```

This is the fastest feedback loop during development.
