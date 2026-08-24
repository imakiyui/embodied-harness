#!/usr/bin/env node
/** Run one task through the live Embodied Harness composition. */

import { boot, installFailLoud, loadEnv, resolveConfigPath } from '@deepseek-ai/dsh-app-boot'
import { createUserMessage } from '@deepseek-ai/dsh-llm'

const NAME = 'embodied-run'
const task = process.argv.slice(2).join(' ').trim()
if (task.length === 0) throw new Error(`${NAME}: expected <task...>`)

const uninstallFailLoud = installFailLoud(NAME)
let ctx
try {
  loadEnv(NAME)
  ctx = await boot(NAME, resolveConfigPath('examples/headless-agent/embodied.cordis.yml', undefined))
  const agents = ctx.get('agents')?.roots() ?? []
  const [agent] = agents
  if (agent === undefined || agents.length !== 1) {
    throw new Error(`${NAME}: expected exactly one top-level agent, found ${agents.length}`)
  }

  let output = ''
  const disposeListener = ctx.on('session/event', (session, event) => {
    if (session !== agent.session || event.type !== 'assistant/message') return
    output = event.data.message.content
      .filter(block => block.type === 'text')
      .map(block => block.text)
      .join('')
  })
  try {
    agent.followup(createUserMessage({
      content: [{ type: 'text', text: task }],
      source: { kind: 'user' },
    }))
    await agent.whenIdle()
  } finally {
    disposeListener()
  }
  await ctx.sessions.flush(agent.session)
  process.stdout.write(`${output}\n`)
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
} finally {
  await ctx?.fiber.dispose()
  uninstallFailLoud()
}
