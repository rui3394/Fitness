import { useLayoutEffect, useRef, useState } from 'react'
import { CENTER, GROUP_COLOR, HOTSPOTS, PATHS, REGIONS, VIEWS, VIEW_BOX, type View } from '../data/bodyMap'
import type { GroupId, Mode } from '../data/types'

interface Box {
  x: number
  y: number
  w: number
  h: number
}
const parse = (s: string): Box => {
  const [x, y, w, h] = s.split(' ').map(Number)
  return { x, y, w, h }
}

export interface HoverInfo {
  group: GroupId | null
  muscle: string | null
}

interface Props {
  view: View
  mode: Mode
  groupId: GroupId | null
  muscleId: string | null
  actionSet: ReadonlySet<string>
  hover: HoverInfo
  focusGroup: GroupId | null
  muscleNames: Record<string, string>
  onPickGroup: (g: GroupId) => void
  onPickMuscle: (id: string) => void
  onHover: (next: HoverInfo | null, e?: React.MouseEvent) => void
  className?: string
}

interface Look {
  on: boolean
  sel: boolean
  hi: boolean
  off: boolean
}

/** 某亚肌群在当前状态下的表现 */
function lookFor(muscle: string, p: Props): Look {
  if (p.mode === 'action') return { on: p.actionSet.has(muscle), sel: false, hi: false, off: !p.actionSet.has(muscle) }
  const group = muscleGroup(muscle)
  if (p.groupId) {
    if (group !== p.groupId) return { on: false, sel: false, hi: false, off: true }
    return { on: true, sel: p.muscleId === muscle, hi: p.hover.muscle === muscle, off: false }
  }
  if (p.hover.group) return { on: p.hover.group === group, sel: false, hi: p.hover.muscle === muscle, off: p.hover.group !== group }
  return { on: true, sel: false, hi: false, off: false }
}

function muscleGroup(muscle: string): GroupId {
  return regionGroup(muscle) ?? 'core'
}

function regionGroup(muscle: string): GroupId | null {
  for (const regions of Object.values(REGIONS)) {
    const hit = regions.find((r) => r.muscle === muscle)
    if (hit) return hit.group
  }
  return HOTSPOTS.find((h) => h.muscle === muscle)?.group ?? null
}


