"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"

const MARQUEE_SPEED_PX_PER_SECOND = 28
const RESUME_DELAY_MS = 2500

export function PlaylistScroller({ children, autoScroll = false }: { children: ReactNode; autoScroll?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const cloneRef = useRef<HTMLDivElement>(null)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)
  const [marquee, setMarquee] = useState(false)
  const hoveredRef = useRef(false)
  const focusedRef = useRef(false)
  const inViewRef = useRef(true)
  const resumeAtRef = useRef(0)
  const positionRef = useRef(0)

  // Width of one full set of cards; the cloned set starts exactly here, so wrapping by it is seamless.
  const loopWidth = useCallback(() => {
    const first = ref.current?.firstElementChild as HTMLElement | null
    const cloneFirst = cloneRef.current?.firstElementChild as HTMLElement | null
    return first && cloneFirst ? cloneFirst.offsetLeft - first.offsetLeft : 0
  }, [])

  const update = useCallback(() => {
    const el = ref.current
    if (!el) return
    if (cloneRef.current) {
      setCanPrev(true)
      setCanNext(true)
      return
    }
    setCanPrev(el.scrollLeft > 4)
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
  }, [])

  const pauseForInteraction = () => {
    resumeAtRef.current = performance.now() + RESUME_DELAY_MS
  }

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)")
    const measure = () => {
      const contentWidth = cloneRef.current ? loopWidth() : el.scrollWidth
      setMarquee(autoScroll && !reducedMotion.matches && contentWidth > el.clientWidth + 4)
      update()
    }
    const onScroll = () => {
      if (cloneRef.current && Math.abs(el.scrollLeft - positionRef.current) > 2) pauseForInteraction()
      update()
    }
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    const io = new IntersectionObserver(([entry]) => { inViewRef.current = entry.isIntersecting })
    io.observe(el)
    reducedMotion.addEventListener("change", measure)
    el.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      ro.disconnect()
      io.disconnect()
      reducedMotion.removeEventListener("change", measure)
      el.removeEventListener("scroll", onScroll)
    }
  }, [autoScroll, loopWidth, update])

  useEffect(() => {
    update()
    const el = ref.current
    if (!marquee || !el) return
    positionRef.current = el.scrollLeft
    let last = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const elapsed = Math.min(now - last, 100)
      last = now
      const paused = hoveredRef.current || focusedRef.current || !inViewRef.current
        || document.hidden || now < resumeAtRef.current
      if (paused) {
        positionRef.current = el.scrollLeft
      } else {
        const width = loopWidth()
        let next = positionRef.current + (MARQUEE_SPEED_PX_PER_SECOND * elapsed) / 1000
        if (width > 0 && next >= width) next -= width
        // Track the fractional position ourselves; browsers may round scrollLeft to whole pixels.
        positionRef.current = next
        el.scrollLeft = next
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [marquee, loopWidth, update])

  const scrollBy = (dir: 1 | -1) => {
    const el = ref.current
    if (!el) return
    const step = el.clientWidth * 0.8
    if (marquee) {
      pauseForInteraction()
      const width = loopWidth()
      if (dir === -1 && el.scrollLeft < step) el.scrollLeft += width
      else if (dir === 1 && el.scrollLeft >= width) el.scrollLeft -= width
      positionRef.current = el.scrollLeft
    }
    el.scrollBy({ left: dir * step, behavior: "smooth" })
  }

  return (
    <div
      className="relative mt-5"
      onPointerEnter={(event) => { if (event.pointerType === "mouse") hoveredRef.current = true }}
      onPointerLeave={(event) => { if (event.pointerType === "mouse") hoveredRef.current = false }}
      onPointerDown={pauseForInteraction}
      onFocus={() => { focusedRef.current = true }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) focusedRef.current = false
      }}
    >
      <div ref={ref} className="playlist-row scrollbar-hide" data-marquee={marquee ? "true" : undefined}>
        {children}
        {marquee && (
          <div ref={cloneRef} className="contents" aria-hidden="true" inert>
            {children}
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={() => scrollBy(-1)}
        aria-label="Scroll playlists left"
        className="playlist-arrow left-0 -translate-x-1/2"
        data-hidden={canPrev ? undefined : "true"}
      >
        <ChevronLeft size={18} />
      </button>
      <button
        type="button"
        onClick={() => scrollBy(1)}
        aria-label="Scroll playlists right"
        className="playlist-arrow right-0 translate-x-1/2"
        data-hidden={canNext ? undefined : "true"}
      >
        <ChevronRight size={18} />
      </button>
    </div>
  )
}
