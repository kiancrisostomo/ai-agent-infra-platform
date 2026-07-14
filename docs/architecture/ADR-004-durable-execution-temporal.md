# ADR-004: Durable Execution with Temporal

**Date**: 2026-07-15
**Status**: Accepted
**Authors**: CTO / Principal Architect

## Context

AI agents are fundamentally different from typical web request handlers:

- **Long-running**: A session can run for minutes, hours, or even days
- **Stateful**: Each step depends on previous steps and accumulated context
- **Failure-prone**: External calls (LLM APIs, tools) fail regularly
- **Interruptible**: Agents may need to pause for human input
- **Expensive**: Losing state mid-execution wastes tokens and money

Traditional stateless HTTP services can't handle these requirements. We need **durable execution** — the ability to persist workflow state, survive crashes, resume from checkpoints, and retry failed operations automatically.

## Decision

Use **Temporal** as the durable execution engine. Each agent session is modeled as a Temporal Workflow, and each tool call / LLM call is a Temporal Activity.

```
Agent Session = Temporal Workflow
    ├── LLM Call = Activity (with retry policy)
    ├── Tool Call = Activity (with timeout + retry)
    ├── Memory Read = Activity
    ├── Memory Write = Activity
    ├── Human Input = Signal (pause workflow, wait for signal)
    ├── Checkpoint = automatic (after each activity)
    └── Sub-Agent = Child Workflow
```

### How It Maps

| Agent Concept | Temporal Concept | Behavior |
|---------------|-----------------|----------|
| Session | Workflow | Long-running, durable state |
| Tool call | Activity | Automatic retry, timeout, heartbeat |
| LLM call | Activity | Retry on transient errors (429, 503) |
| Suspend | Timer + Signal | Workflow waits for human input signal |
| Resume | Signal | Delivers human message, workflow continues |
| Cancel | Cancellation | Graceful cleanup |
| Fork (sub-agent) | Child Workflow | Independent lifecycle, parent can await |
| Checkpoint | Built-in | After every activity completion |
| Replay/Debug | Event History | Full deterministic replay |

### Retry Policies

```yaml
llm_call:
  initial_interval: 1s
  backoff_coefficient: 2.0
  maximum_interval: 30s
  maximum_attempts: 5
  non_retryable_errors: [InvalidRequestError, AuthenticationError]

tool_call:
  initial_interval: 500ms
  backoff_coefficient: 2.0
  maximum_interval: 60s
  maximum_attempts: 3
  start_to_close_timeout: 120s
  heartbeat_timeout: 30s

memory_operation:
  initial_interval: 100ms
  maximum_attempts: 3
  start_to_close_timeout: 5s
```

## Alternatives Considered

### Custom Event Sourcing
- Build our own workflow engine using event sourcing patterns
- **Pros**: Full control, no external dependency
- **Cons**: 6-12 months of engineering to reach production quality; replay, visibility, and debugging would all need to be built from scratch
- **Verdict**: Reinventing what Temporal already provides at production quality

### AWS Step Functions
- Managed state machine service
- **Pros**: Zero infrastructure, pay-per-use
- **Cons**: AWS lock-in, limited expressiveness (JSON-based state machines), 25K event history limit, cold start latency
- **Verdict**: Too limited for complex agent workflows

### Inngest
- Modern serverless workflow engine
- **Pros**: Simpler API than Temporal, serverless model
- **Cons**: Less mature, smaller community, limited self-hosting story, not proven at the scale we need
- **Verdict**: Promising but too early for our requirements

## Consequences

### Positive
- **Battle-tested**: Temporal runs at Uber, Stripe, Netflix, HashiCorp scale
- **Crash resilience**: Workflow state survives any crash — pods can restart freely
- **Automatic retries**: LLM and tool call retries with configurable policies
- **Suspend/Resume**: Native support for human-in-the-loop via Signals
- **Replay & Debug**: Full event history enables deterministic replay for debugging
- **Visibility**: Temporal UI provides out-of-the-box workflow inspection
- **Child workflows**: Natural mapping for sub-agent execution
- **Go SDK**: First-class Go support aligns with our language choice

### Negative
- **Operational complexity**: Temporal cluster requires PostgreSQL, needs monitoring
- **Learning curve**: Temporal's deterministic workflow model requires discipline
- **Vendor dependency**: Core execution depends on Temporal
- **History size**: Long-running workflows with many steps may hit history limits (need "continue-as-new" pattern)

### Mitigations
- **Managed Temporal**: Use Temporal Cloud in production (managed service, 99.99% SLA)
- **Self-hosted dev**: Docker Compose setup for local development
- **History limits**: Implement "continue-as-new" for sessions exceeding 10K events
- **Fallback**: For simple, short-lived agents, offer a lightweight "direct execution" mode that bypasses Temporal
- **Abstraction**: Wrap Temporal behind our own `ExecutionEngine` interface — migration path if needed

## References

- [Temporal documentation](https://docs.temporal.io/)
- [How Stripe uses Temporal](https://temporal.io/case-studies/stripe)
- [Temporal vs alternatives](https://temporal.io/compare)
