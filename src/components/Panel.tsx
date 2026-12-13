import { GROUPS, GROUP_BY_ID, JOINTS, MUSCLE_BY_ID, MUSCLES, META } from '../data/anatomy'
import { resolveActionMuscle } from '../data/muscleLink'
import { GROUP_COLOR, MUSCLE_VIEW, VIEWS, type View } from '../data/bodyMap'
import { OVERVIEW, imageFromNote, imageTitle, toGalleryItem, type GalleryItem } from '../data/atlas'
import type { GroupId, JointAction, Muscle, Role } from '../data/types'
import { SmartImage, ratioOf } from './SmartImage'

export interface PanelApi {
  onSelectMuscle: (id: string) => void
  onSelectGroup: (id: GroupId) => void
  onOpenAction: (id: string) => void
  onOpenLightbox: (items: GalleryItem[], index: number) => void
  onExit: () => void
  onFlip: (view: View) => void
  onOpenOverview: (kind: 'A' | 'B') => void
}

const ROLE_STYLE: Record<Role, string> = {
  主: 'bg-[#ff6b57] text-white',
  次: 'bg-amber-400 text-[#1c1b19]',
  辅: 'border border-line text-ink',
}

/** origin_note 里带的是工程文件路径，展示时换成自然语言 */
function cleanNote(note?: string): string {
  return (note ?? '').replace(/详见\s*\S+$/, '详见下方分区原图')
}

const ROLE_LABEL: Record<Role, string> = { 主: '主动肌', 次: '次动肌', 辅: '辅助' }

function exCategory(type: string): { label: string; cls: string } {
  if (type.startsWith('单关节')) return { label: type, cls: 'bg-violet-500/15 text-violet-500 dark:text-violet-300' }
  if (type.startsWith('复合')) return { label: type, cls: 'bg-amber-400/15 text-amber-600 dark:text-amber-300' }
  return { label: type, cls: 'bg-sky-500/15 text-sky-600 dark:text-sky-300' }
}

function Section({ title, index, children, action }: { title: string; index?: number; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="card p-4">
      <header className="mb-3 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-ink">
          <span className="grid h-5 w-5 place-items-center rounded-md bg-raised text-[11px] tabular-nums text-muted">{index}</span>
          {title}
        </h3>
        {action}
      </header>
      {children}
    </section>
  )
}

export function Footer() {
  return (
    <footer className="border-t border-line px-4 py-5 text-xs leading-relaxed text-muted">
      <div>
        <span className="font-medium text-ink">资料来源：</span>
        {META.source} · {META.scope}
      </div>
      <div className="mt-1">
        <span className="font-medium text-ink">简化说明：</span>
        {META.simplification_note}
      </div>
      <div className="mt-1 opacity-80">人体轮廓路径基于 vulovix/body-muscles（Apache-2.0），仅作交互定位示意。</div>
    </footer>
  )
}

/** 「肩（三角肌）」-> { main: '肩', sub: '三角肌' } */
export function groupTitle(name: string): { main: string; sub: string } {
  const m = name.match(/^(.+?)（(.+)）$/)
  return m ? { main: m[1], sub: m[2].split('/').join(' / ') } : { main: name, sub: '' }
}

