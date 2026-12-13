// 将 4 个原图目录的 34 张图转换为高质量 WebP，输出到 public/atlas/，
// 并生成「原始相对路径 -> 安全文件名」的映射表 src/generated/atlas.json，
// 规避 GitHub Pages 上中文文件名的编码差异问题。
import { readdir, mkdir, writeFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC = path.join(ROOT, '解剖与动作图谱资料')
const OUT = path.join(ROOT, 'public', 'atlas')
const MANIFEST = path.join(ROOT, 'src', 'generated', 'atlas.json')
const QUALITY = 86

const exists = (p) => stat(p).then(() => true, () => false)

// postinstall 用：产物已存在则跳过；显式运行 npm run prepare:images 时总是重建
if (process.argv.includes('--if-missing') && (await exists(MANIFEST)) && (await exists(OUT))) {
  console.log('[prepare-images] public/atlas 与映射表已存在，跳过（重建请运行 npm run prepare:images）')
  process.exit(0)
}

const folders = (await readdir(SRC, { withFileTypes: true }))
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .filter((name) => /^\d+_/.test(name))
  .sort()

const images = {}
let sourceBytes = 0
let outputBytes = 0

for (const folder of folders) {
  const folderNo = folder.match(/^(\d+)_/)[1]
  const folderLabel = folder.replace(/^\d+_/, '')
  const files = (await readdir(path.join(SRC, folder))).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort()
  for (const file of files) {
    const key = `${folder}/${file}`
    const seq = (file.match(/^(\d+)/) || [, file.replace(/\.[^.]+$/, '')])[1]
    const webp = `atlas/${folderNo}/${seq}.webp`
    const outPath = path.join(ROOT, 'public', webp)
    await mkdir(path.dirname(outPath), { recursive: true })
    const input = path.join(SRC, folder, file)
    const info = await sharp(input).rotate().webp({ quality: QUALITY, effort: 5 }).toFile(outPath)
    sourceBytes += (await stat(input)).size
    outputBytes += info.size
    const stem = file.replace(/\.[^.]+$/, '').replace(/^\d+_/, '')
    images[key] = {
      webp,
      title: stem.split('_').join(' · '),
      group: folderLabel,
      width: info.width,
      height: info.height,
      bytes: info.size,
    }
    console.log(`[prepare-images] ${key} -> ${webp}  ${info.width}x${info.height}`)
  }
}

await mkdir(path.dirname(MANIFEST), { recursive: true })
await writeFile(
  MANIFEST,
  JSON.stringify({ source: '解剖与动作图谱资料', quality: QUALITY, sourceBytes, outputBytes, images }, null, 2) + '\n',
)

console.log(
  `[prepare-images] 完成：${Object.keys(images).length} 张，原图 ${(sourceBytes / 1048576).toFixed(1)} MB -> WebP ${(outputBytes / 1048576).toFixed(1)} MB`,
)
