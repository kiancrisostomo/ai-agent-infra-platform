# Quickstart Guide

Get your first AI agent running with Kairox in under 5 minutes.

## 1. Get Your API Key

Sign up at [console.kairox.com](https://console.kairox.com) and create an API key from **Settings → API Keys**.

Your key will look like `kx_live_a3b8c9d2e4f6...`. Save it — you'll only see it once.

## 2. Install the SDK

**TypeScript / JavaScript**
```bash
npm install @kairox/sdk
# or
pnpm add @kairox/sdk
```

**Python**
```bash
pip install kairox
# or
uv add kairox
```

## 3. Create Your First Agent

An agent is a configured AI persona with a model, tools, and memory settings.

**TypeScript**
```typescript
import Kairox from '@kairox/sdk';

const kairox = new Kairox({ apiKey: process.env.KAIROX_API_KEY! });

const agent = await kairox.agents.create({
  name: 'research-assistant',
  model: 'anthropic/claude-sonnet-4',
  systemPrompt: 'You are a helpful research assistant. Be concise and cite sources.',
  tools: ['web_search'],
  memory: { episodic: true },
});

console.log(`Created agent: ${agent.id}`);
```

**Python**
```python
import os
from kairox import Kairox

kx = Kairox(api_key=os.environ["KAIROX_API_KEY"])

agent = kx.agents.create(
    name="research-assistant",
    model="anthropic/claude-sonnet-4",
    system_prompt="You are a helpful research assistant. Be concise and cite sources.",
    tools=["web_search"],
    memory={"episodic": True},
)

print(f"Created agent: {agent.id}")
```

## 4. Run a Session

A session is a single agent run — send input, get results.

**TypeScript — Simple (blocking)**
```typescript
const result = await kairox.sessions.run({
  agentId: agent.id,
  input: { message: 'What are the latest trends in AI agent frameworks?' },
});

console.log(result.output?.message);
console.log(`Tokens: ${result.token_usage.total_tokens}`);
console.log(`Cost: $${result.token_usage.cost_usd.toFixed(4)}`);
```

**Python — Simple (blocking)**
```python
result = kx.sessions.run(
    agent_id=agent.id,
    input={"message": "What are the latest trends in AI agent frameworks?"},
)

print(result.output["message"])
print(f"Tokens: {result.token_usage.total_tokens}")
print(f"Cost: ${result.token_usage.cost_usd:.4f}")
```

## 5. Stream Results in Real-Time

For a better user experience, stream execution events as they happen.

**TypeScript**
```typescript
const session = await kairox.sessions.create({
  agentId: agent.id,
  input: { message: 'Compare React, Vue, and Svelte for a new project' },
});

for await (const event of kairox.sessions.stream(session.id)) {
  switch (event.type) {
    case 'thinking':
      process.stdout.write('💭 ');
      break;
    case 'tool_call':
      console.log(`🔧 Using ${event.tool}...`);
      break;
    case 'tool_result':
      console.log(`✅ ${event.tool} completed (${event.duration_ms}ms)`);
      break;
    case 'message':
      process.stdout.write(event.content);
      break;
    case 'done':
      console.log(`\n\n📊 ${event.total_steps} steps, $${event.usage.cost_usd.toFixed(4)}`);
      break;
  }
}
```

**Python**
```python
session = kx.sessions.create(
    agent_id=agent.id,
    input={"message": "Compare React, Vue, and Svelte for a new project"},
)

for event in kx.sessions.stream(session.id):
    match event["type"]:
        case "thinking":
            print("💭 ", end="")
        case "tool_call":
            print(f"🔧 Using {event['tool']}...")
        case "message":
            print(event["content"], end="")
        case "done":
            print(f"\n\n📊 {event['total_steps']} steps, ${event['usage']['cost_usd']:.4f}")
```

## 6. Add Memory to Your Agent

Agents with memory remember past interactions and get better over time.

**TypeScript**
```typescript
// Import knowledge into the agent's semantic memory
await kairox.memory.create(agent.id, {
  tier: 'semantic',
  namespace: 'product-docs',
  content: {
    text: 'Our refund policy allows returns within 30 days of purchase.',
    source: 'internal-wiki',
  },
  importance: 0.9,
});

// The agent can now search its memory during sessions
const result = await kairox.sessions.run({
  agentId: agent.id,
  input: { message: 'What is our refund policy?' },
});
// Agent will use semantic memory to answer accurately

// Search memory directly
const results = await kairox.memory.search(agent.id, {
  query: 'refund policy',
  tier: 'semantic',
  limit: 5,
});

for (const { entry, score } of results.results) {
  console.log(`[${score.toFixed(2)}] ${JSON.stringify(entry.content)}`);
}
```

## 7. View Traces in the Console

Every session produces a detailed execution trace. View them at:

**[console.kairox.com/traces](https://console.kairox.com/traces)**

Or fetch traces programmatically:

```typescript
const steps = await kairox.sessions.steps(session.id);

for (const step of steps.data) {
  console.log(`[${step.sequence_num}] ${step.type} — ${step.duration_ms}ms`);
  if (step.type === 'tool_call') {
    console.log(`    Tool: ${JSON.stringify(step.input)}`);
  }
  if (step.token_usage) {
    console.log(`    Tokens: ${step.token_usage.total_tokens}`);
  }
}
```

## Next Steps

| Topic | Description |
|-------|-------------|
| [Tools](https://docs.kairox.com/guides/tools) | Register custom tools or browse the marketplace |
| [Workflows](https://docs.kairox.com/guides/workflows) | Orchestrate multi-agent workflows |
| [Memory Deep Dive](https://docs.kairox.com/guides/memory) | Understand the four-tier memory system |
| [Guardrails](https://docs.kairox.com/guides/guardrails) | Set cost limits, content filters, and loop detection |
| [API Reference](https://docs.kairox.com/api) | Complete API documentation |

## Need Help?

- **Discord**: [discord.gg/kairox](https://discord.gg/kairox)
- **GitHub Issues**: [github.com/kairox/kairox](https://github.com/kairox/kairox/issues)
- **Email**: support@kairox.com
