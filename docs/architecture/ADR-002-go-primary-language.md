# ADR-002: Go as Primary Backend Language

**Date**: 2026-07-15
**Status**: Accepted
**Authors**: CTO / Principal Architect

## Context

Choosing a primary backend language is one of the most consequential technical decisions for a startup. It affects hiring, development velocity, performance, operational characteristics, and the ecosystem of libraries available.

Kairox's backend requirements:

- **High concurrency**: Thousands of simultaneous agent sessions, each making multiple async I/O calls (LLM APIs, databases, tool endpoints)
- **Low latency**: API gateway and session streaming need sub-10ms overhead
- **Small binaries**: Container images should be small for fast deployments
- **Fast startup**: Serverless-friendly, quick pod spin-up in Kubernetes
- **Strong typing**: Catch bugs at compile time in infrastructure code
- **Mature ecosystem**: Production-grade libraries for gRPC, HTTP, database drivers, observability
- **Hiring pool**: Ability to recruit strong backend engineers

## Decision

**Go** as the primary language for all backend services, with **Rust** introduced selectively in Phase 3 for performance-critical subsystems (sandbox runtime, embedding pipeline).

## Alternatives Considered

### Rust (Full)

| Dimension | Assessment |
|-----------|------------|
| Performance | ★★★★★ Best-in-class |
| Concurrency | ★★★★☆ Tokio is excellent but more complex |
| Development velocity | ★★☆☆☆ Borrow checker, longer compile times |
| Hiring | ★★☆☆☆ Smaller talent pool, higher salaries |
| Ecosystem | ★★★☆☆ Growing but not as mature for web services |
| Binary size | ★★★★★ Very small |
| Startup time | ★★★★★ Near-instant |

**Verdict**: Superior performance, but development velocity and hiring difficulty are deal-breakers for an early-stage startup. We'll use Rust surgically for hot paths.

### Java / Kotlin (Spring Boot / Ktor)

| Dimension | Assessment |
|-----------|------------|
| Performance | ★★★☆☆ Good but JVM overhead |
| Concurrency | ★★★★☆ Virtual threads (Project Loom) are excellent |
| Development velocity | ★★★★☆ Mature frameworks, good tooling |
| Hiring | ★★★★★ Largest talent pool |
| Ecosystem | ★★★★★ Most mature |
| Binary size | ★★☆☆☆ JVM is heavy (~200MB base) |
| Startup time | ★★☆☆☆ Slow cold starts (mitigated by GraalVM) |

**Verdict**: JVM memory overhead and container size are significant drawbacks for a microservices/K8s architecture. Would work, but Go is better suited.

### TypeScript (Node.js / Bun)

| Dimension | Assessment |
|-----------|------------|
| Performance | ★★☆☆☆ Single-threaded, V8 overhead |
| Concurrency | ★★★☆☆ Event loop handles I/O well, but CPU-bound work blocks |
| Development velocity | ★★★★★ Fastest iteration, shared code with frontend |
| Hiring | ★★★★★ Huge talent pool |
| Ecosystem | ★★★★★ npm is massive |
| Binary size | ★★★☆☆ Node.js runtime is ~100MB |
| Startup time | ★★★★☆ Fast |

**Verdict**: Excellent for prototyping and frontend, but performance ceiling is too low for infrastructure services handling thousands of concurrent agent sessions.

### Go ✅

| Dimension | Assessment |
|-----------|------------|
| Performance | ★★★★☆ Excellent for networked services |
| Concurrency | ★★★★★ Goroutines are best-in-class for I/O concurrency |
| Development velocity | ★★★★☆ Simple language, fast compilation |
| Hiring | ★★★★☆ Strong infrastructure engineering talent pool |
| Ecosystem | ★★★★☆ Excellent for infrastructure (K8s, Docker, Temporal all in Go) |
| Binary size | ★★★★★ Single static binary, ~10-20MB |
| Startup time | ★★★★★ Near-instant |

## Consequences

### Positive
- **Goroutines**: Handle 100K+ concurrent agent sessions with minimal memory overhead
- **Compilation speed**: Sub-10s builds, tight feedback loop
- **Deployment simplicity**: Single static binary, tiny distroless container (~15MB)
- **Infrastructure ecosystem**: K8s client, Temporal SDK, gRPC, OpenTelemetry — all first-class Go support
- **Operational simplicity**: No runtime (JVM, V8) to tune, predictable memory usage, excellent profiling (pprof)
- **Hiring**: Infrastructure engineers often prefer Go; Kubernetes/cloud-native ecosystem is Go-native

### Negative
- **Generics limitations**: Go generics (since 1.18) are less powerful than Rust/Java
- **Error handling verbosity**: `if err != nil` pattern is verbose but explicit
- **No sum types / enums**: Pattern matching less ergonomic than Rust
- **Slower than Rust**: For CPU-intensive work (embedding computation, sandbox), Go is 2-5x slower

### Mitigations
- **Rust for hot paths**: Introduce Rust via FFI or separate services for sandbox runtime and embedding pipeline in Phase 3
- **Code generation**: Use `go generate` to reduce boilerplate
- **Linting**: Strict golangci-lint config to catch common issues

## Language Distribution Target

| Component | Language | Rationale |
|-----------|----------|-----------|
| All backend services | Go | Primary language |
| Sandbox runtime | Rust (Phase 3) | Security-critical, performance-critical |
| Embedding pipeline | Rust (Phase 3) | CPU-intensive vector operations |
| API Gateway | Go + Envoy (C++) | Envoy for L7 proxy, Go for business logic |
| Console dashboard | TypeScript (Next.js) | Frontend standard |
| SDKs | TypeScript, Python, Go | Match customer languages |
| CLI | Go | Single binary distribution |
| Infrastructure | TypeScript (Pulumi) | Pulumi's best support |

## References

- [Why Discord moved from Go to Rust](https://discord.com/blog/why-discord-is-switching-from-go-to-rust) — We learn from their GC latency issues and plan Rust for similar hot paths
- [Uber's Go monorepo](https://www.uber.com/blog/go-monorepo/) — Validation that Go scales for large engineering orgs
- [Temporal SDK for Go](https://docs.temporal.io/develop/go/) — First-class support for our durable execution engine
