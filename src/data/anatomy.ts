import raw from '../../解剖与动作图谱资料/anatomy_data.json'
import type { GroupId, JointAction, Mode, Muscle } from './types'
import { linkMuscleAction, resolveActionMuscle } from './muscleLink'

interface RawMuscle {
  id: string
  name: string
  origin: string | null
  insertion: string | null
  origin_note?: string
  joint_actions: Array<{ action: string; role: string; description: string }>
  recommended_exercises: Array<{ name: string; pattern: string; type: string }>
  stretch: { shorten: string; lengthen: string; cue: string; image: string } | null
  images: string[]
}

interface RawData {
  meta: { source: string; scope: string; simplification_note: string }
  major_groups: Array<{ id: string; name: string; overview_image: string; sub_muscles: RawMuscle[] }>
  joint_actions: Array<{ id: string; joint: string; action: string; description: string; muscles: string[]; exercises: string[]; image: string }>
}

const data = raw as unknown as RawData

export const META = data.meta
/** 6 大肌群，按原表顺序 */
export const GROUPS = data.major_groups.map((g) => ({
  id: g.id as GroupId,
  name: g.name,
  overviewImage: g.overview_image,
  muscleIds: g.sub_muscles.map((m) => m.id),
}))
export const GROUP_BY_ID = Object.fromEntries(GROUPS.map((g) => [g.id, g])) as Record<GroupId, (typeof GROUPS)[number]>

const linkable = data.joint_actions.map((a) => ({ id: a.id, action: a.action }))

export const MUSCLES: Muscle[] = data.major_groups.flatMap((g) =>
  g.sub_muscles.map((m) => ({
    ...m,
    joint_actions: m.joint_actions.map((ja) => ({ ...ja, role: ja.role as Muscle['joint_actions'][number]['role'], actionId: linkMuscleAction(ja.action, linkable) })),
    stretch: m.stretch ?? null,
    groupId: g.id as GroupId,
    groupName: g.name,
    overviewImage: g.overview_image,
  })),
)
export const MUSCLE_BY_ID = Object.fromEntries(MUSCLES.map((m) => [m.id, m])) as Record<string, Muscle>

export const ACTIONS: JointAction[] = data.joint_actions.map((a) => ({
  ...a,
  muscleIds: a.muscles.flatMap((name) => resolveActionMuscle(name, MUSCLES)),
}))
export const ACTION_BY_ID = Object.fromEntries(ACTIONS.map((a) => [a.id, a])) as Record<string, JointAction>

/** 关节活动按关节分组（保持原表顺序） */
export const JOINTS = ACTIONS.reduce<Array<{ joint: string; actions: JointAction[] }>>((acc, a) => {
  const hit = acc.find((j) => j.joint === a.joint)
  if (hit) hit.actions.push(a)
  else acc.push({ joint: a.joint, actions: [a] })
  return acc
}, [])

export interface SearchResult {
  kind: 'muscle' | 'exercise' | 'action'
  label: string
  sub: string
  muscleId?: string
  actionId?: string
}

/** 全局搜索：亚肌群 / 训练动作 / 关节活动 */
export function search(query: string, limit = 12): SearchResult[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const out: SearchResult[] = []
  const push = (r: SearchResult) => out.length < limit && out.push(r)
  for (const m of MUSCLES) if (m.name.toLowerCase().includes(q)) push({ kind: 'muscle', label: m.name, sub: m.groupName, muscleId: m.id })
  for (const a of ACTIONS) if (a.action.toLowerCase().includes(q)) push({ kind: 'action', label: a.action, sub: `${a.joint} · A 表`, actionId: a.id })
  for (const m of MUSCLES) {
    for (const e of m.recommended_exercises) {
      if (e.name.toLowerCase().includes(q) || e.pattern.toLowerCase().includes(q)) {
        push({ kind: 'exercise', label: e.name, sub: `${m.name} · ${e.pattern}`, muscleId: m.id })
      }
    }
  }
  return out
}

export type Navigate =
  | { type: 'muscle'; id: string }
  | { type: 'action'; id: string }
  | { type: 'group'; id: GroupId }

/** 解析 URL Hash（#muscle=… / #action=… / #group=…） */
export function parseHash(hash: string): Navigate | null {
  const [key, value] = hash.replace(/^#/, '').split('=')
  if (!value) return null
  if (key === 'muscle' && MUSCLE_BY_ID[value]) return { type: 'muscle', id: value }
  if (key === 'action' && ACTION_BY_ID[value]) return { type: 'action', id: value }
  if (key === 'group' && (GROUP_BY_ID as Record<string, unknown>)[value]) return { type: 'group', id: value as GroupId }
  return null
}

export function toHash(mode: Mode, muscleId: string | null, groupId: GroupId | null, actionId: string | null): string {
  if (mode === 'action' && actionId) return `#action=${actionId}`
  if (muscleId) return `#muscle=${muscleId}`
  if (groupId) return `#group=${groupId}`
  return ''
}
