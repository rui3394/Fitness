import { useCallback, useEffect, useRef, useState } from 'react'
import type { GalleryItem } from '../data/atlas'

const MIN = 1
const MAX = 8
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

interface Props {
  items: GalleryItem[]
  index: number
  onIndex: (next: number) => void
  onClose: () => void
}

/** 全屏灯箱：滚轮/双指缩放、拖拽平移、左右切换、Esc 关闭 */
export function Lightbox({ items, index, onIndex, onClose }: Props) {
  const item = items[index]
  const [t, setT] = useState({ x: 0, y: 0, s: 1 })
  const [dragging, setDragging] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState(false)
  const downAt = useRef<{ x: number; y: number; onStage: boolean } | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())

  useEffect(() => {
    setT({ x: 0, y: 0, s: 1 })
    setLoaded(false)
    setError(false)
  }, [index])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') onIndex((index + 1) % items.length)
      else if (e.key === 'ArrowLeft') onIndex((index - 1 + items.length) % items.length)
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [index, items.length, onClose, onIndex])

  // 以舞台中心为原点、以 (px, py) 为不动点缩放
  const zoomAt = useCallback((px: number, py: number, factor: number) => {
    setT((p) => {
      const s = clamp(p.s * factor, MIN, MAX)
      if (s === p.s) return p
      const k = s / p.s
      if (s === MIN) return { x: 0, y: 0, s }
      return { x: px - (px - p.x) * k, y: py - (py - p.y) * k, s }
    })
  }, [])

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      zoomAt(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2, Math.exp(-e.deltaY * 0.0015))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomAt])

  const center = (e: { clientX: number; clientY: number }) => {
    const r = stageRef.current!.getBoundingClientRect()
    return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 }
  }

  const onPointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    downAt.current = { x: e.clientX, y: e.clientY, onStage: e.target === e.currentTarget }
    setDragging(true)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    const was = [...pointers.current.values()]
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const now = [...pointers.current.values()]
    if (now.length === 1) {
      setT((p) => (p.s > MIN ? { ...p, x: p.x + e.clientX - prev.x, y: p.y + e.clientY - prev.y } : p))
    } else if (now.length === 2) {
      const mid = (pts: typeof now) => center({ clientX: (pts[0].x + pts[1].x) / 2, clientY: (pts[0].y + pts[1].y) / 2 })
      const dist = (pts: typeof now) => Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
      const d0 = dist(was)
      const d1 = dist(now)
      if (d0 > 0 && d1 > 0) {
        const m0 = mid(was)
        const m1 = mid(now)
        zoomAt(m1.x, m1.y, d1 / d0)
        setT((p) => ({ ...p, x: p.x + (m1.x - m0.x), y: p.y + (m1.y - m0.y) }))
      }
    }
  }

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId)
    if (!pointers.current.size) setDragging(false)
    // 在黑色遮罩空白处单击（未拖动）关闭
    const d = downAt.current
    downAt.current = null
    if (d?.onStage && pointers.current.size === 0 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) onClose()
  }

  if (!item) return null

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/90 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="图片预览">
      <div className="flex items-center gap-3 px-4 py-3 text-white/90">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{item.title}</div>
          <div className="text-xs text-white/50">
            {index + 1} / {items.length} · {item.width}×{item.height}
          </div>
        </div>
        <div className="flex items-center gap-1 text-xs">
          <button className="lb-btn" onClick={() => zoomAt(0, 0, 1 / 1.4)} aria-label="缩小">−</button>
          <span className="w-12 text-center tabular-nums">{Math.round(t.s * 100)}%</span>
          <button className="lb-btn" onClick={() => zoomAt(0, 0, 1.4)} aria-label="放大">+</button>
          <button className="lb-btn" onClick={() => setT({ x: 0, y: 0, s: 1 })}>复位</button>
          <button className="lb-btn ml-2" onClick={onClose} aria-label="关闭">✕</button>
        </div>
      </div>

      <div
        ref={stageRef}
        className="relative flex flex-1 items-center justify-center overflow-hidden"
        style={{ touchAction: 'none' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={() => setT((p) => (p.s > MIN ? { x: 0, y: 0, s: 1 } : { x: 0, y: 0, s: 2.5 }))}
      >
        {!loaded && !error && <div className="absolute h-10 w-10 animate-spin rounded-full border-2 border-white/20 border-t-white/80" />}
        {error && <div className="absolute inset-0 grid place-items-center text-sm text-white/70">图片加载失败</div>}
        <img
          key={item.src}
          src={item.src}
          alt={item.title}
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={() => setError(true)}
          className="max-h-full max-w-full select-none object-contain"
          style={{
            opacity: loaded ? 1 : 0,
            transform: `translate(${t.x}px, ${t.y}px) scale(${t.s})`,
            transition: dragging ? 'none' : 'transform 180ms ease-out',
            cursor: t.s > MIN ? (dragging ? 'grabbing' : 'grab') : 'zoom-in',
          }}
        />
        {items.length > 1 && (
          <>
            <button
              className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/10 px-3 py-4 text-2xl text-white hover:bg-white/25"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onIndex((index - 1 + items.length) % items.length)}
              aria-label="上一张"
            >
              ‹
            </button>
            <button
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/10 px-3 py-4 text-2xl text-white hover:bg-white/25"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onIndex((index + 1) % items.length)}
              aria-label="下一张"
            >
              ›
            </button>
          </>
        )}
      </div>

      <div className="flex gap-2 overflow-x-auto px-4 py-3">
        {items.map((it, i) => (
          <button
            key={it.path + i}
            onClick={() => onIndex(i)}
            className={`h-16 w-24 shrink-0 overflow-hidden rounded-md border-2 ${i === index ? 'border-amber-400' : 'border-transparent opacity-60 hover:opacity-100'}`}
            title={it.title}
          >
            <img src={it.src} alt="" loading="lazy" className="h-full w-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  )
}
