/**
 * Local observation provider: RGB bytes go through `ctx.attachments`, then
 * `observation/committed` is appended. Fixture files supply mock camera frames.
 * @module @deepseek-ai/dsh-experimental-observation-local
 */

import { readdir, readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import type { ImageMediaType } from '@deepseek-ai/dsh-attachment'
import {
  ObservationError,
  ObservationStore,
  requireSensorId,
} from '@deepseek-ai/dsh-experimental-observation'
import type { CaptureRgbRequest, RgbCommitted } from '@deepseek-ai/dsh-experimental-observation'
import type { Session } from '@deepseek-ai/dsh-session'

const IMAGE_EXTENSIONS: Readonly<Record<string, ImageMediaType>> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
}

/** Local observation backend configuration. */
export interface Config {
  /** Directory of raster frames served by `captureRgb`, in filename order. */
  readonly fixtureDir?: string
  /** Sensor identity used when a caller omits one. */
  readonly defaultSensorId?: string
}

/** Loader schema for the local observation provider. */
export const Config: z<Config> = z.object({
  fixtureDir: z.string(),
  defaultSensorId: z.string().default('wrist-rgb'),
})

/**
 * Resolve a fixture path's declared media type.
 * @param filePath - fixture filename.
 * @returns the declared type, or undefined when the extension is not a raster.
 */
export function fixtureMediaType(filePath: string): ImageMediaType | undefined {
  return IMAGE_EXTENSIONS[extname(filePath).toLowerCase()]
}

/** Attachment-backed observation store with an optional fixture camera. */
export default class LocalObservationStore extends ObservationStore {
  static inject = ['attachments']

  static Config = Config

  /** Validated default sensor used when capture omits an id. */
  override get defaultSensorId(): string {
    return this.sensorId
  }

  private readonly sensorId: string
  private readonly fixtureDir: string | undefined
  private fixtureIndex = 0
  private fixtureNames: readonly string[] | undefined

  constructor(ctx: Context, config: Config = {}) {
    super(ctx)
    this.fixtureDir = config.fixtureDir
    this.sensorId = requireSensorId(config.defaultSensorId ?? 'wrist-rgb')
  }

  /**
   * Read the next fixture raster for the sensor and commit it.
   * @param session - live session that will own the event.
   * @param request - sensor to capture.
   * @returns the durable observation after persist-before-event.
   */
  async captureRgb(session: Session, request: CaptureRgbRequest): Promise<RgbCommitted> {
    const sensorId = requireSensorId(request.sensorId)
    const fixture = await this.nextFixture()
    return this.commitRgb(session, {
      sensorId,
      data: fixture.data,
      mediaType: fixture.mediaType,
      name: fixture.name,
    })
  }

  /**
   * Load the next unused fixture file from `fixtureDir`.
   * @returns encoded bytes and declared media type.
   */
  private async nextFixture(): Promise<{ data: Uint8Array; mediaType: ImageMediaType; name: string }> {
    if (this.fixtureDir === undefined) {
      throw new ObservationError('captureRgb requires fixtureDir on the local observation provider', 'OBSERVATION_NO_SOURCE')
    }
    const names = this.fixtureNames ?? await this.loadFixtureNames()
    const name = names[this.fixtureIndex]
    if (name === undefined) {
      throw new ObservationError('fixture directory has no remaining RGB frames', 'OBSERVATION_SOURCE_EXHAUSTED')
    }
    this.fixtureIndex += 1
    const mediaType = fixtureMediaType(name)
    if (mediaType === undefined) {
      throw new ObservationError(`fixture file has unsupported RGB extension: ${name}`, 'OBSERVATION_NO_SOURCE')
    }
    const data = new Uint8Array(await readFile(join(this.fixtureDir, name)))
    return { data, mediaType, name }
  }

  /**
   * List raster filenames in `fixtureDir` once, in sorted order.
   * @returns fixture filenames that declare an image extension.
   */
  private async loadFixtureNames(): Promise<readonly string[]> {
    const fixtureDir = this.fixtureDir
    if (fixtureDir === undefined) {
      throw new ObservationError('captureRgb requires fixtureDir on the local observation provider', 'OBSERVATION_NO_SOURCE')
    }
    const entries = await readdir(fixtureDir)
    const names = entries.filter(name => fixtureMediaType(name) !== undefined).sort()
    if (names.length === 0) {
      throw new ObservationError('fixture directory contains no PNG/JPEG/WebP/GIF frames', 'OBSERVATION_NO_SOURCE')
    }
    this.fixtureNames = names
    return names
  }
}
