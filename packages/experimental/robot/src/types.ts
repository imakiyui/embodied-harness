/** Robot capability request and result vocabulary. */

/** Joint-space proprioception snapshot. */
export interface Proprioception {
  /** Joint positions in radians. */
  readonly joints: readonly number[]
  /** Sample time in Unix epoch milliseconds. */
  readonly t: number
}

/** Semantic grasp request. Controller details stay inside the provider. */
export interface GraspRequest {
  /** Object or affordance name the skill should grasp. */
  readonly target: string
}

/** Outcomes the reasoner is allowed to see. */
export type GraspOutcome = 'succeeded' | 'failed' | 'slip'

/** Semantic skill event recorded on the experience log. */
export type SkillEventKind = 'started' | 'contact' | 'slip' | 'ended'

/** One semantic skill event. */
export interface SkillEvent {
  readonly kind: SkillEventKind
  readonly skill: 'grasp'
  readonly target: string
  readonly outcome?: GraspOutcome
}

/** Result of one semantic grasp. */
export interface GraspResult {
  readonly outcome: GraspOutcome
  readonly events: readonly SkillEvent[]
}

declare module '@deepseek-ai/dsh-session/types' {
  interface SessionEventMap {
    /** Semantic skill start. Control-loop steps are not recorded. */
    'skill/started': { skill: 'grasp'; target: string }
    /** Contact or slip detected inside a running skill. */
    'skill/contact': { skill: 'grasp'; target: string; kind: 'contact' | 'slip' }
    /** Semantic skill termination. */
    'skill/ended': { skill: 'grasp'; target: string; outcome: GraspOutcome }
  }
}
