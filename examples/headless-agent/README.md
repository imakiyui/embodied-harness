# headless-agent

English | [中文](README.zh.md)

This directory owns the replay and real-model test composition for a headless coding agent: DeepSeek V4 + local bash and filesystem tools + subagent delegation + workflows and fresh-agent Ralph iteration + `todo_write` + JSONL persistence. It explicitly mounts the shared agent spine, one root agent, persistence, and checkpoint policy; it is not a second product entry point.

## Run it

```sh
# repo root .env (gitignored) or exported env:
#   DEEPSEEK_API_KEY=sk-…
#   DEEPSEEK_BASE_URL=https://…   # optional; defaults to the public API
pnpm dsh --profile headless "fix the failing test in this workspace"
```

The product command is [`dsh --profile headless`](../../apps/cli/README.md): it accepts one nonblank task, creates and persists a fresh session, prints the final assistant text, and exits.

Snapshot suites run this directory's configuration through [`tests/fixtures/headless-driver.ts`](tests/fixtures/headless-driver.ts), an unexported test-only process that emits canonical session events as JSONL before its result record. That stream is test infrastructure, not a supported CLI output format. Child sessions surface only through parent tool events and results.

## Embodied Harness

[`embodied.cordis.yml`](embodied.cordis.yml) composes DeepSeek with `inspect_rgb`, `locate_object`, `execute_grasp`, and `get_proprioception`. It mounts no coding or delegation tools. `CAPTWIN_URL` and `CAPTWIN_SCENE` select one running RoboTwin sidecar; a missing value, unreachable endpoint, or scene mismatch fails loading.

```sh
export CAPTWIN_URL=http://127.0.0.1:8765
export CAPTWIN_SCENE=place_empty_cup
export ROBOTWIN_ROOT=/path/to/RoboTwin
export ROBOTWIN_PYTHON=/path/to/robotwin/python
"$ROBOTWIN_PYTHON" examples/robotwin-sidecar/server.py \
  --root "$ROBOTWIN_ROOT" \
  --scene "$CAPTWIN_SCENE" \
  --task-config captwin_native_1 \
  --seed 0 \
  --sidecar-config examples/robotwin-sidecar/place_empty_cup.yml
# other terminal
node examples/headless-agent/embodied-run.mjs \
  "Locate and grasp the cup."
```

The `captwin` name refers to this repository's JSON-RPC bridge; users install RoboTwin, not a separate CapTwin package. [`embodied-sim.cordis.snapshot.yml`](embodied-sim.cordis.snapshot.yml) provides the keyless fixture composition.

## E2B POC overlay

[`e2b.cordis.yml`](e2b.cordis.yml) replaces the local filesystem and subprocess providers with one shared E2B sandbox while retaining `dsh-bash-local` and the same model-facing tools. Put `E2B_API_KEY` beside `DEEPSEEK_API_KEY` in the gitignored root `.env`, then run the credential-gated live composition, which drives FS, Bash, PTY, and LSP in one sandbox and proves final deletion:

```sh
pnpm exec vitest run --config vitest.e2e.config.ts packages/e2b/e2b/tests/composition.e2e.ts
```

The overlay creates the same absolute cwd inside the sandbox, but it does not upload or mount the host workspace. File and Bash mutations exist only in E2B; Cordis, model calls, agent/session state, session logs, skills, and SDK buffers remain on the host. The composition kills its sandbox on timeout and disposal. It is a provider-composition POC, not a whole-harness migration or a workspace-sync feature.

## Advanced configuration

[`advanced.cordis.yml`](advanced.cordis.yml) adds Code Mode and the Cordis tools to the test composition.
