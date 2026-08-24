/** Stable observation-store failure codes. */

/** Closed failure vocabulary for RGB commit and capture. */
export type ObservationErrorCode =
  | 'OBSERVATION_INVALID_SENSOR'
  | 'OBSERVATION_INVALID_FRAME'
  | 'OBSERVATION_NO_SOURCE'
  | 'OBSERVATION_SOURCE_EXHAUSTED'

/** Failures raised by the observation store and its RGB source. */
export class ObservationError extends Error {
  /**
   * @param message - human-readable failure.
   * @param code - stable machine code.
   */
  constructor(
    message: string,
    readonly code: ObservationErrorCode,
  ) {
    super(message)
    this.name = 'ObservationError'
  }
}
