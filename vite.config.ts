import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 部署在子路径（如 GitHub Pages 项目站点 https://<user>.github.io/<repo>/）时：
//   在 .env.production 中写入 VITE_BASE_PATH=/<repo>/，或构建时设置环境变量 BASE_PATH=/<repo>/
// 用户/组织站点（<user>.github.io）与本地静态托管保持默认 '/'。
const envBase = process.env.VITE_BASE_PATH || process.env.BASE_PATH || '/'

export default defineConfig({
  base: envBase,
  plugins: [react()],
  build: {
    // 图谱原图走 public/atlas 按需懒加载，不内联，保证首屏体积最小
    assetsInlineLimit: 4096,
  },
})
