/**
 * JSON-RPC gateway from Harness capability providers to a running Captwin
 * sidecar. Captwin implementation names do not cross this service.
 * @module @deepseek-ai/dsh-experimental-captwin-bridge
 */

import { Context, Service } from '@deepseek-ai/cordis'
import { deadline, timeoutOf } from '@deepseek-ai/dsh-timeout'
import z from '@deepseek-ai/schemastery'
import type {
  CaptwinGraspResult,
  CaptwinLocatedObject,
  CaptwinProprioception,
  CaptwinRgbFrame,
} from './types.ts'

export type {
  CaptwinGraspResult,
  CaptwinLocatedObject,
  CaptwinProprioception,
  CaptwinRgbFrame,
} from './types.ts'

/** Captwin JSON-RPC endpoint configuration. */
export interface Config {
  /** Base URL of the separately started sidecar. */
  readonly endpoint: string
  /** Existing simulator scene passed with every operation. */
  readonly scene: string
  /** Per-request timeout in milliseconds. */
  readonly timeoutMs?: number
}

interface ResolvedConfig extends Config {
  readonly timeoutMs: number
}

/** Loader schema for the Captwin gateway. */
export const Config: z<Config> = z.object({
  endpoint: z.string().required(),
  scene: z.string().required(),
  timeoutMs: z.number().default(30_000),
})

interface JsonRpcResponse {
  readonly jsonrpc?: unknown
  readonly id?: unknown
  readonly result?: unknown
  readonly error?: unknown
}

const CAPTWIN_TIMEOUT = 'CAPTWIN_TIMEOUT'

declare module '@deepseek-ai/cordis' {
  interface Context {
    captwin: CaptwinGateway
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function finiteNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`captwin bridge returned invalid ${field}`)
  }
  return value
}

function nonEmptyString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`captwin bridge returned invalid ${field}`)
  }
  return value
}

/**
 * Release an unsuccessful HTTP response without replacing its status error with
 * a body-stream cleanup error.
 * @param response - unsuccessful response whose body is not part of the RPC contract.
 */
async function discardResponseBody(response: Response): Promise<void> {
  try {
    await response.body?.cancel()
  } catch {
    // The HTTP status remains the authoritative failure when body cancellation fails.
  }
}

/** HTTP JSON-RPC gateway shared by the three Captwin capability providers. */
export default class CaptwinGateway extends Service {
  static Config = Config

  private readonly endpoint: URL
  private readonly scene: string
  private readonly timeoutMs: number
  private nextId = 0

  constructor(ctx: Context, config: Config) {
    super(ctx, 'captwin')
    const resolved = config as ResolvedConfig
    this.endpoint = new URL(resolved.endpoint)
    this.scene = nonEmptyString(resolved.scene, 'configured scene')
    this.timeoutMs = resolved.timeoutMs
    if (!Number.isSafeInteger(this.timeoutMs) || this.timeoutMs <= 0) {
      throw new Error('captwin bridge timeoutMs must be a positive safe integer')
    }
  }

  /** Fail plugin loading unless the endpoint serves the configured scene. */
  protected async [Service.init](): Promise<void> {
    const result = await this.call('system.health', {})
    if (!isRecord(result) || result.scene !== this.scene) {
      throw new Error(`captwin endpoint reported a different scene than ${JSON.stringify(this.scene)}`)
    }
  }

  /**
   * Capture one encoded RGB frame.
   * @param sensorId - sidecar camera identity.
   * @param signal - optional operation cancellation.
   * @returns validated PNG payload and frame metadata.
   */
  async cameraGrab(sensorId: string, signal?: AbortSignal): Promise<CaptwinRgbFrame> {
    const result = await this.call('camera.grab', { sensorId }, signal)
    if (!isRecord(result)) throw new Error('captwin bridge returned invalid camera.grab result')
    return {
      pngBase64: nonEmptyString(result.pngBase64, 'camera.grab pngBase64'),
      width: finiteNumber(result.width, 'camera.grab width'),
      height: finiteNumber(result.height, 'camera.grab height'),
      sensorId: nonEmptyString(result.sensorId, 'camera.grab sensorId'),
      t: finiteNumber(result.t, 'camera.grab t'),
    }
  }

