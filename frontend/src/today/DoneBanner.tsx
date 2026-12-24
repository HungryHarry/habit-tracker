import { useEffect, useRef } from 'react'
import { fireConfetti, flyUnicorn, recoil } from './celebrate'

/** Every 7th tap on the button also sends the unicorn */
const TAPS_FOR_UNICORN = 7

/** "Tag geschafft!" with a button for more confetti (wireframe 7). `celebrate` fires the first burst by itself. */
export function DoneBanner({ celebrate }: { celebrate: boolean }) {
  const button = useRef<HTMLButtonElement>(null)
  const celebrated = useRef(false)
  const taps = useRef(0)

  function fire() {
    if (!button.current) return
    if (button.current.firstElementChild) recoil(button.current.firstElementChild)
    fireConfetti(button.current)
  }

  useEffect(() => {
    if (!celebrate || celebrated.current) return
    celebrated.current = true
    fire()
  }, [celebrate])

  function onTap() {
    fire()
    taps.current++
    if (taps.current % TAPS_FOR_UNICORN === 0) flyUnicorn()
  }

  return (
    <section className="mt-5 flex flex-col items-center gap-2.5 rounded-[20px] bg-accent px-6 py-7 text-center text-white">
      <button
        ref={button}
        type="button"
        onClick={onTap}
        aria-label="Konfetti abfeuern"
        className="flex size-16 touch-manipulation items-center justify-center rounded-full bg-white text-accent focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-white"
      >
        <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8.1 9L3.2 20.8 15 15.9" />
          <ellipse cx="11.55" cy="12.45" rx="4.9" ry="2" transform="rotate(45 11.55 12.45)" />
          <path d="M5.9 14.4l3.7 3.7" />
          <path d="M13.4 8.2c-.9-1.8-.3-3.6 1.3-4.9" />
          <path d="M15.8 10.6c1.8.9 3.6.3 4.9-1.3" />
          <path d="M15.4 8.6l3.4-3.4" />
          <path d="M9.4 4.4h.01" />
          <path d="M19.6 14.6h.01" />
          <path d="M21 3h.01" />
        </svg>
      </button>
      <h2 className="mt-1.5 text-2xl font-bold">Tag geschafft!</h2>
      <p className="text-[15px]">Alle 5 Aufgaben erledigt. Morgen geht es weiter.</p>
    </section>
  )
}
