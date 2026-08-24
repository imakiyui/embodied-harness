/** Package-owned invariant companion for the Captwin pose provider. */

import type { Context } from '@deepseek-ai/cordis'
import type { InvariantInstaller } from '@deepseek-ai/dsh-invariants'

const PACKAGE_NAME = '@deepseek-ai/dsh-experimental-object-pose-captwin'

/** Cordis companion plugin name. */
export const name = 'object-pose-captwin-invariant'
/** Service required before the companion can reserve package ownership. */
export const inject = ['invariants']
/** No runtime invariant: this provider performs one validated lookup and writes no durable state. */
const install: InvariantInstaller = () => {}

/**
 * Register the Captwin pose invariant companion.
 * @param ctx - Cordis context carrying the invariant service.
 * @returns the installed registration's disposer after setup succeeds.
 */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