  /**
   * Read one privileged object pose.
   * @param object - simulator object alias.
   * @param signal - optional operation cancellation.
   * @returns a validated pose or explicit unknown result.
   */
  async locateObject(object: string, signal?: AbortSignal): Promise<CaptwinLocatedObject> {
    const result = await this.call('object.locate', { object }, signal)
    if (!isRecord(result)) throw new Error('captwin bridge returned invalid object.locate result')
    const resultObject = nonEmptyString(result.object, 'object.locate object')
    if (result.unknown === true) return { object: resultObject, unknown: true }
    return {
      object: resultObject,
      x: finiteNumber(result.x, 'object.locate x'),
      y: finiteNumber(result.y, 'object.locate y'),
      z: finiteNumber(result.z, 'object.locate z'),
      qw: finiteNumber(result.qw, 'object.locate qw'),
      qx: finiteNumber(result.qx, 'object.locate qx'),
      qy: finiteNumber(result.qy, 'object.locate qy'),
      qz: finiteNumber(result.qz, 'object.locate qz'),
    }
  }

  /**
   * Read current joint positions.
   * @param signal - optional operation cancellation.
   * @returns a validated joint-space sample.
   */
  async proprioception(signal?: AbortSignal): Promise<CaptwinProprioception> {
    const result = await this.call('robot.proprio', {}, signal)
    if (!isRecord(result) || !Array.isArray(result.joints)) {
      throw new Error('captwin bridge returned invalid robot.proprio result')
    }
    return {
      joints: result.joints.map((joint, index) => finiteNumber(joint, `robot.proprio joints[${index}]`)),
      t: finiteNumber(result.t, 'robot.proprio t'),
    }
  }

  /**
   * Run the simulator's semantic grasp.
   * @param target - simulator object alias.
   * @param signal - optional operation cancellation.
   * @returns the validated semantic outcome.
   */
  async grasp(target: string, signal?: AbortSignal): Promise<CaptwinGraspResult> {
    const result = await this.call('robot.grasp', { target }, signal)
    if (!isRecord(result) || !['succeeded', 'failed', 'slip'].includes(String(result.outcome))) {
      throw new Error('captwin bridge returned invalid robot.grasp result')
    }
    return { outcome: result.outcome as CaptwinGraspResult['outcome'] }
  }

  private async call(method: string, params: Record<string, unknown>, signal?: AbortSignal): Promise<unknown> {
    const id = ++this.nextId
    using request = deadline(signal, this.timeoutMs, CAPTWIN_TIMEOUT)
    let response: Response
    try {
      request.signal.throwIfAborted()
      response = await fetch(this.endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id, method, params: { scene: this.scene, ...params } }),
        signal: request.signal,
      })
    } catch (error: unknown) {
      const timeout = timeoutOf(request.signal, CAPTWIN_TIMEOUT)
      if (timeout !== undefined) {
        throw new Error(`captwin ${method} timed out after ${timeout.timeoutMs}ms: ${this.endpoint.href}`, { cause: error })
      }
      if (request.signal.aborted) {
        throw new Error(`captwin ${method} aborted: ${this.endpoint.href}`, { cause: error })
      }
      throw new Error(`captwin endpoint unreachable: ${this.endpoint.href}`, { cause: error })
    }
    if (!response.ok) {
      await discardResponseBody(response)
      throw new Error(`captwin endpoint returned HTTP ${response.status}: ${this.endpoint.href}`)
    }
    const payload = await response.json() as JsonRpcResponse
    if (!isRecord(payload) || payload.jsonrpc !== '2.0' || payload.id !== id) {
      throw new Error('captwin endpoint returned an invalid JSON-RPC envelope')
    }
    if (payload.error !== undefined) {
      const message = isRecord(payload.error) && typeof payload.error.message === 'string'
        ? payload.error.message
        : JSON.stringify(payload.error)
      throw new Error(`captwin ${method} failed: ${message}`)
    }
    return payload.result
  }
}
