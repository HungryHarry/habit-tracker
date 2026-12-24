/**
 * Confetti and a unicorn over the whole screen (wireframe 7). Everything is
 * drawn into a layer above the page that ignores taps and removes itself.
 */
const PIECES = 48
/** Upper limit for bursts at the same time, so fast tapping stays smooth */
const MAX_BURSTS = 20
const COLORS = ['#FFD23F', '#FF5FA2', '#2EC4B6', '#FF8A3D', '#D9A6F2']

let activeBursts = 0

const prefersLessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Old browsers without the Web Animations API just get no show. */
const canAnimate = () => typeof Element.prototype.animate === 'function'

function addLayer(name: string): HTMLElement {
  const layer = document.createElement('div')
  layer.dataset.celebration = name
  layer.setAttribute('aria-hidden', 'true')
  layer.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:50'
  document.body.append(layer)
  return layer
}

/** One burst of confetti out of `origin`. */
export function fireConfetti(origin: Element): void {
  if (!canAnimate() || activeBursts >= MAX_BURSTS) return
  const still = prefersLessMotion()
  const box = origin.getBoundingClientRect()
  const layer = addLayer('confetti')
  activeBursts++

  const animations = Array.from({ length: PIECES }, (_, i) => {
    const round = i % 3 === 0
    const piece = document.createElement('span')
    piece.style.cssText = `position:absolute;left:${box.left + box.width / 2}px;top:${Math.max(box.top + box.height * 0.375, 0)}px;width:${round ? 8 : 6}px;height:${round ? 8 : 12}px;border-radius:${round ? 4 : 1}px;background:${COLORS[i % COLORS.length]};opacity:0`
    layer.append(piece)
    return dropPiece(piece, still)
  })

  void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
    layer.remove()
    activeBursts--
  })
}

/** Shapes and timing are taken from the wireframe. */
function dropPiece(piece: Element, still: boolean): Animation {
  const x = -90 + Math.random() * 270
  const up = -(60 + Math.random() * 130)
  const down = 160 + Math.random() * 300
  const spin = (Math.random() - 0.5) * 1080
  const peak = `translate(${x * 0.6}px, ${up}px) rotate(${spin * 0.4}deg)`
  if (still) {
    return piece.animate(
      [
        { transform: peak, opacity: 0 },
        { transform: peak, opacity: 1, offset: 0.2 },
        { transform: peak, opacity: 1, offset: 0.7 },
        { transform: peak, opacity: 0 },
      ],
      { duration: 1400 },
    )
  }
  return piece.animate(
    [
      { transform: 'translate(0, 0) rotate(0deg)', opacity: 1, easing: 'cubic-bezier(0.1, 0.7, 0.4, 1)' },
      { transform: peak, opacity: 1, offset: 0.3, easing: 'cubic-bezier(0.5, 0, 0.9, 0.7)' },
      { transform: `translate(${x * 0.95}px, ${up + (down - up) * 0.75}px) rotate(${spin * 0.85}deg)`, opacity: 1, offset: 0.85 },
      { transform: `translate(${x}px, ${down}px) rotate(${spin}deg)`, opacity: 0 },
    ],
    { duration: 1500 + Math.random() * 800, delay: 90 + Math.random() * 80 },
  )
}

const BODY = 'M78 84C78 66 98 64 118 66C130 62 134 48 142 36C148 27 160 28 166 36L178 49C182 55 177 61 170 59L156 55C150 62 149 72 144 84C138 98 120 102 104 100C88 100 78 96 78 84Z'
const LEGS = 'M134 90L156 98L166 90M124 96L142 110L154 108M92 94L76 108L62 104M100 98L90 116L76 118'
const OUTLINE = '#6B0099'

const UNICORN = `
<svg width="220" height="140" viewBox="0 0 220 140" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <g stroke-width="5">${COLORS.map((color, i) => `<path d="M4 ${98 + i * 5}C28 ${66 + i * 5} 48 ${98 + i * 5} 76 ${74 + i * 5}" stroke="${color}"/>`).join('')}</g>
  <path d="${LEGS}" stroke="${OUTLINE}" stroke-width="13"/>
  <path d="${BODY}" fill="#fff" stroke="${OUTLINE}" stroke-width="5"/>
  <path d="${LEGS}" stroke="#fff" stroke-width="8"/>
  <path d="${BODY}" fill="#fff"/>
  <path d="M157 29L178 4L168 36Z" fill="#FFD23F" stroke="${OUTLINE}" stroke-width="2.5"/>
  <path d="M146 33L145 18L156 28Z" fill="#fff" stroke="${OUTLINE}" stroke-width="2.5"/>
  <path d="M152 28C138 24 132 34 134 40C124 42 122 52 126 57C116 58 114 68 122 72C134 70 142 56 146 44C148 38 154 36 152 28Z" fill="#D9A6F2" stroke="${OUTLINE}" stroke-width="2.5"/>
  <path d="M112 80C104 66 88 52 70 48C74 56 74 58 78 62C74 62 72 62 70 62C78 78 96 88 112 80Z" fill="#F5EAFC" stroke="${OUTLINE}" stroke-width="2.5"/>
  <circle cx="160" cy="43" r="2.6" fill="${OUTLINE}"/>
  <path d="M167 54C169 55 171 55 173 54" stroke="${OUTLINE}" stroke-width="2"/>
</svg>`

/** A unicorn that flies over the screen once. */
export function flyUnicorn(): void {
  if (!canAnimate()) return
  const layer = addLayer('unicorn')
  const unicorn = document.createElement('div')
  unicorn.innerHTML = UNICORN
  unicorn.style.cssText = 'position:absolute;left:0;top:35%;width:220px;height:140px'
  layer.append(unicorn)

  const animation = prefersLessMotion()
    ? unicorn.animate(
        [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }].map((frame) => ({
          ...frame,
          transform: `translateX(${(innerWidth - 220) / 2}px)`,
        })),
        { duration: 2000 },
      )
    : unicorn.animate(
        [
          { transform: 'translate(-220px, 90px) rotate(-14deg)' },
          { transform: `translate(${innerWidth * 0.15}px, -50px) rotate(-8deg)`, offset: 0.35 },
          { transform: `translate(${innerWidth * 0.5}px, 10px) rotate(8deg)`, offset: 0.65 },
          { transform: `translate(${innerWidth}px, -130px) rotate(-16deg)` },
        ],
        { duration: 2800, easing: 'linear' },
      )

  void Promise.allSettled([animation.finished]).then(() => layer.remove())
}

/** Short recoil of the party popper. */
export function recoil(icon: Element): void {
  if (!canAnimate() || prefersLessMotion()) return
  icon.animate(
    [
      { transform: 'none' },
      { transform: 'translate(-5px, 5px) scale(0.88)', offset: 0.25 },
      { transform: 'translate(2px, -2px) scale(1.08)', offset: 0.5 },
      { transform: 'none' },
    ],
    { duration: 380, easing: 'ease-out' },
  )
}
