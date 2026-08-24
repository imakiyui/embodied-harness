/** Stable object-pose failure codes. */

/** Closed failure vocabulary for locate operations. */
export type ObjectPoseErrorCode = 'OBJECT_POSE_UNKNOWN' | 'OBJECT_POSE_INVALID_OBJECT'

/** Failures raised by the object-pose seam. */
export class ObjectPoseError extends Error {
  /**
   * @param message - human-readable failure.
   * @param code - stable machine code.
   */
  constructor(
    message: string,
    readonly code: ObjectPoseErrorCode,
  ) {
    super(message)
    this.name = 'ObjectPoseError'
  }
}
