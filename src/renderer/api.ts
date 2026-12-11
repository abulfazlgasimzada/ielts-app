import type { IeltsApi } from '../shared/ipc'

declare global {
  interface Window {
    ielts: IeltsApi
  }
}

export const api = window.ielts
