# Agent Note: Embodied capability seams

Status: implemented

English | [中文](2026-08-22-embodied-capability-seams.zh.md)

## Problem

Robot tasks need camera observations, object location, and physical action, but simulator APIs and control frequency must not become model tools. A provider change must not require a new prompt or tool schema, and raw image bytes must not enter the session log.

## Decision

Experimental packages add three complete capability seams without changing `agent-loop`.

- **`ctx.observations`** persists RGB bytes through attachments before appending `observation/committed`. Local and Captwin Providers implement capture; `inspect_rgb` owns the model-visible image block.
- **`ctx.objectPose`** resolves structured object poses. Providers declare whether they need RGB, so `locate_object` captures only when required and works with either fixture estimation or RoboTwin privileged pose.
- **`ctx.robot`** exposes semantic grasp and joint proprioception. Providers own trajectories and controller-rate work; the shared helper records `skill/started`, optional `skill/contact`, and `skill/ended`.
- **`ctx.captwin`** validates a single-scene JSON-RPC endpoint and supplies camera, pose, proprioception, and grasp operations to the three RoboTwin Providers. The Python sidecar imports an unmodified RoboTwin checkout.

The fixture composition and live RoboTwin composition use the same model-facing Consumers. Standard DeepSeek Harness profiles do not load these experimental packages.

## Alternatives considered

**Expose RoboTwin methods directly to the model.** Rejected because `get_obs`, `get_pose`, trajectory planning, and controller timing are implementation details rather than task-level actions.

**Store image bytes in session events.** Rejected because replay and fork need durable references, not repeated base64 payloads.

**Run servo control through `agent-loop`.** Rejected because model steps operate at semantic task frequency; physical control remains inside the robot Provider.

## Consequences

The session reader recognizes `observation/committed` and `skill/*` events. Captwin configuration fails during initialization when the endpoint is unavailable or reports another scene. The current action API supports grasp and proprioception; additional robot skills require explicit Service Definition, Provider, and Consumer changes.
