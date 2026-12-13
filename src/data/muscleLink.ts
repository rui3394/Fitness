// A 表（关节活动 -> 肌肉）与 B 表（肌肉 -> 关节活动）之间的名称关联。
// 原表中名称常带注释或合并写法，如「肱三头肌长头（不能过伸）」「上胸中胸」「肩伸（不能过伸）」，
// 这里统一做「去注释后缀 + 前缀/包含」匹配；无规律可循的合并写法登记在别名表中。
// 纯函数、无副作用：前端与 verify-data 脚本共用。

/** 去掉括号及其后的注释，例如「肩内收（0–30°末端）」->「肩内收」 */
export function stripNote(name: string): string {
  return name.replace(/[（(].*$/, '').trim()
}

/** 合并写法 -> 亚肌群 ID（原表未提供 ID，只能按名称登记） */
export const ACTION_MUSCLE_ALIASES: Record<string, string[]> = {
  下中胸: ['middle_chest', 'lower_chest'],
}

/** 把 A 表中的一个肌肉名称解析为亚肌群 ID 列表 */
export function resolveActionMuscle(name: string, muscles: Array<{ id: string; name: string }>): string[] {
  const key = stripNote(name)
  const known = new Set(muscles.map((m) => m.id))
  const alias = ACTION_MUSCLE_ALIASES[key]
  if (alias) return alias.filter((id) => known.has(id))
  return muscles
    .filter((m) => {
      const base = stripNote(m.name)
      return key === base || key.startsWith(base) || key.includes(base)
    })
    .map((m) => m.id)
}

/** 把 B 表中某肌群的一条关节活动关联到 A 表条目，返回 ID 或 null */
export function linkMuscleAction(name: string, actions: Array<{ id: string; action: string }>): string | null {
  const key = stripNote(name)
  const hits = actions
    .map((a) => ({ id: a.id, base: stripNote(a.action) }))
    .filter((a) => key === a.base || key.startsWith(a.base) || key.includes(a.base))
  // 取最长匹配，避免「肩屈」误配到更长的名称
  return hits.sort((a, b) => b.base.length - a.base.length)[0]?.id ?? null
}
