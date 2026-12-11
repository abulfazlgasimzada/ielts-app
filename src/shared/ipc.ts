export type InstallReport = {
  installed: string[]
  failed: { id: string; error: string }[]
}
