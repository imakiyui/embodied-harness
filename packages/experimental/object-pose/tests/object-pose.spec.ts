import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import InvariantRegistry from '@deepseek-ai/dsh-invariants'
import { ObjectPoseError, requireObjectName, requirePose } from '../src/index.ts'
import * as ObjectPoseInvariant from '../src/invariant.ts'

describe('object-pose definition', () => {
  it('rejects empty names and non-finite poses', () => {
    expect(() => requireObjectName(' ')).toThrow(ObjectPoseError)
    expect(requireObjectName(' cup ')).toBe('cup')
    expect(() => requirePose({ x: 1, y: 2, z: 3, qw: 1, qx: 0, qy: 0, qz: Number.NaN }))
      .toThrow(/finite/)
    expect(requirePose({ x: 1, y: 2, z: 3, qw: 1, qx: 0, qy: 0, qz: 0 })).toEqual({
      x: 1, y: 2, z: 3, qw: 1, qx: 0, qy: 0, qz: 0,
    })
  })

  it('registers its empty invariant companion', async () => {
    const ctx = new Context()
    await ctx.plugin(InvariantRegistry, { enabled: true })
    await ctx.plugin(ObjectPoseInvariant)
  })
})
