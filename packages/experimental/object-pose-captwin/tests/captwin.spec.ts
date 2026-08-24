import { describe, expect, it, vi } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import { ObjectPoseError } from '@deepseek-ai/dsh-experimental-object-pose'
import CaptwinObjectPose from '../src/index.ts'

describe('Captwin object-pose provider', () => {
  it('projects a privileged pose without changing its public source', async () => {
    const ctx = new Context()
    const locateObject = vi.fn(() => Promise.resolve({ object: 'cup', x: 1, y: 2, z: 3, qw: 1, qx: 0, qy: 0, qz: 0 }))
    ctx.provide('captwin', {
      locateObject,
    } as never)
    await ctx.plugin(CaptwinObjectPose)
    const signal = new AbortController().signal
    await expect(ctx.objectPose.locate({ object: 'cup' }, signal)).resolves.toEqual({
      object: 'cup',
      pose: { x: 1, y: 2, z: 3, qw: 1, qx: 0, qy: 0, qz: 0 },
      source: 'sim-gt',
    })
    expect(locateObject).toHaveBeenCalledWith('cup', signal)
  })

  it('fails loud for an unknown object', async () => {
    const ctx = new Context()
    ctx.provide('captwin', {
      locateObject: (object: string) => Promise.resolve({ object, unknown: true }),
    } as never)
    await ctx.plugin(CaptwinObjectPose)
    await expect(ctx.objectPose.locate({ object: 'mug' })).rejects.toBeInstanceOf(ObjectPoseError)
  })
})
