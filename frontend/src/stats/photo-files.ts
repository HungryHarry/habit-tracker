import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { DayPhoto } from '../today/entries-api'

/** Photos loaded ahead of the shown one, so closing early does not load the whole series */
const LOAD_AHEAD = 5

/** Signed links differ every time, but the path in the storage names one file for good. */
const pathOf = (photo: DayPhoto) => new URL(photo.url).pathname

/**
 * Loads a photo at most once while the app is open, because every download counts
 * towards the monthly transfer limit of the storage (ADR-16). Kept in memory only
 * and dropped with all other data on sign-out and after a tracker reset.
 */
export function usePhotoLoader() {
  const queryClient = useQueryClient()
  return useCallback(
    (photo: DayPhoto): Promise<Blob> =>
      queryClient.fetchQuery({
        queryKey: ['entries', 'photo-file', pathOf(photo)],
        queryFn: async () => {
          const response = await fetch(photo.url)
          if (!response.ok) throw new Error(`Photo request failed with status ${response.status}`)
          return response.blob()
        },
        staleTime: Infinity,
        gcTime: Infinity,
        retry: 1,
      }),
    [queryClient],
  )
}

/** Local links to the photos around `index`; `null` for one that could not be loaded. */
export function usePhotoLinks(photos: DayPhoto[], index: number): (string | null | undefined)[] {
  const load = usePhotoLoader()
  const [links, setLinks] = useState<Record<string, string | null>>({})
  const requested = useRef(new Set<string>())
  const [created] = useState<string[]>(() => [])
  const mounted = useRef(false)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      created.forEach((link) => URL.revokeObjectURL(link))
    }
  }, [created])

  useEffect(() => {
    for (const photo of photos.slice(index, index + 1 + LOAD_AHEAD)) {
      const path = pathOf(photo)
      if (requested.current.has(path)) continue
      requested.current.add(path)
      load(photo).then(
        (file) => {
          if (!mounted.current) return
          const link = URL.createObjectURL(file)
          created.push(link)
          setLinks((previous) => ({ ...previous, [path]: link }))
        },
        () => {
          if (mounted.current) setLinks((previous) => ({ ...previous, [path]: null }))
        },
      )
    }
  }, [photos, index, load, created])

  return photos.map((photo) => links[pathOf(photo)])
}
