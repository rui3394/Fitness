// verify-data 的核心检查（纯函数，不依赖 Node API / DOM）。
// 由 scripts/verify-data.mjs 打包后在 Node 中执行，保证校验用的映射与前端完全一致。
import { resolveActionMuscle, linkMuscleAction } from './muscleLink'
import { REGIONS, HOTSPOTS, MUSCLE_VIEW, GROUP_COLOR, PATHS, musclesInView, type View } from './bodyMap'

export interface VerifyInput {
  data: {
    meta: { source: string; simplification_note: string }
    major_groups: Array<{ id: string; name: string; overview_image: string; sub_muscles: Array<Record<string, unknown> & { id: string; name: string; joint_actions?: Array<{ action: string }> }> }>
    joint_actions: Array<{ id: string; action: string; muscles: string[]; image: string }>
  }
  manifest: { images: Record<string, { webp: string }> }
  /** 资料目录下的全部文件（相对路径，正斜杠） */
  diskFiles: string[]
  /** public/atlas 下的全部文件（相对项目根，正斜杠） */
  atlasFiles: string[]
}

export interface VerifyResult {
  ok: boolean
  lines: Array<{ level: 'ok' | 'error'; text: string }>
  stats: { muscles: number; actions: number; originalImages: number; webp: number; errors: number }
}

/** 收集 JSON 中引用到的全部图片路径 */
function referencedImages(data: VerifyInput['data']): string[] {
  const out = new Set<string>()
  const add = (p: unknown) => typeof p === 'string' && p && out.add(p)
  for (const g of data.major_groups) {
    add(g.overview_image)
    for (const m of g.sub_muscles) {
      const stretch = m.stretch as { image?: string } | null | undefined
      add(stretch?.image)
      for (const i of (m.images as string[] | undefined) ?? []) add(i)
    }
  }
  for (const a of data.joint_actions) add(a.image)
  return [...out]
}

