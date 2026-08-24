import { copyFile, mkdir, readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { LOADER_SMOKE_TEST_TIMEOUT_MS, runLoaderSmoke } from '@deepseek-ai/dsh-loader-smoke'
import { describe, expect, it } from 'vitest'

const binScript = fileURLToPath(new URL('./fixtures/headless-driver.ts', import.meta.url))
const tsconfigPath = fileURLToPath(new URL('../../../tsconfig.json', import.meta.url))
const framePath = fileURLToPath(new URL('./fixtures/embodied/assets/frame.png', import.meta.url))

interface JsonRecord {
  type?: string
  data?: Record<string, unknown>
}

async function persistedEvents(cwd: string): Promise<JsonRecord[]> {
  const files = (await readdir(join(cwd, '.sessions'), { recursive: true }))
    .filter(file => file.endsWith('.jsonl'))
  if (files.length !== 1) throw new Error(`embodied snapshot persisted ${files.length} session logs`)
  const content = await readFile(join(cwd, '.sessions', files[0]!), 'utf8')
  return content.split('\n').filter(Boolean).map(line => JSON.parse(line) as JsonRecord)
}

describe('embodied capability snapshot', () => {
  it('runs the semantic grasp loop through fixture providers', async () => {
    let projection: unknown
    const configPath = fileURLToPath(new URL('../embodied-sim.cordis.snapshot.yml', import.meta.url))
    const result = await runLoaderSmoke({
      label: 'embodied fixture snapshot',
      tempDirPrefix: 'headless-snapshot-embodied-',
      binScript,
      libBinScript: binScript,
      configPath,
      binArgs: [configPath, 'Locate and grasp the cup.'],
      tsconfigPath,
      env: {
        DSH_SNAPSHOT: 'embodied',
        NODE_OPTIONS: [process.env.NODE_OPTIONS, '--disable-warning=ExperimentalWarning'].filter(Boolean).join(' '),
      },
      prepare: async (cwd) => {
        await mkdir(join(cwd, 'fixtures'), { recursive: true })
        await copyFile(framePath, join(cwd, 'fixtures', 'frame.png'))
      },
      inspect: async (cwd) => {
        const events = await persistedEvents(cwd)
        projection = {
          calls: events.filter(event => event.type === 'tool/call').map(event => event.data?.name),
          observations: events.filter(event => event.type === 'observation/committed').length,
          logHasBase64: JSON.stringify(events).includes('iVBORw0KGgo'),
          skillEvents: events.filter(event => event.type?.startsWith('skill/')).map(event => event.type),
        }
      },
    })
    expect(result.stderr).toBe('')
    expect(JSON.parse(result.stdout.trim().split('\n').at(-1)!)).toMatchObject({
      type: 'result',
      output: 'EMBODIED_LOOP_OK: located and grasped cup.',
    })
    expect(projection).toEqual({
      calls: ['inspect_rgb', 'locate_object', 'execute_grasp'],
      observations: 1,
      logHasBase64: false,
      skillEvents: ['skill/started', 'skill/contact', 'skill/ended'],
    })
  }, LOADER_SMOKE_TEST_TIMEOUT_MS)
})