/* ---------- 一级：全身态 ---------- */
export function WelcomePanel({ api }: { api: PanelApi }) {
  return (
    <div className="animate-rise space-y-4">
      <div>
        <h2 className="text-xl font-bold text-ink">点击人体，逐层探索</h2>
        <p className="mt-1 text-sm text-muted">大肌群 → 亚肌群 → 起止点 / 关节活动 / 训练动作 / 拉伸方案。共 6 大肌群、{MUSCLES.length} 个亚肌群、{JOINTS.reduce((n, j) => n + j.actions.length, 0)} 个关节活动。</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {GROUPS.map((g) => (
          <button key={g.id} onClick={() => api.onSelectGroup(g.id)} className="card group flex items-center gap-3 p-3 text-left transition hover:border-zinc-400 hover:bg-raised">
            <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: GROUP_COLOR[g.id] }} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-ink">{groupTitle(g.name).main}</span>
              <span className="block truncate text-xs text-muted">
                {groupTitle(g.name).sub ? groupTitle(g.name).sub + ' · ' : ''}{g.muscleIds.length} 个亚肌群
              </span>
            </span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {(['A', 'B'] as const).map((k) => {
          const path = OVERVIEW[k]
          const item = path ? toGalleryItem(path, k === 'A' ? 'A 表总览 · 关节活动的肌肉' : 'B 表总览 · 肌肉的关节活动') : null
          return (
            <div key={k} className="card overflow-hidden">
              {item ? (
                <>
                  <SmartImage src={item.src} alt={item.title} ratio={ratioOf(item.width, item.height)} onClick={() => api.onOpenLightbox([item], 0)} />
                  <div className="truncate px-3 py-2 text-xs text-muted">{item.title}</div>
                </>
              ) : (
                <div className="p-3 text-xs text-muted">总览图缺失</div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ---------- 二级：大肌群拆解 ---------- */
export function GroupPanel({ groupId, api }: { groupId: GroupId; api: PanelApi }) {
  const group = GROUP_BY_ID[groupId]
  const ov = toGalleryItem(group.overviewImage)
  return (
    <div className="animate-rise space-y-4">
      <div className="flex items-start gap-3">
        <span className="mt-1.5 h-3 w-3 shrink-0 rounded-full" style={{ background: GROUP_COLOR[groupId] }} />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold text-ink">{group.name}</h2>
          <p className="text-sm text-muted">选择一个亚肌群查看详情</p>
        </div>
        <button className="btn" onClick={api.onExit}>返回全身</button>
        <button className="btn" onClick={() => api.onOpenOverview('B')}>B 表总览图</button>
      </div>
      {ov && (
        <div className="card overflow-hidden">
          <SmartImage src={ov.src} alt={imageTitle(ov.path)} ratio={ratioOf(ov.width, ov.height)} onClick={() => api.onOpenLightbox([ov], 0)} />
          <div className="px-3 py-2 text-xs text-muted">{imageTitle(ov.path)} · 点击放大</div>
        </div>
      )}
      <div className="space-y-2">
        {group.muscleIds.map((id) => {
          const m = MUSCLE_BY_ID[id]
          const roles = m.joint_actions.filter((j) => j.role === '主').map((j) => j.action)
          return (
            <button key={id} onClick={() => api.onSelectMuscle(id)} className="card flex w-full items-center gap-3 p-3 text-left transition hover:border-zinc-400 hover:bg-raised">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-xs font-bold text-[#141517]" style={{ background: GROUP_COLOR[groupId] }}>
                {m.name.slice(0, 2)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">{m.name}</span>
                <span className="block truncate text-xs text-muted">{roles.length ? `主：${roles.join(' · ')}` : '查看关节活动与训练动作'}</span>
              </span>
              <span className="rounded border border-line px-1.5 py-0.5 text-[11px] text-muted">{VIEWS[MUSCLE_VIEW[id]].label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ---------- 三级：亚肌群详情 ---------- */
export function MusclePanel({ muscle, api }: { muscle: Muscle; api: PanelApi }) {
  const color = GROUP_COLOR[muscle.groupId]
  const noteImage = imageFromNote(muscle.origin_note)

  // 高清原图：分区图 + 关联图 + 拉伸图，按路径去重
  const gallery: GalleryItem[] = []
  const push = (path: string | null | undefined, title?: string) => {
    if (path && !gallery.some((g) => g.path === path)) {
      const item = toGalleryItem(path, title)
      if (item) gallery.push(item)
    }
  }
  push(muscle.overviewImage)
  muscle.images.forEach((p) => push(p))
  push(muscle.stretch?.image)
  const open = (path: string) => api.onOpenLightbox(gallery, Math.max(0, gallery.findIndex((g) => g.path === path)))

  return (
    <div className="animate-rise space-y-4">
      <div className="flex items-start gap-3">
        <span className="mt-1.5 h-3 w-3 shrink-0 rounded-full" style={{ background: color }} />
        <div className="min-w-0 flex-1">
          <div className="text-xs text-muted">
            {muscle.groupName} · {VIEWS[MUSCLE_VIEW[muscle.id]].label}视图
          </div>
          <h2 className="text-xl font-bold leading-tight text-ink">{muscle.name}</h2>
        </div>
        <button className="btn" onClick={() => api.onSelectGroup(muscle.groupId)}>返回{muscle.groupName.split('（')[0]}</button>
      </div>

      <Section title="解剖起止点" index={1}>
        {muscle.origin && muscle.insertion ? (
          <dl className="space-y-2 text-sm">
            {[
              ['起点', muscle.origin],
              ['止点', muscle.insertion],
            ].map(([k, v]) => (
              <div key={k} className="flex gap-3 rounded-lg bg-raised px-3 py-2">
                <dt className="w-8 shrink-0 font-semibold" style={{ color }}>
                  {k}
                </dt>
                <dd className="text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <div className="flex items-start gap-3 rounded-lg border border-dashed border-line bg-raised px-3 py-2.5 text-sm">
            <span className="text-base" aria-hidden="true">ℹ️</span>
            <div className="min-w-0 flex-1">
              <p className="text-ink">{cleanNote(muscle.origin_note)}</p>
              {(noteImage || muscle.overviewImage) && (
                <button className="btn mt-2" onClick={() => open(noteImage || muscle.overviewImage)}>
                  查看分区原图
                </button>
              )}
            </div>
          </div>
        )}
      </Section>

      <Section title="参与的关节活动" index={2}>
        <ul className="space-y-2">
          {muscle.joint_actions.map((ja) => {
            const linked = ja.actionId !== null
            return (
              <li key={ja.action + ja.role}>
                <button
                  type="button"
                  disabled={!linked}
                  onClick={() => ja.actionId && api.onOpenAction(ja.actionId)}
                  className={`flex w-full items-start gap-3 rounded-lg border px-3 py-2 text-left text-sm transition ${linked ? 'cursor-pointer border-line bg-raised hover:border-amber-400/60 hover:bg-overlay' : 'cursor-default border-transparent bg-raised'}`}
                  title={linked ? '在 A 表中查看该动作的全部协同肌' : '原表未单列该关节活动'}
                >
                  <span className={`mt-px shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold ${ROLE_STYLE[ja.role]}`}>{ROLE_LABEL[ja.role]}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink">{ja.action}</span>
                    <span className="block text-xs text-muted">{ja.description}</span>
                  </span>
                  {linked && <span className="shrink-0 text-xs text-amber-500 dark:text-amber-300">协同肌 ›</span>}
                </button>
              </li>
            )
          })}
        </ul>
      </Section>

      <Section title="推荐训练动作" index={3}>
        <ul className="space-y-2">
          {muscle.recommended_exercises.map((ex, i) => {
            const tag = exCategory(ex.type)
            return (
              <li key={ex.name + i} className="rounded-lg bg-raised px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-ink">{ex.name}</span>
                  <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${tag.cls}`}>{tag.label}</span>
                </div>
                <div className="mt-1.5 inline-flex flex-wrap items-center gap-1.5 rounded-md bg-[#ffb020]/12 px-2 py-1 text-xs text-amber-600 dark:text-amber-300">
                  <span className="opacity-70">动作模式</span>
                  <span className="font-mono font-medium">{ex.pattern}</span>
                </div>
              </li>
            )
          })}
        </ul>
      </Section>

      <Section title="科学拉伸方案" index={4}>
        {muscle.stretch ? (
          <div className="space-y-3">
            <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-1.5 text-sm sm:gap-2">
              <div className="rounded-lg bg-raised p-3">
                <div className="mb-1 text-xs font-semibold text-sky-600 dark:text-sky-300">缩短姿势</div>
                <div className="text-ink">{muscle.stretch.shorten}</div>
              </div>
              <div className="grid place-items-center text-lg text-muted" aria-hidden="true">⇄</div>
              <div className="rounded-lg bg-raised p-3">
                <div className="mb-1 text-xs font-semibold" style={{ color }}>
                  拉长姿势
                </div>
                <div className="text-ink">{muscle.stretch.lengthen}</div>
              </div>
            </div>
            <div className="rounded-lg border border-line px-3 py-2.5 text-sm">
              <div className="mb-1 text-xs font-semibold text-muted">动作要点</div>
              <p className="text-ink">{muscle.stretch.cue}</p>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-line bg-raised px-3 py-3 text-sm text-muted">原表未单列独立拉伸方案，可参考同肌群其他亚肌群的拉伸图谱。</div>
        )}
      </Section>

      <Section title={`高清原图画廊（${gallery.length}）`} index={5}>
        {gallery.length ? (
          <div className="grid grid-cols-2 gap-2">
            {gallery.map((g) => (
              <div key={g.path} className="overflow-hidden rounded-lg border border-line">
                <SmartImage src={g.src} alt={g.title} ratio={ratioOf(g.width, g.height)} onClick={() => open(g.path)} />
                <div className="truncate px-2 py-1.5 text-[11px] text-muted">{g.title}</div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">暂无关联原图。</p>
        )}
      </Section>
    </div>
  )
}

/* ---------- A 表：按关节活动查肌肉 ---------- */
export function ActionPanel({ actionId, facing, api, single }: { actionId: string | null; facing: View; api: PanelApi; single: boolean }) {
  const action = actionId ? JOINTS.flatMap((j) => j.actions).find((a) => a.id === actionId) ?? null : null
  return (
    <div className="animate-rise space-y-4">
      <div>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-ink">按关节活动查肌肉</h2>
          <button className="btn" onClick={() => api.onOpenOverview('A')}>A 表总览图</button>
        </div>
        <p className="text-sm text-muted">选择一个关节活动，人体图会同步高亮全部参与肌群。</p>
      </div>
      {JOINTS.map((joint) => (
        <div key={joint.joint}>
          <div className="mb-2 text-xs font-semibold tracking-wide text-muted">{joint.joint}</div>
          <div className="flex flex-wrap gap-2">
            {joint.actions.map((a) => (
              <button key={a.id} onClick={() => api.onOpenAction(a.id)} className={`btn ${a.id === actionId ? 'btn-active' : ''}`} aria-pressed={a.id === actionId}>
                {a.action}
              </button>
            ))}
          </div>
        </div>
      ))}
      {action && <ActionDetail action={action} facing={facing} api={api} single={single} />}
    </div>
  )
}

function ActionDetail({ action, facing, api, single }: { action: JointAction; facing: View; api: PanelApi; single: boolean }) {
  const img = toGalleryItem(action.image)
  const there = action.muscleIds.filter((id) => MUSCLE_VIEW[id] !== facing)
  return (
    <div className="space-y-4">
      <div className="card p-4">
        <div className="text-xs text-muted">{action.joint} · A 表</div>
        <h3 className="text-lg font-bold text-ink">{action.action}</h3>
        <p className="mt-1 text-sm text-ink">{action.description}</p>
        {img && (
          <div className="mt-3 overflow-hidden rounded-lg border border-line">
            <SmartImage src={img.src} alt={img.title} ratio={ratioOf(img.width, img.height)} onClick={() => api.onOpenLightbox([img], 0)} />
            <div className="px-3 py-2 text-xs text-muted">{img.title} · 点击放大</div>
          </div>
        )}
      </div>

      <Section title="参与肌肉" index={1}>
        <ul className="space-y-2 text-sm">
          {action.muscles.map((name) => {
            const ids = resolveActionMuscle(name, MUSCLES)
            return (
              <li key={name} className="rounded-lg bg-raised px-3 py-2">
                <div className="font-semibold text-ink">{name}</div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {ids.length ? (
                    ids.map((id) => (
                      <button key={id} onClick={() => api.onSelectMuscle(id)} className="rounded-full border border-[#ffb020]/50 bg-[#ffb020]/15 px-2.5 py-0.5 text-xs font-medium text-amber-600 transition hover:bg-[#ffb020]/30 dark:text-amber-300">
                        {MUSCLE_BY_ID[id]?.name ?? id} ›
                      </button>
                    ))
                  ) : (
                    <span className="rounded-full border border-dashed border-line px-2 py-0.5 text-xs text-muted">{name}</span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
        {/* 双面并排时两面都已显示，无需提示切换 */}
        {single && there.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-line px-3 py-2 text-xs text-muted">
            <span>
              另有 {there.length} 块参与肌肉在{VIEWS[there.length ? MUSCLE_VIEW[there[0]] : facing].label}视图：
            </span>
            <button className="btn" onClick={() => api.onFlip(MUSCLE_VIEW[there[0]])}>
              切到{VIEWS[MUSCLE_VIEW[there[0]]].label}视图
            </button>
          </div>
        )}
      </Section>

      <Section title="代表动作" index={2}>
        <ul className="flex flex-wrap gap-2">
          {action.exercises.map((e) => (
            <li key={e} className="rounded-lg bg-raised px-3 py-1.5 text-sm text-ink">
              {e}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}

