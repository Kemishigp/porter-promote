# -promote

A small internal-tools dashboard for promoting a service's config from `dev` → `staging` → `prod` on Kubernetes, with guardrails that get stricter at each stage. Built as a portfolio project aimed at [](https://.run/)'s "Platform as a Service" problem space: taking something engineers normally do by hand (or via raw `kubectl`/Helm) and giving it a safe, opinionated, self-service workflow.

## Why this project

's posting emphasizes internal tooling that wraps Kubernetes safely for teams who don't want to think about YAML, and explicitly says "the best implementation is not always the most obvious one." Environment promotion is a good example of that: naively it's "copy the config from A to B," but a real version has to answer questions like *should staging allow the same laxness as dev?* and *what stops someone from promoting an image that was never actually deployed anywhere?* This project encodes those answers as guardrails, not comments.

## What it does

- Tracks a small set of services, each with three environments: `dev`, `staging`, `prod`.
- Lets you deploy a config (image, replicas, CPU/memory requests, env vars) directly to `dev`.
- Lets you promote a service's config forward one stage at a time (`dev`→`staging`, `staging`→`prod`) — never skipping a stage, never going backward.
- Validates every deploy/promotion against guardrails that escalate by environment:
  - Every stage: the image must be pinned to a real tag (`myapp:sha-abc123`), never `latest` or untagged.
  - `staging` and `prod`: CPU and memory requests must be present and in a valid Kubernetes quantity format (`250m`, `256Mi`, etc.) — dev can skip these for fast iteration.
  - `prod` only: at least 2 replicas, so a single node drain or pod restart doesn't take the service down.
- Records provenance on promotion (`lastPromotedFrom`) as a Kubernetes annotation on the Deployment itself (`-promote/promoted-from`), so it's inspectable with plain `kubectl get deploy -o yaml` — not hidden in an app-specific database.

## Architecture

```
backend/
  src/domain/         pure logic: promotion rules, validation, namespace naming — no I/O
  src/k8s/             KubernetesClient interface + two implementations:
                          realClient.ts    -> talks to an actual cluster via @kubernetes/client-node
                          inMemoryClient.ts -> in-memory, zero-setup (used by default and by all tests)
                        deploymentMapper.ts converts between our ServiceConfig and the real
                        Kubernetes apps/v1 Deployment shape
  src/service/         PromotionService: orchestrates domain rules + the K8s client
  src/api/             Express routes
frontend/
  src/                 React + TypeScript + styled-components dashboard (Vite)
```

The same real-vs-in-memory split used throughout this set of portfolio projects (Postgres/pg-mem in the Blaze project, Firestore/emulator in the auth-tracker project) shows up here as `K8S_SOURCE=memory|real`.

## A note on the tech stack: Go vs. TypeScript

's own stack is written in Go, and in a real interview I'd expect to write Go. This sandbox environment doesn't have a Go toolchain available and network access to the Go module proxy is blocked, so there was no way to compile or run Go code here, let alone test it. Rather than ship unverified Go, I built the backend in Node/TypeScript using the *official* `@kubernetes/client-node` library — the same one the Kubernetes project publishes as the JS/TS equivalent of Go's `client-go`. Every line that talks to Kubernetes is exercised by real tests (see below), which wasn't true of the Go-but-untested alternative. I'm flagging this trade-off explicitly rather than pretending the stack matches — happy to talk through how this would look in Go.

## Testing approach

Domain logic (`promotion.ts`, `deploymentMapper.ts`) is tested with plain unit tests — pure functions, no I/O.

The service and API layers are tested against `InMemoryKubernetesClient`, which is fast but is still just this app's own code talking to itself.

The important test is `test/realKubernetesClient.test.ts`: it runs the **actual** `createRealKubernetesClient` — the same code that would talk to a production cluster — against a minimal fake Kubernetes API server (`test/fakeK8sServer.ts`) that implements the real, verified `apps/v1` Deployment REST paths (`GET/POST/PUT /apis/apps/v1/namespaces/:namespace/deployments[/:name]`) rather than a hand-rolled mock of this app's own interface. That proves the actual HTTP calls, URL construction, and JSON (de)serialization from `@kubernetes/client-node` work correctly — not just that the app is internally consistent. This is the same rigor as testing the Blaze project's Postgres queries against pg-mem instead of only a JS mock; there's no real cluster available in this sandbox, so this is the strongest verification available short of one.

41 tests pass across 5 files (`npm test`), and `npm run typecheck` is clean on both backend and frontend. The API was also smoke-tested live end-to-end with curl (deploy → promote → promote → guardrail rejection).

## Running it

### Backend

```bash
cd backend
npm install
npm run dev        # in-memory Kubernetes client, no cluster needed, http://localhost:4200
# or, against a real cluster using your local kubeconfig:
npm run dev:real
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env   # points VITE_API_URL at the backend; edit if it's not on localhost:4200
npm run dev             # http://localhost:5173
```

### Tests

```bash
cd backend
npm test          # 41 tests, incl. the real-client-vs-fake-server suite
npm run typecheck
```

## Known limitations

- `InMemoryKubernetesClient.applyDeployment` marks all replicas ready immediately — it doesn't simulate a real rolling deployment (readiness probes, surge/unavailable pods, rollout timeouts). A real cluster's Deployment controller would report `readyReplicas` climbing over time, and the dashboard would need to poll rather than treat one `applyDeployment` call as instantaneous.
- No auth on the API or dashboard — anyone who can reach it can deploy/promote. A real version would gate this behind whatever SSO 's dashboard already uses.
- No rollback action yet — you can always deploy a new (reverted) config to `dev` and re-promote, but there's no one-click "roll back to what prod had before."
- Never tested against a real cluster, for the sandbox reasons above.

## Built with AI-assisted development

I built this with Claude doing a meaningful share of the implementation, under my direction on the architecture, guardrail rules, and the decision to verify the real Kubernetes client against a protocol-accurate fake server rather than trust it untested. I reviewed and understand all of the code.
