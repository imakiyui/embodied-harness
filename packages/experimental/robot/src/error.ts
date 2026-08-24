/** Stable robot-capability failure codes. */

/** Closed failure vocabulary for robot operations. */
export type RobotErrorCode = 'ROBOT_INVALID_TARGET' | 'ROBOT_ABORTED'

/** Failures raised by the robot seam. */
export class RobotError extends Error {
  /**
   * @param message - human-readable failure.
   * @param code - stable machine code.
   */
  constructor(
    message: string,
    readonly code: RobotErrorCode,
  ) {
    super(message)
    this.name = 'RobotError'
  }
}
