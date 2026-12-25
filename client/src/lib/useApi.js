import { useCallback, useEffect, useState } from 'react'
import { api } from './api'

// Loads a path and keeps the previous data on screen while a new path loads.
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!path) return undefined
    const controller = new AbortController()
    setState(s => ({ ...s, loading: true }))
    api(path, { signal: controller.signal })
      .then(data => setState({ data, error: null, loading: false }))
      .catch(error => {
        if (error.name !== 'AbortError') setState({ data: null, error, loading: false })
      })
    return () => controller.abort()
  }, [path, version])

  const reload = useCallback(() => setVersion(v => v + 1), [])
  const setData = useCallback(update => setState(s => ({ ...s, data: update(s.data) })), [])
  return { ...state, reload, setData }
}
