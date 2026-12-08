/**
 * dsh-hina-pet — host half.
 *
 * The pet itself is browser-side (lib/client.js). This entry exists so the bundle
 * composes into the profile and the module system scans the package as a browser
 * plugin, serving /plugins/dsh-hina-pet/client.js.
 */

export const name = 'dsh-hina-pet'

export const inject = []

/** @param {import('cordis').Context} _ctx */
export function apply(_ctx) {}
