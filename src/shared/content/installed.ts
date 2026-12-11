export type InstalledTest = {
  id: string
  title: string
  kind: 'academic' | 'general'
  version: number
  sections: string[]
  valid: boolean
  errors: string[]
  examEligible: boolean
}
