# Embodied Harness

English | [中文](README.zh.md)

[Homepage](https://yanming03.github.io/content/blogs/embodied-harness/) · [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) · [DSH architecture](docs/architecture.md) · [Cordis primer](docs/cordis-primer.md) · [Embodied capabilities](docs/subsystems/embodied.md)

Embodied Harness is an experimental robot-task layer built on [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness), an open-source, plugin-composed agent harness. It gives the model a small set of semantic tools and keeps simulator APIs, perception implementations, and control loops behind replaceable providers.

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

The agent reasons at observation, object, and skill granularity. Camera access, `get_pose`, grasp planning, and controller-rate steps remain inside providers. Embodied Harness extends DSH through its existing plugin services without turning the agent loop into a robot control loop.

## DSH integration

Embodied Harness uses the same Cordis runtime, plugin lifecycle, model providers, tool registry, attachment storage, and durable session log as DSH. A DSH composition keeps its model, agent, session, and UI plugins; the Embodied plugins add `ctx.observations`, `ctx.objectPose`, `ctx.robot`, their model-facing tools, and a provider for the selected world.

To add the live RoboTwin world to a DSH composition that already provides tools, sessions, and attachments, mount these plugins:

```yaml
- id: captwin-bridge
  name: '@deepseek-ai/dsh-experimental-captwin-bridge'
  config:
    endpoint: !!js process.env.CAPTWIN_URL
    scene: !!js process.env.CAPTWIN_SCENE
    timeoutMs: 30000
- id: observation-captwin
  name: '@deepseek-ai/dsh-experimental-observation-captwin'
  config:
    defaultSensorId: wrist-rgb
- id: tool-observation
  name: '@deepseek-ai/dsh-experimental-tool-observation'
- id: object-pose-captwin
  name: '@deepseek-ai/dsh-experimental-object-pose-captwin'
- id: tool-object-pose
  name: '@deepseek-ai/dsh-experimental-tool-object-pose'
- id: robot-captwin
  name: '@deepseek-ai/dsh-experimental-robot-captwin'
- id: tool-robot
  name: '@deepseek-ai/dsh-experimental-tool-robot'
```

[`examples/headless-agent/embodied.cordis.yml`](examples/headless-agent/embodied.cordis.yml) is the complete runnable composition. It reuses the DSH agent spine, DeepSeek model provider, session persistence, and attachment provider, then adds the plugins above. The [DSH architecture guide](docs/architecture.md) explains profile composition, and the [Cordis primer](docs/cordis-primer.md) explains plugin configuration and lifecycle.

This integration is seamless at source and composition level in this repository: no agent-loop fork or second harness is required. The Embodied packages are currently private experimental workspaces, are not published as standalone npm packages, and are not included in standard DSH profiles. Use this checkout and the supplied composition today; do not expect these package names to install into an arbitrary released DSH checkout yet.

## RoboTwin evidence

The same semantic program was replayed against a recorded fixture, a simulator fixture, and an unmodified RoboTwin source checkout. All three produced the same semantic session journal; the RoboTwin run measured a physical cup lift.

![One semantic program running against recorded, simulated, and RoboTwin worlds](docs/assets/embodied/naturality-system.png)

Live RoboTwin camera frames show the object before execution on the left and held by the robot after `execute_grasp` on the right. The phone was lifted by 0.078302 m, and a second scene lifted the can by 0.081782 m. These images demonstrate grasp and lift, not completion of the placement tasks.

![RoboTwin place-phone-on-stand run before and after semantic grasp](docs/assets/embodied/robotwin-place-phone-stand.png)

![RoboTwin place-can-in-basket run before and after semantic grasp](docs/assets/embodied/robotwin-place-can-basket.png)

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

Use an existing RoboTwin checkout and its Python environment. Captwin is not a separate installation: in this repository, `captwin` names the JSON-RPC bridge between Harness providers and RoboTwin.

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

## Upstream

Embodied Harness is built on and should be referenced together with [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness). DSH provides the agent runtime, plugin system, model integration, session infrastructure, and UI used here.

## License

[MIT](LICENSE). Third-party licenses are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
