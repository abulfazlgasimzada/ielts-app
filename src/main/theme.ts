// Window chrome colours. The first two match --bg and --text in tokens.css (light and dark).
export type ChromeColors = { background: string; symbol: string }

export const TITLE_BAR_HEIGHT = 36

export function chromeColors(dark: boolean): ChromeColors {
  return dark
    ? { background: '#1c1c1e', symbol: '#f5f5f7' }
    : { background: '#f5f5f7', symbol: '#1d1d1f' }
}
