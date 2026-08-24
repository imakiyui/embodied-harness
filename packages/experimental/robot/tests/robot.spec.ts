import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import InvariantRegistry, { InvariantError } from '@deepseek-ai/dsh-invariants'
import SessionStore, { SessionId } from '@deepseek-ai/dsh-session'
import { RobotError, requireTarget } from '../src/index.ts'
import * as RobotInvariant from '../src/invariant.ts'

describe('robot definition', () => {
  it('rejects an empty grasp target', () => {
    expect(() => requireTarget('  ')).toThrow(RobotError)
    expect(requireTarget(' cup ')).toBe('cup')
  })
})

describe('skill stream invariants', () => {
  async function setup(): Promise<Context> {
    const ctx = new Context()
    await ctx.plugin(SessionStore)
    await ctx.plugin(InvariantRegistry, { enabled: true })
    await ctx.plugin(RobotInvariant)
    return ctx
  }

  it('accepts canonical skill events', async () => {
    const ctx = await setup()
    const session = ctx.sessions.create(SessionId('skill-valid'))
    session.append('turn/start', { turn: 1 })
    session.append('skill/started', { skill: 'grasp', target: 'cup' })
    session.append('skill/contact', { skill: 'grasp', target: 'cup', kind: 'contact' })
    session.append('skill/ended', { skill: 'grasp', target: 'cup', outcome: 'succeeded' })
    expect(session.seq).toBe(4)
  })

  it.each([
    ['bad skill', () => ({ type: 'skill/started' as const, data: { skill: 'push' as 'grasp', target: 'cup' } })],
    ['empty target', () => ({ type: 'skill/started' as const, data: { skill: 'grasp' as const, target: ' ' } })],
    ['bad contact kind', () => ({ type: 'skill/contact' as const, data: { skill: 'grasp' as const, target: 'cup', kind: 'hit' as 'contact' } })],
    ['bad outcome', () => ({ type: 'skill/ended' as const, data: { skill: 'grasp' as const, target: 'cup', outcome: 'ok' as 'succeeded' } })],
  ])('rejects %s', async (_name, factory) => {
    const ctx = await setup()
    const session = ctx.sessions.create(SessionId(`skill-bad-${_name}`))
    const { type, data } = factory()
    expect(() => session.append(type, data as never)).toThrow(
      expect.objectContaining<Partial<InvariantError>>({
        code: 'INVARIANT',
        packageName: '@deepseek-ai/dsh-experimental-robot',
      }),
    )
  })
})