export function runVerification({ data, manifest, diskFiles, atlasFiles }: VerifyInput): VerifyResult {
  const lines: VerifyResult['lines'] = []
  const ok = (text: string) => lines.push({ level: 'ok', text })
  const fail = (text: string) => lines.push({ level: 'error', text })

  const muscles = data.major_groups.flatMap((g) => g.sub_muscles.map((m) => ({ ...m, groupId: g.id })))
  const byId = new Map(muscles.map((m) => [m.id, m]))

  // 1. 结构与数量
  lines.push({ level: 'ok', text: `肌群 ${data.major_groups.length} 个，亚肌群 ${muscles.length} 个，关节活动 ${data.joint_actions.length} 个` })
  if (muscles.length !== 23) fail(`亚肌群数量应为 23，实际 ${muscles.length}`)
  if (data.joint_actions.length !== 12) fail(`关节活动数量应为 12，实际 ${data.joint_actions.length}`)
  if (byId.size !== muscles.length) fail('存在重复的亚肌群 ID')

  // 2. 图片：引用路径必须存在于磁盘，且已转换为 WebP
  const referenced = referencedImages(data)
  const imageDirs = new Set(diskFiles.map((f) => f.split('/')[0]).filter((d) => /^\d+_/.test(d)))
  const originals = diskFiles.filter((f) => /\.(png|jpe?g)$/i.test(f) && imageDirs.has(f.split('/')[0]))
  let imageErrors = 0
  for (const p of referenced) {
    if (!diskFiles.includes(p)) {
      fail(`原图缺失：${p}`)
      imageErrors++
    } else if (!manifest.images[p]) {
      fail(`映射表缺少：${p}（请运行 npm run prepare:images）`)
      imageErrors++
    } else if (!atlasFiles.includes(manifest.images[p].webp)) {
      fail(`WebP 缺失：${manifest.images[p].webp}`)
      imageErrors++
    }
  }
  for (const p of Object.keys(manifest.images)) {
    if (!diskFiles.includes(p)) fail(`映射表指向不存在的原图：${p}`)
  }
  for (const p of originals) {
    if (!manifest.images[p]) {
      fail(`原图未转换：${p}`)
      imageErrors++
    }
  }
  if (originals.length !== 34) fail(`原图总数应为 34，实际 ${originals.length}`)
  const webpCount = atlasFiles.filter((f) => f.endsWith('.webp')).length
  if (webpCount !== originals.length) fail(`WebP 数量（${webpCount}）与原图数量（${originals.length}）不一致`)
  if (!imageErrors) ok(`图片：JSON 引用 ${referenced.length} 条路径 100% 存在并已转 WebP；原图 ${originals.length} 张全部转换（WebP ${webpCount}）`)

  // 3. SVG 热区：23 个亚肌群 ID 与热区一一对应
  const hotMuscles = new Set<string>()
  for (const regions of Object.values(REGIONS)) {
    for (const r of regions) {
      if (!byId.has(r.muscle)) fail(`热区引用了不存在的亚肌群：${r.muscle}`)
      if (r.group !== byId.get(r.muscle)?.groupId) fail(`热区分组不一致：${r.muscle}（${r.group}）`)
      for (const s of r.src) hotMuscles.add(s)
    }
  }
  for (const h of HOTSPOTS) {
    if (!byId.has(h.muscle)) fail(`热点引用了不存在的亚肌群：${h.muscle}`)
    if (h.group !== byId.get(h.muscle)?.groupId) fail(`热点分组不一致：${h.muscle}（${h.group}）`)
  }
  for (const [view, regions] of Object.entries(REGIONS)) {
    for (const r of regions) {
      for (const s of r.src) {
        if (!PATHS[view as View][s]) {
          fail(`热区引用了不存在的 SVG 路径：${view}/${s}（${r.muscle}）`)
          imageErrors++
        }
      }
    }
  }
  const uncovered = muscles.filter((m) => !(m.id in MUSCLE_VIEW) || musclesInView(MUSCLE_VIEW[m.id]).indexOf(m.id) < 0)
  if (uncovered.length) fail(`未映射到 SVG 热区的亚肌群：${uncovered.map((m) => m.id).join(', ')}`)
  else ok(`SVG 热区：${muscles.length} 个亚肌群 100% 可点击（正面 ${musclesInView('front').length} 个，背面 ${musclesInView('back').length} 个）`)
  for (const id of Object.keys(MUSCLE_VIEW)) if (!byId.has(id)) fail(`MUSCLE_VIEW 含未知 ID：${id}`)

  // 4. A 表肌肉名称 -> 亚肌群 关联
  let unresolved = 0
  for (const a of data.joint_actions) {
    for (const name of a.muscles) {
      const ids = resolveActionMuscle(name, muscles)
      if (!ids.length) {
        fail(`关节活动「${a.action}」的肌肉「${name}」无法关联到亚肌群`)
        unresolved++
      }
    }
  }
  if (!unresolved) ok(`A 表：${data.joint_actions.length} 个关节活动的肌肉名称全部可关联高亮`)

  // 5. B 表关节活动 -> A 表 跳转（允许原表未单列，但给出统计）
  let linkable = 0
  let total = 0
  for (const m of muscles) {
    for (const ja of m.joint_actions ?? []) {
      total++
      if (linkMuscleAction(ja.action, data.joint_actions)) linkable++
    }
  }
  ok(`B 表：${total} 条关节活动中 ${linkable} 条可跳转到 A 表（其余为原表未单列的肩胛骨/脊柱/骨盆活动）`)

  for (const g of data.major_groups) if (!(g.id in GROUP_COLOR)) fail(`缺少肌群配色：${g.id}`)

  const errors = lines.filter((l) => l.level === 'error').length
  return {
    ok: errors === 0,
    lines,
    stats: { muscles: muscles.length, actions: data.joint_actions.length, originalImages: originals.length, webp: webpCount, errors },
  }
}
