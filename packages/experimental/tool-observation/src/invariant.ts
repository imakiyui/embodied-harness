/** Package-owned invariant companion for the observation tool consumer. */

import type { Context } from '@deepseek-ai/cordis'
import type { InvariantInstaller } from '@deepseek-ai/dsh-invariants'

const PACKAGE_NAME = '@deepseek-ai/dsh-experimental-tool-observation'

/** Cordis companion plugin name. */
export const name = 'tool-observation-invariant'
/** Invariant registry dependency. */
export const inject = ['invariants']

/** No runtime invariant: the observation service owns durable reference relations. */
const install: InvariantInstaller = () => {}

/**
 * Register this package's invariant ownership.
 * @param ctx - Cordis context carrying the invariant service.
 * @returns the installed registration's disposer after setup succeeds.
 */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
