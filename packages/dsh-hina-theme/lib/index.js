/**
 * dsh-hina-theme — host half.
 *
 * The theme itself is browser-side (lib/client.js): a palette overlay applied through
 * the `theme` service. This entry exists so the bundle composes into the profile and
 * the module system scans the package as a browser plugin.
 */

export const name = 'dsh-hina-theme'

export const inject = []

/** @param {import('cordis').Context} _ctx */
export function apply(_ctx) {}
