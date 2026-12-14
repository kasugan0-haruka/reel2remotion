export const templates = [
  ['Prism', 'Glass product reveal', '12s'],
  ['Terminal', 'Developer walkthrough', '20s'],
  ['Gallery', 'Portfolio lookbook', '16s'],
  ['Cascade', 'Feature sequence', '18s'],
  ['Signal', 'Metrics and milestones', '14s'],
  ['Afterglow', 'Launch countdown', '10s'],
]

export function checkoutURL(raw: string) {
  try {
    const u = new URL(raw)
    if (
      u.protocol === 'https:' &&
      (u.hostname === 'creem.io' || u.hostname.endsWith('.creem.io')) &&
      !u.username &&
      !u.password &&
      u.pathname.length > 1
    )
      return u.href
  } catch {
    /* Unconfigured builds show the pack manifest. */
  }
  return null
}
