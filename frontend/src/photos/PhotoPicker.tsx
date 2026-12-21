import { useRef, type ReactNode } from 'react'

type PhotoPickerProps = {
  onPick: (file: File) => void
  /** Opens the camera directly on phones (`capture`); otherwise the gallery. */
  camera?: boolean
  disabled?: boolean
  className: string
  children: ReactNode
}

/** A button that opens the file or camera picker for one image. */
export function PhotoPicker({ onPick, camera = false, disabled, className, children }: PhotoPickerProps) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" disabled={disabled} onClick={() => input.current?.click()} className={className}>
        {children}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture={camera ? 'environment' : undefined}
        hidden
        data-testid={camera ? 'camera-input' : 'gallery-input'}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) onPick(file)
        }}
      />
    </>
  )
}
