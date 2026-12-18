export type Prefs = {
  dir: string
  path: string
  bg: string
  themeId: string
  preset: string
  colorMap: Record<string, string>
  exportDir: string
  size: number
}

declare module 'claude-code' {
  interface PluginState {
    'lottie-lab': { prefs: Shaped<Prefs> }
  }
}
