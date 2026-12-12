export type GeminiError =
  'invalid-key' | 'model' | 'quota' | 'offline' | 'timeout' | 'blocked' | 'bad-response'

export const MODEL_NAME_PATTERN = /^[a-z0-9.-]{0,80}$/
