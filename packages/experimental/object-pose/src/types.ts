/** Object-pose capability vocabulary. */

import type { ImageAttachmentRef } from '@deepseek-ai/dsh-attachment'

/** Rigid pose in a provider-owned frame. */
export interface ObjectPose {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly qw: number
  readonly qx: number
  readonly qy: number
  readonly qz: number
}

/** How a pose was obtained. Substitution changes this field, not the tool name. */
export type ObjectPoseSource = 'sim-gt' | 'estimator'

/** Request to locate one named object. */
export interface LocateObjectRequest {
  /** Object name the agent asked for. */
  readonly object: string
  /** Optional RGB observation the estimator may consume. */
  readonly rgb?: ImageAttachmentRef
}

/** Structured locate result. */
export interface LocatedObject {
  readonly object: string
  readonly pose: ObjectPose
  readonly source: ObjectPoseSource
}
