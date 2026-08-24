import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import CaptwinGateway from '../src/index.ts'

const servers: ReturnType<typeof createServer>[] = []

afterEach(async () => {
  vi.unstubAllGlobals()
  await Promise.all(servers.splice(0).map(server => new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error === undefined) resolve()
      else reject(error)
    })
  })))
})

function jsonResponse(payload: unknown): Response {
  return { ok: true, status: 200, body: null, json: async () => payload } as Response
}

async function rejectionOf(promise: Promise<unknown>): Promise<Error> {
  const result = await promise.then(() => undefined, (error: unknown) => error)
  if (!(result instanceof Error)) throw new Error(`expected an Error rejection, got ${String(result)}`)
  return result
}

async function endpoint(results: Record<string, unknown>): Promise<{ url: string; calls: unknown[] }> {
  const calls: unknown[] = []
  const server = createServer((request, response) => {
    let json = ''
    request.setEncoding('utf8')
    request.on('data', (chunk: string) => { json += chunk })
    request.on('end', () => {
      const body = JSON.parse(json) as { id: number; method: string }
      calls.push(body)
      response.setHeader('content-type', 'application/json')
      response.end(JSON.stringify({ jsonrpc: '2.0', id: body.id, result: results[body.method] }))
    })
  })
  servers.push(server)
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address() as AddressInfo
  return { url: `http://127.0.0.1:${address.port}`, calls }
}

describe('Captwin gateway', () => {
  it('validates the scene and projects every sidecar operation', async () => {
    const rpc = await endpoint({
      'system.health': { scene: 'scene-a' },
      'camera.grab': { pngBase64: 'AA==', width: 1, height: 1, sensorId: 'wrist-rgb', t: 12 },
      'object.locate': { object: 'cup', x: 1, y: 2, z: 3, qw: 1, qx: 0, qy: 0, qz: 0 },
      'robot.proprio': { joints: [1, 2], t: 13 },
      'robot.grasp': { outcome: 'succeeded' },
    })
    const ctx = new Context()
    await ctx.plugin(CaptwinGateway, { endpoint: rpc.url, scene: 'scene-a', timeoutMs: 1_000 })

    await expect(ctx.captwin.cameraGrab('wrist-rgb')).resolves.toMatchObject({ sensorId: 'wrist-rgb', t: 12 })
    await expect(ctx.captwin.locateObject('cup')).resolves.toMatchObject({ object: 'cup', x: 1 })
    await expect(ctx.captwin.proprioception()).resolves.toEqual({ joints: [1, 2], t: 13 })
    await expect(ctx.captwin.grasp('cup')).resolves.toEqual({ outcome: 'succeeded' })
    expect(rpc.calls).toHaveLength(5)
    expect(rpc.calls).toEqual(expect.arrayContaining([
      expect.objectContaining({ method: 'system.health', params: { scene: 'scene-a' } }),
      expect.objectContaining({ method: 'robot.grasp', params: { scene: 'scene-a', target: 'cup' } }),
    ]))
  })

  it('fails plugin loading when the endpoint reports another scene', async () => {
    const rpc = await endpoint({ 'system.health': { scene: 'scene-b' } })
    const ctx = new Context()
    await expect(ctx.plugin(CaptwinGateway, { endpoint: rpc.url, scene: 'scene-a' }))
      .rejects.toThrow(/different scene/)
  })

  it('reports caller cancellation separately and preserves the fetch cause', async () => {
    const caller = new AbortController()
    const cause = new Error('caller cancelled')
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      if (fetchMock.mock.calls.length === 1) return jsonResponse({ jsonrpc: '2.0', id: 1, result: { scene: 'scene-a' } })
      return await new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => { reject(cause) }, { once: true })
      })
    })
    vi.stubGlobal('fetch', fetchMock)
    const ctx = new Context()
    await ctx.plugin(CaptwinGateway, { endpoint: 'http://captwin.test', scene: 'scene-a' })

    const running = ctx.captwin.cameraGrab('wrist-rgb', caller.signal)
    caller.abort(cause)
    const error = await rejectionOf(running)
    expect(error.message).toContain('aborted')
    expect(error.cause).toBe(cause)
  })

  it('reports the configured deadline separately and preserves the fetch cause', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      if (fetchMock.mock.calls.length === 1) return jsonResponse({ jsonrpc: '2.0', id: 1, result: { scene: 'scene-a' } })
      return await new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const reason: unknown = init.signal?.reason
          reject(reason instanceof Error ? reason : new Error(String(reason)))
        }, { once: true })
      })
    })
    vi.stubGlobal('fetch', fetchMock)
    const ctx = new Context()
    await ctx.plugin(CaptwinGateway, { endpoint: 'http://captwin.test', scene: 'scene-a', timeoutMs: 5 })

    const error = await rejectionOf(ctx.captwin.cameraGrab('wrist-rgb'))
    expect(error.message).toContain('timed out')
    expect(error.cause).toBeInstanceOf(Error)
    if (error.cause instanceof Error) expect(error.cause.name).toBe('TimeoutReason')
  })

  it('releases a non-successful HTTP response body before throwing', async () => {
    const cancel = vi.fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('stream closed'))
    const fetchMock = vi.fn(async (): Promise<Response> => {
      if (fetchMock.mock.calls.length === 1) return jsonResponse({ jsonrpc: '2.0', id: 1, result: { scene: 'scene-a' } })
      return { ok: false, status: 503, body: { cancel } } as unknown as Response
    })
    vi.stubGlobal('fetch', fetchMock)
    const ctx = new Context()
    await ctx.plugin(CaptwinGateway, { endpoint: 'http://captwin.test', scene: 'scene-a' })

    await expect(ctx.captwin.cameraGrab('wrist-rgb')).rejects.toThrow(/HTTP 503/)
    await expect(ctx.captwin.cameraGrab('wrist-rgb')).rejects.toThrow(/HTTP 503/)
    expect(cancel).toHaveBeenCalledTimes(2)
  })

  it('keeps the transport cause for an ordinary endpoint failure', async () => {
    const cause = new Error('socket closed')
    const fetchMock = vi.fn(async (): Promise<Response> => {
      if (fetchMock.mock.calls.length === 1) return jsonResponse({ jsonrpc: '2.0', id: 1, result: { scene: 'scene-a' } })
      throw cause
    })
    vi.stubGlobal('fetch', fetchMock)
    const ctx = new Context()
    await ctx.plugin(CaptwinGateway, { endpoint: 'http://captwin.test', scene: 'scene-a' })

    const error = await rejectionOf(ctx.captwin.cameraGrab('wrist-rgb'))
    expect(error.message).toContain('unreachable')
    expect(error.cause).toBe(cause)
  })
})
