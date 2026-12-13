# 健身解剖与动作图谱

基于 `解剖与动作图谱资料/anatomy_data.json` 构建的纯静态交互应用：**可点击人体 SVG（6 大肌群 → 23 个亚肌群）+ WebP 高清原图按需预览**，无后端依赖，可部署到 GitHub Pages 或任意静态托管。

## 功能

- **三级递进**：全身态（悬停高亮大肌群）→ 聚焦态（平滑放大 viewBox，拆出全部亚肌群，画布下方同步提供切换胶囊栏）→ 详情面板（起止点、关节活动、推荐动作、拉伸方案、原图画廊）。
- **正 / 背面视图**：一键切换或桌面端双面并排；选中位于背面的亚肌群时自动切面。
- **双向反查**：B 表视角（按肌群查动作）与 A 表视角（按关节活动查肌肉，人体图同步高亮全部参与肌群）；A / B 表总览图可一键在灯箱打开。
- **全局搜索**：按中文关键词搜亚肌群、训练动作、关节活动。
- **灯箱**：滚轮 / 双指缩放、拖拽平移、左右切换、Esc 关闭。
- **URL Hash 状态同步**：`#muscle=anterior_deltoid` / `#group=shoulder` / `#action=shoulder_flexion`，刷新与分享可还原。
- **浅色 / 深色主题**，响应式（桌面双栏，移动端上下堆叠）。
- 原图全部 `loading="lazy"` + 骨架屏 + 失败兜底；`origin` 为空的亚肌群自动降级展示 `origin_note` 并可跳转分区原图。

## 本地运行

要求 Node.js ≥ 18。

```bash
npm install          # 安装依赖（postinstall 会在缺失时自动生成 WebP）
npm run dev          # 开发服务器
```

## 常用脚本

| 命令 | 作用 |
| --- | --- |
| `npm run prepare:images` | 将 4 个目录共 34 张原图转为 WebP（quality 86）输出到 `public/atlas/`，并生成路径映射表 `src/generated/atlas.json`（安全的 ASCII 文件名，规避 GitHub Pages 中文编码问题） |
| `npm run verify-data` | 数据完整性校验：图片路径 100% 存在、23 个亚肌群全部映射到 SVG 热区、12 个关节活动的肌肉名称全部可关联高亮 |
| `npm run build` | 先校验数据再构建到 `dist/` |
| `npm run preview` | 本地预览构建产物 |
| `npm run typecheck` | TypeScript 类型检查 |

## 部署到 GitHub Pages

### 方式一：自动部署（推荐）

1. 初始化仓库并推送到 `main`：
   ```bash
   git init
   git add .
   git commit -m "init"
   git remote add origin git@github.com:<user>/<repo>.git
   git push -u origin main
   ```
2. 在 GitHub 仓库 **Settings → Pages → Build and deployment** 选择 **GitHub Actions**。
3. `.github/workflows/deploy.yml` 会在 push 到 `main` 后自动构建并部署到 `https://<user>.github.io/<repo>/`。
4. 若部署为用户/组织站点（仓库名为 `<user>.github.io`），在仓库 **Settings → Secrets and variables → Actions → Variables** 添加 `BASE_PATH=/`。

### 方式二：手动部署

```bash
BASE_PATH=/<repo>/ npm run build      # 用户/组织站点则省略 BASE_PATH
npx gh-pages -d dist
```

### 部署到其他静态托管（含本地静态服务 / ZCode 站点托管）

应用是标准的 Vite 静态产物，`npm run build` 后把 `dist/` 目录发布到任意静态托管即可，默认部署在域名根路径。若部署在子路径，构建时设置 `VITE_BASE_PATH=/<子路径>/`。

## 目录结构

```
解剖与动作图谱资料/        唯一数据源（anatomy_data.json + 34 张原图）
scripts/prepare-images.mjs 原图 -> WebP + 路径映射表
scripts/verify-data.mjs    npm run verify-data 入口
src/data/                  数据解析、A/B 表名称关联、人体热区映射、校验逻辑
src/components/            人体 SVG 画布、详情面板、灯箱、搜索
src/generated/atlas.json   生成的图片映射表
public/atlas/              生成的 WebP 图谱
```

## 说明

- 肌群、动作、拉伸等全部业务内容均来自 `anatomy_data.json` 与图片映射表，前端不硬编码业务内容；A/B 表之间带注释或合并写法的名称（如「下中胸」「肱三头肌长头（不能过伸）」）由 `src/data/muscleLink.ts` 统一关联。
- 人体轮廓路径来自 [vulovix/body-muscles](https://github.com/vulovix/body-muscles)（Apache-2.0, Copyright 2024 Ivan Vulović），仅作交互定位示意；冈上肌、冈下肌、大圆肌、肱肌在原图系中没有独立轮廓，以热点圆点 + 引导线标签呈现。
- `健身Excel超级套表.xlsx` 已在 `.gitignore` 中忽略，不进入工程。
