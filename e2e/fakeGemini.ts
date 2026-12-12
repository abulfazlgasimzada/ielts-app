import { createServer } from 'node:http'
import type { Server } from 'node:http'

export const FAKE_KEY = 'fake-gemini-key-for-e2e-1234567890'

const grade = {
  taskResponse: {
    band: 7,
    comment: 'You give a clear overview and support it with accurate figures from the chart.'
  },
  coherence: {
    band: 7,
    comment: 'The essay moves logically from the overview to the details, with clear linking.'
  },
  lexical: {
    band: 6.5,
    comment: 'Good range of words for describing trends, with a few awkward choices.'
  },
  grammar: {
    band: 6.5,
    comment: 'Mostly accurate, with some slips in articles and complex sentences.'
  },
  strengths: ['Clear overview of the main trend'],
  improvements: [
    'Check article use',
    'Vary the linking words',
    'Compare more of the figures directly'
  ]
}

export type FakeGemini = {
  url: string
  /** The next generateContent call answers 429, then the server goes back to normal. */
  failNextGrade(): void
  gradeCalls(): number
  close(): Promise<void>
}

export async function startFakeGemini(): Promise<FakeGemini> {
  let failNext = false
  let calls = 0

  const server: Server = createServer((req, res) => {
    const send = (status: number, body: unknown): void => {
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(JSON.stringify(body))
    }
    req.resume()
    if (req.headers['x-goog-api-key'] !== FAKE_KEY) {
      send(400, { error: { message: 'API key not valid. Please pass a valid API key.' } })
      return
    }
    const path = (req.url ?? '').split('?')[0]
    if (req.method === 'GET' && path === '/v1beta/models') {
      send(200, {
        models: [
          {
            name: 'models/gemini-fake-flash',
            supportedGenerationMethods: ['generateContent', 'countTokens']
          }
        ]
      })
      return
    }
    if (req.method === 'POST' && /^\/v1beta\/models\/[^/]+:generateContent$/.test(path)) {
      calls += 1
      if (failNext) {
        failNext = false
        send(429, { error: { message: 'Quota exceeded' } })
        return
      }
      send(200, {
        candidates: [
          {
            content: { parts: [{ text: JSON.stringify(grade) }] },
            finishReason: 'STOP'
          }
        ]
      })
      return
    }
    send(404, { error: { message: 'not found' } })
  })

  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('fake Gemini has no port')

  return {
    url: `http://127.0.0.1:${address.port}`,
    failNextGrade: () => {
      failNext = true
    },
    gradeCalls: () => calls,
    close: () => new Promise<void>((done) => server.close(() => done()))
  }
}
