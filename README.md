# Embodied Harness

English | [中文](README.zh.md)

[Homepage](https://yanming03.github.io/content/blogs/embodied-harness/) · [Architecture](docs/subsystems/embodied.md) · [Packages](packages/experimental/README.md)

Embodied Harness is a plugin-based agent harness for robot tasks. It gives the model a small set of semantic tools and keeps simulator APIs, perception implementations, and control loops behind replaceable providers.

## Features

- **Semantic robot tools** — `inspect_rgb`, `locate_object`, `execute_grasp`, and `get_proprioception` expose task-level operations instead of simulator internals.
- **Replaceable worlds** — the same tool schema runs against local fixtures, privileged simulation state, or a live RoboTwin process.
- **Reference-sized history** — RGB bytes live in attachments; session events retain references and semantic outcomes instead of base64 payloads or controller traces.
- **RoboTwin integration** — a small Python sidecar translates RoboTwin camera, pose, proprioception, and grasp operations into JSON-RPC.
- **Fail-loud composition** — missing providers, unreachable endpoints, and scene mismatches stop the run before the model receives misleading results.

## Design

The model-facing layer stays stable while providers replace the physical world:

```text
task -> semantic tools -> capability services -> provider
                                                 |-- local fixture
                                                 `-- RoboTwin sidecar -> RoboTwin
```

The agent reasons at observation, object, and skill granularity. Camera access, `get_pose`, grasp planning, and controller-rate steps remain inside providers. Embodied Harness extends the vendored [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) plugin architecture without turning its agent loop into a robot control loop.

## Install

### Run from source

Install Node.js `^22.19.0` or `>=24.0.0`, then clone and build the repository:

```sh
git clone https://github.com/Tsunami-kun/embodied_harness.git
cd embodied_harness
npm install --global pnpm@11.7.0
pnpm install
pnpm run build
```

## Run

Start the inherited DeepSeek Harness Web UI from the repository checkout:

```sh
pnpm dsh web
```

## Demo

### Keyless fixture

This deterministic demo runs the complete agent composition without RoboTwin or an API key:

```sh
pnpm exec vitest run --config vitest.snapshot.config.ts examples/headless-agent/tests/embodied.snapshot.ts
```

It verifies the semantic tool sequence and persisted events; it is not a real-model trajectory.

### Live RoboTwin

Use an existing RoboTwin checkout and its Python environment. CapTwin is not a separate installation: in this repository, `captwin` names the JSON-RPC bridge between Harness providers and RoboTwin.

Install the sidecar dependencies in the RoboTwin environment:

```sh
export ROBOTWIN_ROOT=/path/to/RoboTwin
export ROBOTWIN_PYTHON=/path/to/robotwin/python
"$ROBOTWIN_PYTHON" -m pip install -r examples/robotwin-sidecar/requirements.txt
```

Start the sidecar in one terminal:

```sh
"$ROBOTWIN_PYTHON" examples/robotwin-sidecar/server.py \
  --root "$ROBOTWIN_ROOT" \
  --scene place_empty_cup \
  --task-config captwin_native_1 \
  --seed 0 \
  --sidecar-config examples/robotwin-sidecar/place_empty_cup.yml
```

Run the agent in another terminal:

```sh
export CAPTWIN_URL=http://127.0.0.1:8765
export CAPTWIN_SCENE=place_empty_cup
export DEEPSEEK_API_KEY=your_key
node examples/headless-agent/embodied-run.mjs \
  "Locate and grasp the cup."
```

The current live provider supports RGB capture, privileged object pose, joint proprioception, and semantic grasp. One sidecar process owns one RoboTwin scene.

## Status

Embodied packages are experimental and are not loaded by the standard DeepSeek Harness profiles. The current robot action surface is intentionally limited to grasp and proprioception.

## License

[MIT](LICENSE). Third-party licenses are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
