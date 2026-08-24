/** Package-owned invariant companion for the Captwin JSON-RPC gateway. */

import type { Context } from '@deepseek-ai/cordis'
import type { InvariantInstaller } from '@deepseek-ai/dsh-invariants'

const PACKAGE_NAME = '@deepseek-ai/dsh-experimental-captwin-bridge'

/** Cordis companion plugin name. */
export const name = 'captwin-bridge-invariant'
/** Service required before the companion can reserve package ownership. */
export const inject = ['invariants']

/** No runtime invariant: load-time health and per-response validation own the gateway's external relationships. */
const install: InvariantInstaller = () => {}

/**
 * Register the Captwin bridge invariant companion.
 * @param ctx - Cordis context carrying the invariant service.
 * @returns the installed registration's disposer after setup succeeds.
 */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
