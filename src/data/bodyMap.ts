// 人体 SVG 热区映射：23 个亚肌群 -> 参考图系中的路径。
// 路径数据来自 vulovix/body-muscles（Apache-2.0，Copyright 2024 Ivan Vulović），见 src/data/bodyPaths.json。
// 正面坐标 x≈0–35，背面 x≈37–72，y 0–93。

import paths from './bodyPaths.json'
import type { GroupId } from './types'

export type View = 'front' | 'back'
export const VIEWS: Record<View, { label: string; en: string }> = {
  front: { label: '正面', en: 'Anterior' },
  back: { label: '背面', en: 'Posterior' },
}

/** 左右镜像轴 */
export const CENTER: Record<View, number> = { front: 15.8, back: 52.5 }
/** 两侧留白给引导线标签 */
export const VIEW_BOX: Record<View, string> = { front: '-6.7 0 45 93', back: '30 0 45 93' }

export const GROUP_COLOR: Record<GroupId, string> = {
  shoulder: '#ff6b57',
  chest: '#f5a524',
  back: '#2dd4bf',
  arms: '#a78bfa',
  core: '#38bdf8',
  legs_glutes: '#a3e635',
}
export const GROUP_ORDER: GroupId[] = ['shoulder', 'chest', 'back', 'arms', 'core', 'legs_glutes']

const both = (base: string) => [`${base}-left`, `${base}-right`]

interface Region {
  muscle: string
  group: GroupId
  src: string[]
  /** 同一路径按高度裁切，用于拆分中胸/下胸 */
  clip?: 'upper' | 'lower'
}

export const REGIONS: Record<View, Region[]> = {
  front: [
    { muscle: 'anterior_deltoid', group: 'shoulder', src: both('shoulder-front') },
    { muscle: 'lateral_deltoid', group: 'shoulder', src: both('shoulder-side') },
    { muscle: 'upper_chest', group: 'chest', src: both('chest-upper') },
    { muscle: 'middle_chest', group: 'chest', src: both('chest-lower'), clip: 'upper' },
    { muscle: 'lower_chest', group: 'chest', src: both('chest-lower'), clip: 'lower' },
    { muscle: 'biceps_brachii', group: 'arms', src: both('biceps') },
    { muscle: 'brachioradialis', group: 'arms', src: both('forearm') },
    // 注意：参考图系里 abs-upper / abs-lower 的几何位置是腰下方的骨盆区，
    // 腹部正中的腹直肌方块实际在 obliques / serratus-anterior 路径中
    { muscle: 'rectus_abdominis', group: 'core', src: [...both('obliques'), ...both('serratus-anterior')] },
    { muscle: 'quadriceps', group: 'legs_glutes', src: both('quads') },
  ],
  back: [
    { muscle: 'posterior_deltoid', group: 'shoulder', src: both('deltoid-rear') },
    { muscle: 'upper_trapezius', group: 'back', src: both('traps-upper') },
    { muscle: 'middle_lower_trapezius', group: 'back', src: [...both('traps-mid'), ...both('traps-lower')] },
    { muscle: 'latissimus_dorsi', group: 'back', src: [...both('lats-upper'), ...both('lats-mid'), ...both('lats-lower')] },
    { muscle: 'erector_spinae', group: 'back', src: [...both('lower-back-erectors'), ...both('lower-back-ql')] },
    { muscle: 'triceps_brachii', group: 'arms', src: [...both('triceps-long'), ...both('triceps-lateral')] },
    { muscle: 'brachioradialis', group: 'arms', src: [...both('forearm-flexors'), ...both('forearm-extensors')] },
    { muscle: 'gluteus_maximus', group: 'legs_glutes', src: both('gluteus-maximus') },
    { muscle: 'hamstrings', group: 'legs_glutes', src: [...both('hamstrings-medial'), ...both('hamstrings-lateral')] },
    { muscle: 'gastrocnemius', group: 'legs_glutes', src: [...both('calves-gastroc-medial'), ...both('calves-gastroc-lateral')] },
    { muscle: 'soleus', group: 'legs_glutes', src: both('calves-soleus') },
  ],
}

/** 深层/重叠亚肌群：图上没有独立轮廓，用热点圆点 + 引导线标签保证可达 */
export interface Hotspot {
  muscle: string
  group: GroupId
  view: View
  text: string
  /** 热点坐标（身体左半侧，右侧按 CENTER 镜像） */
  ax: number
  ay: number
  /** 标签锚点 */
  lx: number
  ly: number
  /** 标签朝身体外侧延伸（文字起点在锚点上），用于手臂外侧的标签 */
  flip?: boolean
}

export const HOTSPOTS: Hotspot[] = [
  { muscle: 'supraspinatus', group: 'shoulder', view: 'back', text: '冈上肌', ax: 47.6, ay: 15.2, lx: 37.4, ly: 13.4 },
  { muscle: 'infraspinatus', group: 'back', view: 'back', text: '冈下肌', ax: 46.2, ay: 20.6, lx: 37.4, ly: 17.6 },
  { muscle: 'teres_major', group: 'back', view: 'back', text: '大圆肌', ax: 48.3, ay: 23.5, lx: 37.4, ly: 21.8 },
  { muscle: 'brachialis', group: 'arms', view: 'back', text: '肱肌', ax: 39.3, ay: 25.6, lx: 37.4, ly: 25.2 },
  { muscle: 'brachialis', group: 'arms', view: 'front', text: '肱肌', ax: 29.6, ay: 28.2, lx: 31.6, ly: 28.2, flip: true },
]

/** 每个亚肌群的主视图（选中后人体图自动切到该面） */
export const MUSCLE_VIEW: Record<string, View> = {
  anterior_deltoid: 'front',
  lateral_deltoid: 'front',
  posterior_deltoid: 'back',
  supraspinatus: 'back',
  upper_chest: 'front',
  middle_chest: 'front',
  lower_chest: 'front',
  latissimus_dorsi: 'back',
  teres_major: 'back',
  infraspinatus: 'back',
  upper_trapezius: 'back',
  middle_lower_trapezius: 'back',
  erector_spinae: 'back',
  biceps_brachii: 'front',
  brachialis: 'front',
  brachioradialis: 'front',
  triceps_brachii: 'back',
  rectus_abdominis: 'front',
  quadriceps: 'front',
  gluteus_maximus: 'back',
  hamstrings: 'back',
  gastrocnemius: 'back',
  soleus: 'back',
}

/** 某视图下可见（可点击）的亚肌群 */
export function musclesInView(view: View): string[] {
  return [...new Set([...REGIONS[view].map((r) => r.muscle), ...HOTSPOTS.filter((h) => h.view === view).map((h) => h.muscle)])]
}

export const PATHS: Record<View, Record<string, string>> = { front: paths.front, back: paths.back }
