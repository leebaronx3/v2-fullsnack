const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(message, status, fields = {}) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

export const fileUrl = src => `${BASE}/public/${src}`
export const assetsUrl = projectId => `${BASE}/api/projects/${projectId}/assets`

export async function api(path, { method = 'GET', body, signal } = {}) {
  const isForm = body instanceof FormData
  let res
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method,
      signal,
      credentials: 'include',
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: body && !isForm ? JSON.stringify(body) : body
    })
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0)
  }
  if (res.status === 204) return null
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(data?.message || 'The server did not answer properly. Try again in a moment.', res.status, data?.fields)
  return data
}
