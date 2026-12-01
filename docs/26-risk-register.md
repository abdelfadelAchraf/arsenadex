# Risk register

| Risk | Likelihood / impact | Prevention and mitigation | Fallback | Owner |
| --- | --- | --- | --- | --- |
| Realtime response latency | M/H | Use short turns and measure in venue | Type | A |
| Internet disruption | M/H | Rehearse on event network and hotspot | Local demo | A/E |
| Audio/board drift | M/H | Commit before speech, instrument interruption | Single-step text | A/B |
| Handwriting ambiguity | H/H | One equation crop and learner confirmation | Typed step | D |
| Hallucinated math | M/H | Exact checks, bounded prompts and supported domain | Clarify | D |
| Stale async work | M/H | Revision and generation checks | Retry latest step | B/D |
| SDK incompatibility | M/H | Pin versions and live-test early | Text and board | A |
| Microphone denied | M/M | Confirm HTTPS and permissions before demo | Typed dialogue | A/C |
| Excessive usage | M/H | Protected access and configured usage budget | Disable live access | A/E |
| Graph rendering limits | M/M | Verify supported finite polynomial bounds | Featured parabola | B |
| Merge conflicts | M/M | Agree on schemas and assign feature ownership | Resolve before integration | All |
| Time constraints | H/H | Protect P0 and rehearse early | Cut P1 | All |
| French/Darija pronunciation | M/M | Native-speaker rehearsal | English or text | A/C |
