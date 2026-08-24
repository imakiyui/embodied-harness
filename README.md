# Embodied Harness

English | [中文](README.zh.md)

[Homepage](https://yanming03.github.io/content/blogs/embodied-harness/) · [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) · [Architecture](docs/architecture.md) · [Embodied API](docs/subsystems/embodied.md) · [Cordis primer](docs/cordis-primer.md)

Embodied Harness extends DeepSeek Harness (DSH) with semantic RGB observation, object localization, proprioception, and robot action. Models call four stable tools while replaceable Cordis providers connect the same agent composition to fixtures or a live RoboTwin process.

![Embodied Harness perception, cognition, and action teaser](docs/assets/embodied/embodied-teaser.png)

*Teaser: semantic tools connect visual observation, object localization, and grasp execution in RoboTwin. The recorded run demonstrates grasp and lift; it does not claim completion of the `place_phone_stand` task.*

## Why Embodied Harness

- **Semantic tools** — `inspect_rgb`, `locate_object`, `execute_grasp`, and `get_proprioception` expose task intent instead of simulator handles or controller steps.
- **Replaceable worlds** — the same model-visible operations run against recorded files, privileged simulation state, or a live RoboTwin process.
- **Reference-sized sessions** — RGB bytes live in attachments; durable events retain image references, semantic inputs, and skill outcomes instead of base64 payloads or servo traces.
- **Explicit failures** — missing providers, unreachable sidecars, invalid fields, and scene mismatches stop the run before the model receives misleading results.

## How it works

![Embodied Harness semantic and environment plugin layers](docs/assets/embodied/embodied-system.png)

*System figure: task semantics and environment implementations are composed as plugins. The current service names are `ctx.observations`, `ctx.objectPose`, and `ctx.robot`; the figure's `ctx.objectInformation` and `ctx.robotAction` labels are conceptual names.*

The model sees semantic tools. Their Consumers call observation, object-pose, and robot capability services. A composition selects fixture or RoboTwin Providers without changing the model request or the DSH agent loop. RoboTwin-specific camera access, `get_pose`, grasp planning, and controller-rate steps remain behind the Provider.

## Built on DeepSeek Harness

Embodied Harness is an in-tree extension of [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness), not a parallel agent runtime.

| DSH provides | Embodied Harness adds |
|---|---|
| Cordis plugin lifecycle and composition | observation, object-pose, and robot capabilities |
| model adapters and agent loop | `inspect_rgb`, `locate_object`, `execute_grasp`, and `get_proprioception` |
| tool registry, attachments, and durable sessions | fixture and Captwin/RoboTwin Providers |
| CLI and UI integration points | attachment-backed RGB and semantic skill events |

Integration is seamless at source and composition level in this repository: no agent-loop fork or second harness is required. The Embodied packages are private experimental workspaces; they are not published as standalone npm packages and are not loaded by standard DSH profiles.

To extend a DSH composition in this checkout:

1. Keep the existing DSH model, agent, session, attachment, and UI plugins.
2. Mount the Embodied Providers and Consumers shown in [`examples/headless-agent/embodied.cordis.yml`](examples/headless-agent/embodied.cordis.yml).
3. Set `CAPTWIN_URL` and `CAPTWIN_SCENE`, then launch through [`examples/headless-agent/embodied-run.mjs`](examples/headless-agent/embodied-run.mjs).

The [DSH architecture guide](docs/architecture.md) explains profile composition, and the [Embodied API reference](docs/subsystems/embodied.md) documents the capability services and events.

<a id="run"></a>

## Quick start

<a id="run-from-source"></a>

### Install

Install Node.js `^22.19.0` or `>=24.0.0`, then build the workspace:

```sh
git clone https://github.com/imakiyui/embodied-harness.git
cd embodied-harness
npm install --global pnpm@11.7.0
pnpm install
pnpm run build
```

### Keyless replay

This deterministic fixture runs the assembled Embodied composition without RoboTwin or an API key:

```sh
pnpm exec vitest run --config vitest.snapshot.config.ts examples/headless-agent/tests/embodied.snapshot.ts
```

It verifies the semantic tool order and persisted events. It is not a real-model trajectory.

### Live RoboTwin

Use an existing RoboTwin checkout and its Python environment. Captwin is the JSON-RPC bridge name in this repository, not a separate package or simulator to install.

```sh
export ROBOTWIN_ROOT=/path/to/RoboTwin
export ROBOTWIN_PYTHON=/path/to/robotwin/python
"$ROBOTWIN_PYTHON" -m pip install -r examples/robotwin-sidecar/requirements.txt
```

Start one sidecar for one scene:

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

The live Provider currently supports RGB capture, privileged object pose, joint proprioception, and semantic grasp. One sidecar process owns one RoboTwin scene.

## Evidence

A frozen keyless tool-call tape preserved the model-visible task, persona, tool schema, semantic tool order, and normalized journal across a recorded fixture, privileged simulation, and live RoboTwin. This validates Provider substitution; it does not measure real-model policy performance.

![Recorded, simulated, and live RoboTwin worlds with the same semantic program](docs/assets/embodied/naturality-system.png)

The live runs also recorded simulator actor poses and fixed-camera changes. The cup rose by `0.075586 m`; a second scene lifted the can by `0.081776 m`. Both exceeded the `0.04 m` lift threshold and recorded `skill/ended: succeeded`.

![Live RoboTwin cup before and after semantic grasp](docs/assets/embodied/robotwin-cup-live.png)

![Live RoboTwin can before and after semantic grasp](docs/assets/embodied/robotwin-can-live.png)

These results demonstrate grasp and lift. They do not claim completion of the placement tasks named by the RoboTwin scenes.

## Scope and limitations

- The released action vocabulary is limited to semantic grasp and joint proprioception; place, release, navigation, and general manipulation are not implemented.
- Live object localization uses privileged RoboTwin pose rather than a learned vision estimator.
- Experimental packages are source workspaces, not independently installable DSH packages.
- The keyless naturality comparison uses a deterministic tape, not a live model trace.
- The supplied live sidecar mapping covers the documented `place_empty_cup` scene; additional scenes need an explicit mapping.

## Documentation and citation

- [Embodied capabilities and Cordis API](docs/subsystems/embodied.md)
- [Experimental package index](packages/experimental/README.md)
- [DeepSeek Harness architecture](docs/architecture.md)
- [RoboTwin sidecar implementation](examples/robotwin-sidecar/server.py)

Embodied Harness is built on [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness). Publications and derived projects should cite and link DSH together with Embodied Harness.

## License

[MIT](LICENSE). Third-party licenses are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
