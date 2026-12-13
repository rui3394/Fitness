import manifest from '../generated/atlas.json'

export interface AtlasEntry {
  webp: string
  title: string
  group: string
  width: number
  height: number
  bytes: number
}

const entries = (manifest as { images: Record<string, AtlasEntry> }).images
const BASE = import.meta.env.BASE_URL

export function atlasEntry(path?: string | null): AtlasEntry | undefined {
  return path ? entries[path] : undefined
}

/** 原始相对路径 -> 部署安全的 WebP URL（经 base 前缀） */
export function imgUrl(path: string): string {
  const e = entries[path]
  return e ? BASE + e.webp : ''
}

/** 去掉目录编号与序号后的中文标题，例如「29_…/05_肩水平内收.png」->「肩水平内收」 */
export function imageTitle(path: string): string {
  const e = entries[path]
  return e ? `${e.group} · ${e.title}` : path.split('/').pop() || path
}

/** A 表 / B 表总览原图 */
function findOverview(marker: string): string | null {
  return Object.keys(entries).find((k) => k.includes(marker)) ?? null
}
export const OVERVIEW = {
  A: findOverview('00_总览_A表'),
  B: findOverview('00_总览_B表'),
}

export const OVERVIEW_LABEL = { A: 'A 表总览 · 关节活动的肌肉', B: 'B 表总览 · 肌肉的关节活动' } as const

export interface GalleryItem {
  path: string
  src: string
  title: string
  width: number
  height: number
}

export function toGalleryItem(path: string, title?: string): GalleryItem | null {
  const e = entries[path]
  if (!e) return null
  return { path, src: BASE + e.webp, title: title ?? imageTitle(path), width: e.width, height: e.height }
}

/** 从 origin_note 文字中找出它提到的原图路径（如「详见 30_…/04_背部肌群.png」） */
export function imageFromNote(note?: string): string | null {
  if (!note) return null
  return Object.keys(entries).find((k) => note.includes(k)) ?? null
}
