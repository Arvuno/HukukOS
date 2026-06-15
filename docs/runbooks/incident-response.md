# Incident Response Runbook

## Triage

1. Confirm which service is degraded: `web`, `api`, `worker`, `mcp-server`, `postgres`, or `redis`.
2. Check health endpoints and recent logs.
3. Check `/metrics` for request volume, error spikes, and queue failures.
4. Decide whether the issue is:
   - deploy regression
   - infrastructure outage
   - queue backlog
   - source sync / retrieval data issue
   - database corruption or data loss

## Immediate containment

- roll back the most recent deploy if the issue started after rollout
- pause queue producers if workers are corrupting artifacts
- rotate MCP tokens if compromise is suspected
- restrict public ingress if abuse or credential leakage is suspected

## Source reindex runbook

Use this when retrieval quality regresses because source material changed or indexing drifted.

1. Identify the affected source IDs.
2. Trigger source sync for each source:

```bash
curl -X POST \
  -H "Authorization: Bearer placeholder.jwt.token" \
  -H "x-user-id: 00000000-0000-4000-8000-000000000001" \
  -H "x-user-role: admin" \
  -H "x-user-email: ops@example.com" \
  http://127.0.0.1:8132/v1/sources/<source-id>/sync
```

3. Watch source sync logs and retrieval logs for failures.
4. Re-run a known retrieval canary against the affected matter or query.
5. If the new index is worse, restore the previous dataset or connector config and re-run sync.

## Post-incident

- capture timeline, impact, root cause, and remediation
- add or update alerts if the issue was detected manually
- update the relevant runbook if the recovery path was unclear
