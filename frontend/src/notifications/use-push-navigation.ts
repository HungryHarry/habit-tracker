import { useEffect } from 'react'
import { useNavigate } from 'react-router'

/** Opens the page a tapped push message belongs to when the app is already running (see public/sw.js). */
export function usePushNavigation(): void {
  const navigate = useNavigate()
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const { serviceWorker } = navigator
    const open = (event: MessageEvent<{ type?: string; path?: string }>) => {
      if (event.data?.type === 'open' && event.data.path?.startsWith('/')) void navigate(event.data.path)
    }
    serviceWorker.addEventListener('message', open)
    return () => serviceWorker.removeEventListener('message', open)
  }, [navigate])
}
