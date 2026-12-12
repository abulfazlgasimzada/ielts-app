export type HttpLike = (
  url: string,
  init: {
    method: 'GET' | 'POST'
    headers: Record<string, string>
    body?: string
    signal: AbortSignal
  }
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>
