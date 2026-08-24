/** Captwin bridge request and response vocabulary. */

/** One PNG frame returned by the simulator sidecar. */
export interface CaptwinRgbFrame {
  readonly pngBase64: string
  readonly width: number
  readonly height: number
  readonly sensorId: string
  readonly t: number
}

/** One privileged simulator pose, or an explicit unknown result. */
export type CaptwinLocatedObject = {
  readonly object: string
  readonly x: number
  readonly y: number
  readonly z: number
  readonly qw: number
  readonly qx: number
  readonly qy: number
  readonly qz: number
} | {
  readonly object: string
  readonly unknown: true
}

/** One joint-space sample returned by the simulator. */
export interface CaptwinProprioception {
  readonly joints: readonly number[]
  readonly t: number
}

/** Semantic result returned after the simulator finishes a grasp trajectory. */
export interface CaptwinGraspResult {
  readonly outcome: 'succeeded' | 'failed' | 'slip'
}
