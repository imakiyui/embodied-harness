# experimental/ — private experimental packages

English | [中文](README.zh.md)

This group contains prototypes and internal-only Cordis plugins that use the repository's real runtime without joining an official release. Its packages are private, carry no stability or support promise, and retain the same engineering, security, documentation, lifecycle, testing, and snapshot requirements as release packages.

| Package | Role | ctx key |
|---|---|---|
| `agent-team/` | Implicit-root Agent Teams roster, durable peer mailbox, shared task DAG, and runtime coordination | `ctx.agentTeams` |
| `tool-agent-team/` | Scoped model-facing Agent Teams tools and collaboration guidance | — |
| `captwin-bridge/` | Validated JSON-RPC gateway to one Captwin sidecar | `ctx.captwin` |
| `observation/` | RGB observation store seam | `ctx.observations` |
| `observation-local/` | Attachment-backed observation provider and fixture camera | `ctx.observations` |
| `observation-captwin/` | Captwin RGB observation provider | `ctx.observations` |
| `tool-observation/` | Model-facing `inspect_rgb` | — |
| `robot/` | Semantic robot skill seam | `ctx.robot` |
| `robot-mock/` | Mock robot with hidden controller steps | `ctx.robot` |
| `robot-captwin/` | Captwin semantic robot provider | `ctx.robot` |
| `tool-robot/` | Model-facing `execute_grasp` and `get_proprioception` | — |
| `object-pose/` | Object-pose substitution seam | `ctx.objectPose` |
| `object-pose-fixture/` | Keyless ground-truth and RGB-estimator fixture provider | `ctx.objectPose` |
| `object-pose-captwin/` | Captwin privileged pose provider | `ctx.objectPose` |
| `tool-object-pose/` | Model-facing `locate_object` | — |

The [subtree rules](AGENTS.md) define dependency isolation, release exclusion, and promotion.
