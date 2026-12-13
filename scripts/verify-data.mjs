// 数据完整性校验：npm run verify-data
// 复用前端同一份映射逻辑（src/data/verify.ts），避免「校验通过但页面行为不同」。
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DATA_DIR = path.join(ROOT, '解剖与动作图谱资料')
const ATLAS_DIR = path.join(ROOT, 'public', 'atlas')

// 以 TS 源码为唯一真相：打包后在 Node 中执行
const bundle = await build({
  entryPoints: [path.join(ROOT, 'src', 'data', 'verify.ts')],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  logLevel: 'silent',
})
const { runVerification } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`)

// 列出目录下全部文件的相对路径（正斜杠）
async function listFiles(dir) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => [])
  return entries
    .filter((e) => e.isFile())
    .map((e) => path.relative(dir, path.join(e.parentPath || e.path, e.name)).split(path.sep).join('/'))
}

const data = JSON.parse(await readFile(path.join(DATA_DIR, 'anatomy_data.json'), 'utf8'))
const manifest = JSON.parse(await readFile(path.join(ROOT, 'src', 'generated', 'atlas.json'), 'utf8'))

const result = runVerification({
  data,
  manifest,
  diskFiles: await listFiles(DATA_DIR),
  atlasFiles: (await listFiles(ATLAS_DIR)).map((f) => `atlas/${f}`),
})

for (const line of result.lines) console.log(line.level === 'error' ? `  ✗ ${line.text}` : `  ✓ ${line.text}`)
console.log(
  `\n[${result.ok ? 'PASS' : 'FAIL'}] 亚肌群 ${result.stats.muscles} · 关节活动 ${result.stats.actions} · 原图 ${result.stats.originalImages} · WebP ${result.stats.webp} · 错误 ${result.stats.errors}`,
)
process.exit(result.ok ? 0 : 1)