/** 纯 SVG 交互人体图（正/背面），支持 viewBox 平滑聚焦 */
export function BodyFigure(props: Props) {
  const { view, mode, focusGroup, muscleNames, onPickGroup, onPickMuscle, onHover, className = '' } = props
  const svgRef = useRef<SVGSVGElement>(null)
  const measureRef = useRef<SVGPathElement>(null)
  const [split, setSplit] = useState<{ top: number; mid: number; bottom: number } | null>(null)
  const [target, setTarget] = useState<Box | null>(null)
  const full = parse(VIEW_BOX[view])
  const center = CENTER[view]

  // 胸大肌下部路径按高度拆成「中胸 / 下胸」
  useLayoutEffect(() => {
    const el = measureRef.current
    if (!el) return
    const b = el.getBBox()
    setSplit({ top: b.y - 1, mid: b.y + b.height * 0.56, bottom: b.y + b.height + 1 })
  }, [view])

  // 聚焦：把当前大肌群所有热区的包围盒并集作为目标 viewBox
  useLayoutEffect(() => {
    const svg = svgRef.current
    if (!svg || !focusGroup) {
      setTarget(null)
      return
    }
    const els = svg.querySelectorAll<SVGGraphicsElement>(`[data-group="${focusGroup}"]`)
    if (!els.length) {
      setTarget(null)
      return
    }
    let x1 = Infinity
    let y1 = Infinity
    let x2 = -Infinity
    let y2 = -Infinity
    els.forEach((el) => {
      const b = el.getBBox()
      x1 = Math.min(x1, b.x)
      y1 = Math.min(y1, b.y)
      x2 = Math.max(x2, b.x + b.width)
      y2 = Math.max(y2, b.y + b.height)
    })
    const padX = 3.5
    const padY = 4
    // 引导线标签的文字伸出身体两侧，含热点时额外留白避免被裁切
    const labelPad = HOTSPOTS.some((h) => h.group === focusGroup && h.view === view) ? 5.5 : 0
    const w = Math.max(x2 - x1 + (padX + labelPad) * 2, 17)
    const h = Math.max(y2 - y1 + padY * 2, 19)
    setTarget({ x: (x1 + x2) / 2 - w / 2, y: (y1 + y2) / 2 - h / 2, w, h })
  }, [focusGroup, view, split])

  // viewBox 补间动画
  useLayoutEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const to = target ?? full
    const from = parse(svg.getAttribute('viewBox') || VIEW_BOX[view])
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const same = ['x', 'y', 'w', 'h'].every((k) => Math.abs(from[k as keyof Box] - to[k as keyof Box]) < 0.01)
    if (reduce || same) {
      svg.setAttribute('viewBox', `${to.x} ${to.y} ${to.w} ${to.h}`)
      return
    }
    let raf = 0
    const t0 = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / 480)
      const e = 1 - Math.pow(1 - p, 3)
      const mix = (a: number, b: number) => a + (b - a) * e
      svg.setAttribute('viewBox', `${mix(from.x, to.x)} ${mix(from.y, to.y)} ${mix(from.w, to.w)} ${mix(from.h, to.h)}`)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, view]) // eslint-disable-line react-hooks/exhaustive-deps

  const paint = (muscle: string, group: GroupId) => {
    const l = lookFor(muscle, props)
    const fill = mode === 'action' ? (l.on ? '#ffb020' : GROUP_COLOR[group]) : GROUP_COLOR[group]
    const opacity = mode === 'action' ? (l.on ? 0.95 : 0.08) : l.off ? 0.1 : l.sel ? 1 : l.hi ? 0.88 : props.groupId ? 0.66 : l.on ? 0.55 : 0.25
    return {
      fill,
      fillOpacity: opacity,
      stroke: l.sel ? 'var(--ink)' : 'var(--body-stroke)',
      strokeWidth: l.sel ? 0.4 : 0.1,
      className: `muscle-path ${l.sel ? 'animate-pulse-soft' : ''}`,
    }
  }

  const events = (muscle: string, group: GroupId) => ({
    'data-group': group,
    'data-muscle': muscle,
    role: 'button' as const,
    tabIndex: 0,
    'aria-label': muscleNames[muscle] ?? muscle,
    onMouseEnter: (e: React.MouseEvent) => onHover({ group, muscle }, e),
    onMouseMove: (e: React.MouseEvent) => onHover({ group, muscle }, e),
    onMouseLeave: () => onHover(null),
    onClick: () => (mode === 'action' ? onPickMuscle(muscle) : props.groupId ? onPickMuscle(muscle) : onPickGroup(group)),
    onKeyDown: (e: React.KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), mode === 'action' || props.groupId ? onPickMuscle(muscle) : onPickGroup(group)),
  })

  const clipId = `chest-${view}`
  const mirror = (x: number) => center * 2 - x

  return (
    <div className={className} data-view={view}>
      <div className="relative h-full w-full">
      <svg
        ref={svgRef}
        viewBox={VIEW_BOX[view]}
        className="h-full w-full"
        role="group"
        aria-label={`${VIEWS[view].label}人体肌肉图`}
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          {split && (
            <>
              <clipPath id={`${clipId}-upper`}>
                <rect x={full.x} y={split.top} width={full.w} height={split.mid - split.top} />
              </clipPath>
              <clipPath id={`${clipId}-lower`}>
                <rect x={full.x} y={split.mid} width={full.w} height={split.bottom - split.mid} />
              </clipPath>
            </>
          )}
        </defs>

        {/* 身体轮廓（全部路径铺底） */}
        <g aria-hidden="true" style={{ pointerEvents: 'none' }}>
          {Object.values(PATHS[view]).map((d, i) => (
            <path key={i} d={d} fill="var(--silhouette)" stroke="var(--body-stroke)" strokeWidth={0.08} />
          ))}
        </g>

        {/* 亚肌群热区 */}
        {REGIONS[view].map((r) =>
          r.src.map((s) =>
            split || !r.clip ? (
              <path
                key={`${r.muscle}-${s}`}
                d={PATHS[view][s]}
                clipPath={r.clip ? `url(#${clipId}-${r.clip})` : undefined}
                {...events(r.muscle, r.group)}
                {...paint(r.muscle, r.group)}
              >
                <title>{muscleNames[r.muscle] ?? r.muscle}</title>
              </path>
            ) : null,
          ),
        )}

        {/* 深层/重叠亚肌群：热点 + 引导线标签 */}
        {HOTSPOTS.filter((h) => h.view === view).map((h) =>
          [false, true].map((right) => {
            const ax = right ? mirror(h.ax) : h.ax
            const lx = right ? mirror(h.lx) : h.lx
            const l = lookFor(h.muscle, props)
            const active = l.sel || l.hi || (mode === 'action' && l.on)
            const group = muscleGroup(h.muscle)
            const color = mode === 'action' && l.on ? '#ffb020' : GROUP_COLOR[group]
            // 引导线只在聚焦到所属大肌群、或 A 表高亮命中时出现，避免全身态下孤立飘字
            const visible = mode === 'action' ? l.on : props.groupId === group
            const text = active ? 'var(--ink)' : 'var(--muted)'
            const start = h.flip ? !right : right
            const textStart = start ? lx : lx - h.text.length * 1.8
            return (
              <g
                key={`${h.muscle}-${right ? 'r' : 'l'}`}
                className="hotspot-label"
                data-group={group}
                data-muscle={h.muscle}
                role="button"
                tabIndex={visible ? 0 : -1}
                aria-label={h.text}
                opacity={visible ? 1 : 0}
                style={{ transition: 'opacity 220ms ease', pointerEvents: visible ? 'auto' : 'none' }}
                onMouseEnter={(e) => onHover({ group, muscle: h.muscle }, e)}
                onMouseMove={(e) => onHover({ group, muscle: h.muscle }, e)}
                onMouseLeave={() => onHover(null)}
                onClick={() => (props.groupId || mode === 'action' ? onPickMuscle(h.muscle) : onPickGroup(group))}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), props.groupId || mode === 'action' ? onPickMuscle(h.muscle) : onPickGroup(group))}
              >
                <title>{h.text}</title>
                <line x1={ax} y1={h.ay} x2={lx} y2={h.ly} stroke={color} strokeWidth={0.18} strokeDasharray="0.5 0.35" opacity={0.9} />
                <circle cx={ax} cy={h.ay} r={active ? 0.95 : 0.75} fill={color} stroke="var(--surface)" strokeWidth={0.22} className={l.sel ? 'animate-pulse-soft' : ''} />
                <text x={start ? lx + 0.4 : lx - 0.4} y={h.ly + 0.55} fontSize={1.75} fontWeight={600} fill={text} textAnchor={start ? 'start' : 'end'} stroke="var(--surface)" strokeWidth={0.5} paintOrder="stroke">
                  {h.text}
                </text>
                {/* 扩大可点击区域 */}
                <rect x={Math.min(ax, textStart) - 0.6} y={Math.min(h.ly, h.ay) - 1.2} width={Math.abs(ax - textStart) + h.text.length * 1.8 + 0.6} height={2.6} fill="transparent" />
              </g>
            )
          }),
        )}

        {/* 测量用：胸大肌下部路径包围盒 */}
        {view === 'front' && (
          <path ref={measureRef} d={PATHS.front['chest-lower-left']} fill="none" style={{ pointerEvents: 'none', opacity: 0 }} aria-hidden="true" />
        )}
      </svg>
      </div>
    </div>
  )
}

export default BodyFigure
