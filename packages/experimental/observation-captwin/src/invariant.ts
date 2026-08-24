/** Package-owned invariant companion for the Captwin observation provider. */

import type { Context } from '@deepseek-ai/cordis'
import type { InvariantInstaller } from '@deepseek-ai/dsh-invariants'

const PACKAGE_NAME = '@deepseek-ai/dsh-experimental-observation-captwin'

/** Cordis companion plugin name. */
export const name = 'observation-captwin-invariant'
/** Service required before the companion can reserve package ownership. */
export const inject = ['invariants']
/** No runtime invariant: the observation definition checks committed refs; this provider delegates persistence to attachments. */
const install: InvariantInstaller = () => {}

/**
 * Register the Captwin observation invariant companion.
 * @param ctx - Cordis context carrying the invariant service.
 * @returns the installed registration's disposer after setup succeeds.
 */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
