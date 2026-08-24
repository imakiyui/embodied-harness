import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import SessionStore, { SessionId } from '@deepseek-ai/dsh-session'
import CaptwinRobot from '../src/index.ts'

async function setup(outcome: 'succeeded' | 'failed' | 'slip') {
  const ctx = new Context()
  await ctx.plugin(SessionStore)
  ctx.provide('captwin', {
    proprioception: () => Promise.resolve({ joints: [1, 2], t: 9 }),
    grasp: () => Promise.resolve({ outcome }),
  } as never)
  await ctx.plugin(CaptwinRobot)
  return { ctx, session: ctx.sessions.create(SessionId(`captwin-${outcome}`)) }
}

describe('Captwin robot provider', () => {
  it('projects proprioception and a successful semantic grasp', async () => {
    const { ctx, session } = await setup('succeeded')
    await expect(ctx.robot.proprioception()).resolves.toEqual({ joints: [1, 2], t: 9 })
    await expect(ctx.robot.executeGrasp(session, { target: 'cup' })).resolves.toMatchObject({
      outcome: 'succeeded',
      events: [{ kind: 'started' }, { kind: 'contact' }, { kind: 'ended' }],
    })
    expect(session.events.map(event => event.type)).toEqual(['skill/started', 'skill/contact', 'skill/ended'])
  })

  it.each([
    ['slip', ['skill/started', 'skill/contact', 'skill/ended']],
    ['failed', ['skill/started', 'skill/ended']],
  ] as const)('logs the %s outcome semantically', async (outcome, eventTypes) => {
    const { ctx, session } = await setup(outcome)
    await expect(ctx.robot.executeGrasp(session, { target: 'cup' })).resolves.toMatchObject({ outcome })
    expect(session.events.map(event => event.type)).toEqual(eventTypes)
  })
})
