/* oxlint-disable typescript/no-unsafe-assignment -- Vitest asymmetric matchers are typed as any. */
import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import { mountAgentLoopTestDependencies } from '@deepseek-ai/dsh-agent-loop-testkit'
import MockRobot from '@deepseek-ai/dsh-experimental-robot-mock'
import { CallId } from '@deepseek-ai/dsh-llm'
import InvariantRegistry from '@deepseek-ai/dsh-invariants'
import { SessionId } from '@deepseek-ai/dsh-session'
import * as ToolRobot from '../src/index.ts'
import * as ToolInvariant from '../src/invariant.ts'

let calls = 0

async function setup(config: ConstructorParameters<typeof MockRobot>[1] = {}) {
  const ctx = new Context()
  await mountAgentLoopTestDependencies(ctx)
  await ctx.plugin(InvariantRegistry, { enabled: true })
  await ctx.plugin(ToolInvariant)
  await ctx.plugin(AgentLoop, { agents: [] })
  await ctx.plugin(MockRobot, config)
  await ctx.plugin(ToolRobot)
  const agent = ctx.agentLoop.create(SessionId(`tool-robot-${++calls}`), { provider: 'mock', model: 'mock' })
  return { ctx, agent }
}

function execute(ctx: Context, name: string, args: unknown, agent?: object) {
  return ctx.tools.execute({
    callId: CallId(`robot-${++calls}`),
    name,
    arguments: args,
    signal: new AbortController().signal,
    ...agent === undefined ? {} : { agent: agent as never },
  })
}

describe('robot tools', () => {
  it('returns semantic grasp events and proprioception', async () => {
    const { ctx, agent } = await setup({ outcome: 'succeeded' })
    const grasp = await execute(ctx, 'execute_grasp', { target: 'cup' }, agent)
    const text = grasp.content.filter(block => block.type === 'text').map(block => block.text).join('')
    expect(text).toContain('succeeded')
    expect(text).not.toMatch(/internalSteps|Hz/)
    expect(agent.session.events.map(event => event.type)).toEqual(['skill/started', 'skill/contact', 'skill/ended'])
    const proprio = await execute(ctx, 'get_proprioception', {}, agent)
    expect(proprio.content.some(block => block.type === 'text')).toBe(true)
    expect(ctx.tools.get('execute_grasp')?.presentCall?.({ target: 'cup' })).toMatchObject({ title: 'Grasp cup' })
    expect(ctx.tools.get('get_proprioception')?.presentCall?.({})).toMatchObject({ title: 'Read proprioception' })
    expect(ctx.tools.get('execute_grasp')?.isConcurrencySafe?.({ target: 'cup' })).toBe(false)
    expect(ctx.tools.get('get_proprioception')?.isConcurrencySafe?.({})).toBe(true)
  })

  it('refuses execute_grasp without a calling agent', async () => {
    const { ctx } = await setup()
    const result = await execute(ctx, 'execute_grasp', { target: 'cup' })
    expect(result.isError).toBe(true)
    expect(result.content[0]).toMatchObject({ text: expect.stringMatching(/calling agent session/) })
  })
})
