<![CDATA[<div align="center">

```
 ██╗  ██╗ █████╗ ██╗██████╗  ██████╗ ██╗  ██╗
 ██║ ██╔╝██╔══██╗██║██╔══██╗██╔═══██╗╚██╗██╔╝
 █████╔╝ ███████║██║██████╔╝██║   ██║ ╚███╔╝
 ██╔═██╗ ██╔══██║██║██╔══██╗██║   ██║ ██╔██╗
 ██║  ██╗██║  ██║██║██║  ██║╚██████╔╝██╔╝ ██╗
 ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝╚═╝  ╚═╝ ╚═════╝ ╚═╝  ╚═╝
```

**The infrastructure platform for production AI agents.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![API Status](https://img.shields.io/badge/API-v1-green.svg)](https://docs.kairox.com)
[![Go Version](https://img.shields.io/badge/Go-1.23-00ADD8.svg)](https://go.dev)

[Website](https://kairox.com) · [Documentation](https://docs.kairox.com) · [API Reference](https://docs.kairox.com/api) · [Discord](https://discord.gg/kairox)

</div>

---

## What is Kairox?

Kairox is a managed infrastructure platform that provides the complete runtime, memory, orchestration, tooling, and observability stack needed to build, deploy, and scale production AI agents.

**You bring your agents and models. We make them production-ready.**

```
 Your Application
       │
       ▼
┌─────────────┐
│   KAIROX    │  ← Runtime · Memory · Tools · Orchestration · Observability
└─────────────┘
       │
       ▼
 LLM Providers
 (OpenAI, Anthropic, Google, etc.)
```

## Key Features

| Feature | Description |
|---------|-------------|
| **⚡ Agent Runtime** | Durable execution engine with checkpointing, suspend/resume, and automatic retries. Agents that run for hours without losing state. |
| **🧠 Tiered Memory** | Four-tier memory system — Working, Episodic, Semantic, Procedural — with automatic consolidation and vector search. |
| **🔧 Tool Framework** | Register custom tools, use the marketplace, or connect MCP-compatible servers. Schema validation, sandboxed execution. |
| **🎭 Orchestration** | Multi-agent workflows with sequential, parallel, router, and human-in-the-loop patterns. Powered by durable execution. |
| **📊 Observability** | Full execution traces, token/cost tracking, quality metrics, anomaly detection, and real-time alerting. |
| **🔐 Enterprise Security** | SOC 2, GDPR, tenant isolation, encryption at rest/transit, RBAC, SSO/OIDC, customer-managed keys. |

## Quickstart

### Install the SDK

```bash
npm install @kairox/sdk
```

### Create and run an agent

```typescript
import Kairox from '@kairox/sdk';

const kairox = new Kairox({ apiKey: 'kx_live_...' });

// Create an agent
const agent = await kairox.agents.create({
  name: 'research-assistant',
  model: 'anthropic/claude-sonnet-4',
  systemPrompt: 'You are a helpful research assistant.',
  tools: ['web_search', 'document_reader'],
  memory: { episodic: true },
});

// Run a session and stream results
const session = await kairox.sessions.create({
  agentId: agent.id,
  input: { message: 'Research AI agent infrastructure trends' },
});

for await (const event of session.stream()) {
  if (event.type === 'message') {
    console.log(event.content);
  }
}
```

```python
from kairox import Kairox

kx = Kairox(api_key="kx_live_...")

agent = kx.agents.create(
    name="data-analyst",
    model="openai/gpt-4o",
    tools=["sql_query", "chart_generator"],
)

result = kx.sessions.run(
    agent_id=agent.id,
    input={"message": "Analyze Q3 revenue trends"},
)
print(result.output)
print(f"Cost: ${result.usage.cost:.4f}")
```

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         API GATEWAY                              │
│     (Rate Limiting · Auth · Routing · Request Validation)        │
├──────────┬──────────┬───────────┬───────────┬───────────────────┤
│  Agent   │ Memory   │   Tool    │  Orchestr │   Observability   │
│ Runtime  │ Service  │  Service  │  Service  │     Service       │
├──────────┴──────────┴───────────┴───────────┴───────────────────┤
│                     EVENT BUS (Kafka/Redpanda)                   │
├─────────────────────────────────────────────────────────────────┤
│  PostgreSQL │ DragonflyDB │ Qdrant │ ClickHouse │ S3            │
└─────────────────────────────────────────────────────────────────┘
```

## Project Structure

```
kairox/
├── apps/           # API gateway, console dashboard, docs site
├── services/       # Core microservices (Go)
├── packages/       # SDKs (TypeScript, Python, Go), CLI, protobuf
├── infra/          # Pulumi IaC, Kubernetes manifests, Docker
├── tools/          # Scripts, generators, DB migrations
├── docs/           # Architecture decisions, guides, runbooks
└── tests/          # Integration, load, and e2e tests
```

## Documentation

- [Architecture Overview](docs/architecture/overview.md)
- [Developer Quickstart](docs/guides/quickstart.md)
- [API Reference](docs/api-reference/openapi.yaml)
- [Architecture Decision Records](docs/architecture/)

## SDKs

| Language | Package | Status |
|----------|---------|--------|
| TypeScript | `@kairox/sdk` | Alpha |
| Python | `kairox` | Alpha |
| Go | `github.com/kairox/kairox-go` | Planned |
| CLI | `@kairox/cli` | Planned |

## Contributing

We welcome contributions. Please see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## License

MIT — see [LICENSE](LICENSE) for details.
]]>
