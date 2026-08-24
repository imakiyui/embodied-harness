/** Package-owned invariant companion for the fixture object-pose provider. */

import type { Context } from '@deepseek-ai/cordis'
import type { InvariantInstaller } from '@deepseek-ai/dsh-invariants'

const PACKAGE_NAME = '@deepseek-ai/dsh-experimental-object-pose-fixture'

/** Cordis companion plugin name. */
export const name = 'object-pose-fixture-invariant'
/** Service required before the companion can reserve package ownership. */
export const inject = ['invariants']

/** No runtime invariant: this provider is a fixture lookup with no session log. */
const install: InvariantInstaller = () => {}

/**
 * Register the fixture pose invariant companion.
 * @param ctx - Cordis context carrying the invariant service.
 * @returns the installed registration's disposer after setup succeeds.
 */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
