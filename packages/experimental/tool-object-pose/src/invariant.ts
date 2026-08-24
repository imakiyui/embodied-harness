/** Package-owned invariant companion for the object-pose tool consumer. */

import type { Context } from '@deepseek-ai/cordis'
import type { InvariantInstaller } from '@deepseek-ai/dsh-invariants'

const PACKAGE_NAME = '@deepseek-ai/dsh-experimental-tool-object-pose'

/** Cordis companion plugin name. */
export const name = 'tool-object-pose-invariant'
/** Invariant registry dependency. */
export const inject = ['invariants']

/** No runtime invariant: the object-pose service owns catalog membership. */
const install: InvariantInstaller = () => {}

/**
 * Register this package's invariant ownership.
 * @param ctx - Cordis context carrying the invariant service.
 * @returns the installed registration's disposer after setup succeeds.
 */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
