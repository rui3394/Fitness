export type GroupId = 'shoulder' | 'chest' | 'back' | 'arms' | 'core' | 'legs_glutes'
export type Role = '主' | '次' | '辅'
export type Mode = 'muscle' | 'action'

export interface MuscleAction {
  /** 原表中的关节活动名称（可能带角度/注释后缀） */
  action: string
  role: Role
  description: string
  /** 可跳转的 A 表关节活动 ID；原表未单列（如肩胛骨活动）时为 null */
  actionId: string | null
}

export interface Exercise {
  name: string
  pattern: string
  type: string
}

export interface Stretch {
  shorten: string
  lengthen: string
  cue: string
  image: string
}

export interface Muscle {
  id: string
  name: string
  origin: string | null
  insertion: string | null
  origin_note?: string
  joint_actions: MuscleAction[]
  recommended_exercises: Exercise[]
  stretch: Stretch | null
  images: string[]
  groupId: GroupId
  groupName: string
  overviewImage: string
}

export interface JointAction {
  id: string
  joint: string
  action: string
  description: string
  /** 原表中的肌肉名称（可能为复合/带注释写法） */
  muscles: string[]
  exercises: string[]
  image: string
  /** 解析后的亚肌群 ID */
  muscleIds: string[]
}
