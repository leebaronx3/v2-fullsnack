import type { ApiProblem } from '@shared/api';

const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export class ApiError extends Error {
  readonly status: number;
  readonly fields: Record<string, string>;

  constructor(message: string, status: number, fields: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

/** The live demo has no server: an API that runs in the browser answers instead. */
export const DEMO = import.meta.env.VITE_DEMO === 'true';

// In the demo, a picture is kept as a complete address of its own.
export const fileUrl = (src: string) => (src.startsWith('data:') ? src : `${BASE}/public/${src}`);
export const assetsUrl = (projectId: number) => `${BASE}/api/projects/${projectId}/assets`;

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: FormData | object;
  signal?: AbortSignal;
}

/** T is the shape from shared/api.ts that the server promises for this path. */
export async function api<T = null>(
  path: string,
  { method = 'GET', body, signal }: Options = {},
): Promise<T> {
  if (DEMO) {
    const { handle } = await import('../demo/backend');
    signal?.throwIfAborted();
    return handle<T>(method, path, body);
  }
  const isForm = body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method,
      signal,
      credentials: 'include',
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: isForm ? body : body && JSON.stringify(body),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
  }
  if (res.status === 204) return null as T;
  const data: unknown = await res.json().catch(() => undefined);
  if (res.ok && data !== undefined) return data as T;
  const problem = data as ApiProblem | undefined;
  throw new ApiError(
    problem?.message ?? 'The server did not answer properly. Try again in a moment.',
    res.status,
    problem?.fields,
  );
}
