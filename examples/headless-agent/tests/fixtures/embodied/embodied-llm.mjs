/** Deterministic text-only adapter for the embodied capability snapshot. */

import { CallId, LlmAdapter } from '@deepseek-ai/dsh-llm'

let calls = 0

function called(messages, name) {
  return messages.some(message => message.role === 'assistant'
    && message.content.some(block => block.type === 'tool-call' && block.name === name))
}

function requestedTarget(messages) {
  const text = messages.flatMap(message => message.role === 'user'
    ? message.content.filter(block => block.type === 'text').map(block => block.text)
    : []).join(' ')
  const match = /locate and grasp the ([\w-]+)/i.exec(text)
  if (match === null) throw new Error('embodied fixture task must name one locate-and-grasp target')
  return match[1]
}

function toolChunks(name, args) {
  const id = CallId(`embodied-${++calls}`)
  const encoded = JSON.stringify(args)
  return [
    { type: 'block-start', index: 0, blockType: 'tool-call' },
    { type: 'tool-call-delta', index: 0, id, name, argumentsDelta: encoded },
    { type: 'block-end', index: 0, block: { type: 'tool-call', id, name, arguments: encoded } },
    { type: 'usage', usage: { inputTokens: 5, outputTokens: 2 } },
    { type: 'finish', reason: { kind: 'tool-calls' } },
  ]
}

function textChunks(text) {
  return [
    { type: 'block-start', index: 0, blockType: 'text' },
    { type: 'text-delta', index: 0, text },
    { type: 'block-end', index: 0, block: { type: 'text', text } },
    { type: 'usage', usage: { inputTokens: 5, outputTokens: 2 } },
    { type: 'finish', reason: { kind: 'stop' } },
  ]
}

class EmbodiedFixtureAdapter extends LlmAdapter {
  async resolveModel(provider, model) {
    return { provider, id: model, name: model, inputModalities: ['text', 'image'] }
  }

  async * stream(options) {
    const target = requestedTarget(options.messages)
    const chunks = !called(options.messages, 'inspect_rgb')
      ? toolChunks('inspect_rgb', { sensor_id: 'wrist-rgb' })
      : !called(options.messages, 'locate_object')
        ? toolChunks('locate_object', { object: target })
        : !called(options.messages, 'execute_grasp')
        ? toolChunks('execute_grasp', { target })
        : textChunks(`EMBODIED_LOOP_OK: located and grasped ${target}.`)
    for (const chunk of chunks) yield chunk
  }
}

export const name = 'embodied-fixture-llm'
export const inject = ['llm']

export function apply(ctx) {
  ctx.llm.registerAdapter(['deepseek-official'], new EmbodiedFixtureAdapter())
}
