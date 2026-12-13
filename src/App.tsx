import { useCallback, useEffect, useRef, useState } from 'react'
import { BodyFigure, type HoverInfo } from './components/BodyFigure'
import { Lightbox } from './components/Lightbox'
import { ActionPanel, Footer, GroupPanel, MusclePanel, WelcomePanel, type PanelApi } from './components/Panel'
import { SearchBox } from './components/SearchBox'
import { ACTION_BY_ID, GROUP_BY_ID, JOINTS, MUSCLE_BY_ID, MUSCLES, parseHash, toHash } from './data/anatomy'
import { GROUP_COLOR, MUSCLE_VIEW, VIEWS, musclesInView, type View } from './data/bodyMap'
import { OVERVIEW, OVERVIEW_LABEL, toGalleryItem, type GalleryItem } from './data/atlas'
import type { GroupId, Mode } from './data/types'

type Layout = 'single' | 'both'

function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function initial(): { mode: Mode; groupId: GroupId | null; muscleId: string | null; actionId: string | null } {
  const nav = parseHash(location.hash)
  if (nav?.type === 'muscle') {
    const m = MUSCLE_BY_ID[nav.id]
    return { mode: 'muscle' as Mode, groupId: m.groupId, muscleId: nav.id, actionId: null }
  }
  if (nav?.type === 'action') return { mode: 'action' as Mode, groupId: null, muscleId: null, actionId: nav.id }
  if (nav?.type === 'group') return { mode: 'muscle' as Mode, groupId: nav.id, muscleId: null, actionId: null }
  return { mode: 'muscle' as Mode, groupId: null, muscleId: null, actionId: null }
}

/** 在单面视图中，选能让最多目标肌肉可见的一面 */
function bestView(ids: string[]): View {
  const front = musclesInView('front')
  const f = ids.filter((id) => front.includes(id)).length
  return f * 2 >= ids.length ? 'front' : 'back'
}

