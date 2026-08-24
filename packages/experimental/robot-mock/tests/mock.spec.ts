import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import { RobotError } from '@deepseek-ai/dsh-experimental-robot'
import InvariantRegistry from '@deepseek-ai/dsh-invariants'
import SessionStore, { SessionId } from '@deepseek-ai/dsh-session'
import MockRobot from '../src/index.ts'
import * as MockInvariant from '../src/invariant.ts'

async function setup(config: ConstructorParameters<typeof MockRobot>[1] = {}) {
  const ctx = new Context()
  await ctx.plugin(SessionStore)
  await ctx.plugin(InvariantRegistry, { enabled: true })
  await ctx.plugin(MockInvariant)
  await ctx.plugin(MockRobot, config)
  const session = ctx.sessions.create(SessionId('robot-mock'))
  return { ctx, session }
}

describe('mock robot', () => {
  it('emits only semantic grasp events and hides internal steps', async () => {
    const { ctx, session } = await setup({ internalSteps: 5, outcome: 'succeeded', stepDelayMs: 1 })
    const result = await ctx.robot.executeGrasp(session, { target: 'cup' })
    expect(result.outcome).toBe('succeeded')
    expect(result.events.map(event => event.kind)).toEqual(['started', 'contact', 'ended'])
    expect(session.events.map(event => event.type)).toEqual(['skill/started', 'skill/contact', 'skill/ended'])
    expect(JSON.stringify(session.events)).not.toMatch(/internalSteps|500 ?Hz|servo/i)
  })

  it('records slip without changing the tool vocabulary', async () => {
    const { ctx, session } = await setup({ outcome: 'slip', stepDelayMs: 0 })
    const result = await ctx.robot.executeGrasp(session, { target: 'mug' })
    expect(result.outcome).toBe('slip')
    expect(session.events.map(event => event.type)).toEqual(['skill/started', 'skill/contact', 'skill/ended'])
    expect(session.events[1]).toMatchObject({ data: { kind: 'slip' } })
  })

  it('records a failed grasp without a contact event', async () => {
    const { ctx, session } = await setup({ outcome: 'failed' })
    const result = await ctx.robot.executeGrasp(session, { target: 'bowl' })
    expect(result.outcome).toBe('failed')
    expect(session.events.map(event => event.type)).toEqual(['skill/started', 'skill/ended'])
  })

  it('reads configured joints and rejects abort mid-skill', async () => {
    const { ctx, session } = await setup({ joints: [1, 2], internalSteps: 2, stepDelayMs: 20 })
    expect((await ctx.robot.proprioception()).joints).toEqual([1, 2])
    const controller = new AbortController()
    controller.abort()
    await expect(ctx.robot.executeGrasp(session, { target: 'cup' }, controller.signal))
      .rejects.toMatchObject({ code: 'ROBOT_ABORTED' })
  })

  it('normalizes a timers/promises AbortError during a hidden delay', async () => {
    const { ctx, session } = await setup({ internalSteps: 2, stepDelayMs: 50 })
    const controller = new AbortController()
    const running = ctx.robot.executeGrasp(session, { target: 'cup' }, controller.signal)
    controller.abort(new Error('caller cancelled'))
    await expect(running).rejects.toMatchObject({ name: 'RobotError', code: 'ROBOT_ABORTED' })
  })

  it('uses constructor defaults when config is empty', async () => {
    const ctx = new Context()
    const robot = new MockRobot(ctx, {})
    expect((await robot.proprioception()).joints).toEqual([0, 0, 0, 0, 0, 0])
  })

  it('fails loud on invalid deployment limits', async () => {
    const ctx = new Context()
    await ctx.plugin(SessionStore)
    await expect(ctx.plugin(MockRobot, { internalSteps: 0 })).rejects.toThrow(/internalSteps/)
    const steps = new Context()
    expect(() => new MockRobot(steps, { internalSteps: 0 })).toThrow(RobotError)
    const delay = new Context()
    expect(() => new MockRobot(delay, { stepDelayMs: -1 })).toThrow(RobotError)
  })
})
