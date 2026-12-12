import { countEssayWords, writingGradeSchema, type WritingGrade } from '../../shared/writing'
import type { GeminiError } from '../../shared/gemini'
import { buildGradeRequest, type GradeInput } from './prompt'

export const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com'
const TIMEOUT_MS = 60_000

export type HttpLike = (
  url: string,
  init: {
    method: 'GET' | 'POST'
    headers: Record<string, string>
    body?: string
    signal: AbortSignal
  }
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>

export type { GeminiError }

const MESSAGES: Record<GeminiError, string> = {
  'invalid-key': 'Gemini did not accept the API key',
  model: 'Gemini could not find the selected model',
  quota: 'The Gemini free limit has been reached for now',
  offline: 'Could not reach Gemini. Check your internet connection',
  timeout: 'Gemini took too long to answer',
  blocked: 'Gemini declined to grade this text',
  'bad-response': 'Gemini sent an answer the app could not use'
}

export class GeminiFailure extends Error {
  code: GeminiError
  constructor(code: GeminiError) {
    super(MESSAGES[code])
    this.name = 'GeminiFailure'
    this.code = code
  }
}

type Options = { baseUrl?: string; timeoutMs?: number }

type ErrorBody = { error?: { message?: unknown; details?: unknown } }

function isInvalidKey(body: unknown): boolean {
  const err = (body as ErrorBody | null)?.error
  if (!err) return false
  if (typeof err.message === 'string' && /api key/i.test(err.message)) return true
  return (
    Array.isArray(err.details) &&
    err.details.some((d) => (d as { reason?: unknown } | null)?.reason === 'API_KEY_INVALID')
  )
}

async function failFromResponse(res: { status: number; json(): Promise<unknown> }): Promise<never> {
  let body: unknown = null
  try {
    body = await res.json()
  } catch {
    // an error page that is not JSON is fine, the status is enough
  }
  if (res.status === 401 || res.status === 403) throw new GeminiFailure('invalid-key')
  if (res.status === 400 && isInvalidKey(body)) throw new GeminiFailure('invalid-key')
  if (res.status === 404) throw new GeminiFailure('model')
  if (res.status === 429) throw new GeminiFailure('quota')
  throw new GeminiFailure('bad-response')
}

function isAbort(err: unknown): boolean {
  return (err as { name?: string } | null)?.name === 'AbortError'
}

async function send(
  http: HttpLike,
  url: string,
  init: { method: 'GET' | 'POST'; headers: Record<string, string>; body?: string },
  timeoutMs: number
): Promise<unknown> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    let res: Awaited<ReturnType<HttpLike>>
    try {
      res = await http(url, { ...init, signal: controller.signal })
    } catch (err) {
      // never pass the original error on: it could mention the request
      throw new GeminiFailure(isAbort(err) || controller.signal.aborted ? 'timeout' : 'offline')
    }
    if (!res.ok) await failFromResponse(res)
    try {
      return await res.json()
    } catch (err) {
      throw new GeminiFailure(
        isAbort(err) || controller.signal.aborted ? 'timeout' : 'bad-response'
      )
    }
  } finally {
    clearTimeout(timer)
  }
}

export async function listModels(
  http: HttpLike,
  key: string,
  options: Options = {}
): Promise<string[]> {
  const base = options.baseUrl ?? GEMINI_BASE_URL
  const body = (await send(
    http,
    `${base}/v1beta/models?pageSize=1000`,
    { method: 'GET', headers: { 'x-goog-api-key': key } },
    options.timeoutMs ?? TIMEOUT_MS
  )) as { models?: { name?: unknown; supportedGenerationMethods?: unknown }[] } | null
  if (!body || !Array.isArray(body.models)) throw new GeminiFailure('bad-response')
  return body.models
    .filter(
      (m) =>
        typeof m.name === 'string' &&
        Array.isArray(m.supportedGenerationMethods) &&
        m.supportedGenerationMethods.includes('generateContent')
    )
    .map((m) => (m.name as string).replace(/^models\//, ''))
}

function version(name: string): number {
  const match = /(\d+(?:\.\d+)?)/.exec(name)
  return match ? parseFloat(match[1]) : 0
}

export function pickModel(names: string[]): string | null {
  const byVersion = (a: string, b: string): number => version(b) - version(a)
  const plain = names
    .filter((n) => /flash/.test(n) && !/lite|image|tts|live|embedding/.test(n))
    .sort(byVersion)
  if (plain.length > 0) return plain[0]
  const anyFlash = names.filter((n) => /flash/.test(n)).sort(byVersion)
  if (anyFlash.length > 0) return anyFlash[0]
  return names[0] ?? null
}

function stripFences(text: string): string {
  const trimmed = text.trim()
  const match = /^```[a-zA-Z]*\s*\n?([\s\S]*?)\n?```$/.exec(trimmed)
  return match ? match[1].trim() : trimmed
}

type Reply = {
  promptFeedback?: { blockReason?: unknown }
  candidates?: { content?: { parts?: { text?: unknown }[] }; finishReason?: unknown }[]
}

export async function gradeEssay(
  http: HttpLike,
  key: string,
  model: string,
  input: GradeInput,
  options: Options = {}
): Promise<WritingGrade> {
  const base = options.baseUrl ?? GEMINI_BASE_URL
  const reply = (await send(
    http,
    `${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify(buildGradeRequest(input))
    },
    options.timeoutMs ?? TIMEOUT_MS
  )) as Reply | null

  if (reply?.promptFeedback?.blockReason) throw new GeminiFailure('blocked')
  const candidate = reply?.candidates?.[0]
  if (!candidate) throw new GeminiFailure('blocked')
  if (candidate.finishReason !== 'STOP') throw new GeminiFailure('bad-response')

  const text = (candidate.content?.parts ?? [])
    .map((p) => (typeof p.text === 'string' ? p.text : ''))
    .join('')
  if (text.length > 200_000) throw new GeminiFailure('bad-response')
  let json: unknown
  try {
    json = JSON.parse(stripFences(text))
  } catch {
    throw new GeminiFailure('bad-response')
  }
  const parsed = writingGradeSchema.safeParse({
    ...roundBands(json),
    model,
    gradedAt: new Date().toISOString(),
    wordCount: input.wordCount > 0 ? input.wordCount : countEssayWords(input.essay)
  })
  if (!parsed.success) throw new GeminiFailure('bad-response')
  return parsed.data
}

const CRITERIA = ['taskResponse', 'coherence', 'lexical', 'grammar']

// the model sometimes answers 6.3 or 9.5, so snap to the nearest half band first
function roundBands(json: unknown): object {
  if (typeof json !== 'object' || json === null) return {}
  const out: Record<string, unknown> = { ...json }
  for (const name of CRITERIA) {
    const c = out[name]
    if (typeof c === 'object' && c !== null && 'band' in c) {
      const b = (c as { band: unknown }).band
      if (typeof b === 'number' && Number.isFinite(b)) {
        out[name] = { ...c, band: Math.min(9, Math.max(0, Math.round(b * 2) / 2)) }
      }
    }
  }
  return out
}