export default function App() {
  const init = useRef(initial()).current
  const [mode, setMode] = useState<Mode>(init.mode)
  const [layout, setLayout] = useState<Layout>((readStored('atlas-layout') as Layout) || 'single')
  const [facing, setFacing] = useState<View>(() => (init.muscleId ? MUSCLE_VIEW[init.muscleId] : init.actionId ? bestView(ACTION_BY_ID[init.actionId].muscleIds) : init.groupId ? bestView(GROUP_BY_ID[init.groupId].muscleIds) : 'front'))
  const [groupId, setGroupId] = useState<GroupId | null>(init.groupId)
  const [muscleId, setMuscleId] = useState<string | null>(init.muscleId)
  const [actionId, setActionId] = useState<string | null>(init.actionId)
  const [hover, setHover] = useState<HoverInfo>({ group: null, muscle: null })
  const [tip, setTip] = useState<{ x: number; y: number; view: View } | null>(null)
  const [lightbox, setLightbox] = useState<{ items: GalleryItem[]; index: number } | null>(null)
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])
  useEffect(() => {
    try {
      localStorage.setItem('atlas-theme', dark ? 'dark' : 'light')
      localStorage.setItem('atlas-layout', layout)
    } catch {
      /* 隐私模式下忽略 */
    }
  }, [dark, layout])

  const jumpToPanel = useCallback(() => {
    if (window.innerWidth < 1024) panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  const selectGroup = useCallback(
    (id: GroupId) => {
      const group = GROUP_BY_ID[id]
      const visible = group.muscleIds.filter((m) => musclesInView(facing).includes(m)).length
      if (layout === 'single' && visible * 2 < group.muscleIds.length) setFacing(bestView(group.muscleIds))
      setMode('muscle')
      setGroupId(id)
      setMuscleId(null)
      setActionId(null)
    },
    [facing, layout],
  )

  const selectMuscle = useCallback(
    (id: string) => {
      const m = MUSCLE_BY_ID[id]
      if (!m) return
      setMode('muscle')
      setGroupId(m.groupId)
      setMuscleId(id)
      setActionId(null)
      if (layout === 'single') setFacing(MUSCLE_VIEW[id])
      jumpToPanel()
    },
    [layout, jumpToPanel],
  )

  const openAction = useCallback(
    (id: string) => {
      const a = ACTION_BY_ID[id]
      if (!a) return
      setMode('action')
      setActionId(id)
      setGroupId(null)
      setMuscleId(null)
      if (layout === 'single') setFacing(bestView(a.muscleIds))
      jumpToPanel()
    },
    [layout, jumpToPanel],
  )

  const exitFocus = useCallback(() => {
    setGroupId(null)
    setMuscleId(null)
  }, [])

  // URL Hash 状态同步
  useEffect(() => {
    const hash = toHash(mode, muscleId, groupId, actionId)
    if (location.hash !== hash) history.replaceState(null, '', hash || `${location.pathname}${location.search}`)
  }, [mode, muscleId, groupId, actionId])
  useEffect(() => {
    const onHash = () => {
      const nav = parseHash(location.hash)
      if (!nav) return exitFocus()
      if (nav.type === 'muscle') selectMuscle(nav.id)
      else if (nav.type === 'action') openAction(nav.id)
      else {
        setMode('muscle')
        setActionId(null)
        selectGroup(nav.id)
      }
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [selectMuscle, openAction, selectGroup, exitFocus])

  const api: PanelApi = {
    onSelectMuscle: selectMuscle,
    onSelectGroup: selectGroup,
    onOpenAction: openAction,
    onExit: exitFocus,
    onFlip: (view) => setFacing(view),
    onOpenLightbox: (items, index) => setLightbox({ items, index }),
    onOpenOverview: (kind) => openOverview(kind),
  }

  // Esc：关闭灯箱 / 退出亚肌群 / 返回全身
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || lightbox) return
      if (muscleId) setMuscleId(null)
      else if (groupId) exitFocus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [muscleId, groupId, lightbox, exitFocus])

  const actionSet = new Set(mode === 'action' && actionId ? ACTION_BY_ID[actionId].muscleIds : [])
  const focusGroup = mode === 'muscle' ? groupId : null
  const currentMuscle = muscleId ? MUSCLE_BY_ID[muscleId] : null
  const muscleNames = Object.fromEntries(MUSCLES.map((m) => [m.id, m.name]))

  const onHover = (next: HoverInfo | null, e?: React.MouseEvent) => {
    setHover(next ?? { group: null, muscle: null })
    if (!next || !e) return setTip(null)
    const target = e.currentTarget as Element
    const r = (target.closest('.relative') as HTMLElement).getBoundingClientRect()
    setTip({
      x: Math.min(Math.max(e.clientX - r.left, 70), r.width - 70),
      y: Math.min(Math.max(e.clientY - r.top, 56), r.height - 6),
      view: ((target.closest('[data-view]') as HTMLElement)?.dataset.view ?? 'front') as View,
    })
  }

  const tipTitle = hover.muscle && (groupId || mode === 'action') ? MUSCLE_BY_ID[hover.muscle]?.name : hover.group ? GROUP_BY_ID[hover.group]?.name : ''
  const tipSub =
    hover.muscle && (groupId || mode === 'action')
      ? mode === 'action'
        ? `${GROUP_BY_ID[MUSCLE_BY_ID[hover.muscle].groupId].name.split('（')[0]} · 点击查看详情`
        : '点击查看详情'
      : `${GROUP_BY_ID[hover.group!]?.muscleIds.length} 个亚肌群 · 点击拆解`

  const overviewItems = (['A', 'B'] as const).flatMap((k) => {
    const item = OVERVIEW[k] ? toGalleryItem(OVERVIEW[k]!, OVERVIEW_LABEL[k]) : null
    return item ? [item] : []
  })
  function openOverview(k: 'A' | 'B') {
    const i = overviewItems.findIndex((it) => it.title === OVERVIEW_LABEL[k])
    if (i >= 0) setLightbox({ items: overviewItems, index: i })
  }

  const figure = (view: View, extra = '') => (
    <BodyFigure
      key={view}
      view={view}
      mode={mode}
      groupId={groupId}
      muscleId={muscleId}
      actionSet={actionSet}
      hover={hover}
      focusGroup={focusGroup}
      muscleNames={muscleNames}
      onPickGroup={selectGroup}
      onPickMuscle={selectMuscle}
      onHover={onHover}
      className={extra}
    />
  )

  const shownViews: View[] = layout === 'both' ? ['front', 'back'] : [facing]

  return (
    <div className="flex min-h-full flex-col">
      {/* 顶栏 */}
      <header className="z-30 lg:sticky lg:top-0 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 sm:gap-x-4 sm:px-4 sm:py-2.5">
          <a className="flex items-center gap-2 font-bold text-ink" href="#" onClick={exitFocus}>
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#ff6b57] text-sm text-white">肌</span>
            <span className="hidden sm:inline">健身解剖与动作图谱</span>
          </a>

          <div className="flex rounded-lg border border-line bg-raised p-0.5 text-sm" role="tablist" aria-label="视角">
            <button role="tab" aria-selected={mode === 'muscle'} onClick={() => setMode('muscle')} className={`rounded-md px-3 py-1 ${mode === 'muscle' ? 'bg-overlay font-semibold text-ink' : 'text-muted hover:text-ink'}`}>
              按肌群查动作 <span className="text-muted">B 表</span>
            </button>
            <button role="tab" aria-selected={mode === 'action'} onClick={() => openAction(actionId ?? JOINTS[0].actions[0].id)} className={`rounded-md px-3 py-1 ${mode === 'action' ? 'bg-overlay font-semibold text-ink' : 'text-muted hover:text-ink'}`}>
              按关节活动查肌肉 <span className="text-muted">A 表</span>
            </button>
          </div>

          <div className="hidden items-center gap-1.5 md:flex">
            {(['A', 'B'] as const).map((k) => (
              <button key={k} className="btn" onClick={() => openOverview(k)}>
                {OVERVIEW_LABEL[k]}
              </button>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <SearchBox onPick={(r) => (r.actionId ? openAction(r.actionId) : r.muscleId && selectMuscle(r.muscleId))} />
            <button className="btn hidden lg:inline-flex" onClick={() => setLayout(layout === 'single' ? 'both' : 'single')} title="切换单面 / 双面并排">
              {layout === 'single' ? '双面并排' : '单面切换'}
            </button>
            <button className="btn" onClick={() => setDark(!dark)} aria-label="切换主题" title="切换浅色 / 深色主题">
              {dark ? '☀️' : '🌙'}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1500px] flex-1 gap-3 px-3 py-3 sm:gap-4 sm:px-4 sm:py-4 lg:grid-cols-[minmax(0,1fr)_minmax(360px,430px)]">
        {/* 左：人体画布 */}
        <div className="card flex min-h-[64vh] flex-col p-2.5 sm:p-3 lg:min-h-0 lg:sticky lg:top-[60px] lg:h-[calc(100vh-76px)] lg:min-h-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {layout === 'single' && (
              <div className="flex rounded-lg border border-line bg-raised p-0.5 text-sm" role="tablist" aria-label="视图">
                {(Object.keys(VIEWS) as View[]).map((v) => (
                  <button key={v} role="tab" aria-selected={facing === v} onClick={() => setFacing(v)} className={`rounded-md px-3 py-1 ${facing === v ? 'bg-overlay font-semibold text-ink' : 'text-muted hover:text-ink'}`}>
                    {VIEWS[v].label} <span className="text-xs opacity-60">{VIEWS[v].en}</span>
                  </button>
                ))}
              </div>
            )}
            {focusGroup && (
              <button className="btn" onClick={exitFocus}>
                ‹ 返回全身视图 <span className="hidden text-muted sm:inline">Esc</span>
              </button>
            )}
            {mode === 'action' && actionId && (
              <span className="text-xs text-muted">
                高亮「{ACTION_BY_ID[actionId].action}」的 {actionSet.size} 块参与肌肉
              </span>
            )}
            <span className="ml-auto hidden text-xs text-muted sm:inline">悬停预览 · 点击进入</span>
          </div>

          <div className={`relative min-h-0 flex-1 ${layout === 'both' ? 'grid grid-cols-2 gap-2' : ''}`}>
            {shownViews.map((v) => (
              <div key={v} className="relative h-[58vh] min-h-0 sm:h-[52vh] lg:h-full">
                {figure(v, 'absolute inset-0')}
                {layout === 'both' && <div className="pointer-events-none absolute left-2 top-1 text-xs font-semibold text-muted">{VIEWS[v].label}</div>}
                {tip && tip.view === v && tipTitle && (
                  <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-line bg-surface/95 px-3 py-1.5 text-xs shadow-lg backdrop-blur" style={{ left: tip.x, top: tip.y - 10 }}>
                    <div className="font-semibold text-ink">{tipTitle}</div>
                    <div className="text-muted">{tipSub}</div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* 亚肌群切换胶囊栏 */}
          {focusGroup && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
              <span className="text-xs text-muted">亚肌群</span>
              {GROUP_BY_ID[focusGroup].muscleIds.map((id) => (
                <button
                  key={id}
                  onClick={() => selectMuscle(id)}
                  aria-pressed={muscleId === id}
                  className={`rounded-full border px-3.5 py-1.5 sm:px-3 sm:py-1 text-sm transition ${muscleId === id ? 'border-transparent font-semibold text-[#141517]' : 'border-line bg-raised text-ink hover:border-zinc-400'}`}
                  style={muscleId === id ? { background: GROUP_COLOR[focusGroup] } : undefined}
                >
                  {MUSCLE_BY_ID[id].name.split('（')[0]}
                  {layout === 'single' && MUSCLE_VIEW[id] !== facing && <span className="ml-1 text-[11px] opacity-60">·{VIEWS[MUSCLE_VIEW[id]].label}</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 右：结构化详情 */}
        <div ref={panelRef} className="min-w-0 scroll-mt-20 space-y-4 lg:h-[calc(100vh-76px)] lg:overflow-y-auto lg:pr-1">
          {mode === 'action' ? (
            <ActionPanel actionId={actionId} facing={facing} api={api} single={layout === 'single'} />
          ) : currentMuscle ? (
            <MusclePanel muscle={currentMuscle} api={api} />
          ) : groupId ? (
            <GroupPanel groupId={groupId} api={api} />
          ) : (
            <WelcomePanel api={api} />
          )}
          <Footer />
        </div>
      </div>

      {lightbox && (
        <Lightbox
          items={lightbox.items}
          index={lightbox.index}
          onIndex={(i) => setLightbox((p) => (p ? { ...p, index: i } : p))}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  )
}
