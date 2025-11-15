const fs = require('fs')
const path = require('path')
const sharp = require('sharp')

async function main() {
  const root = path.resolve(__dirname, '..')
  const srcSvgPrimary = path.join(root, 'branding', 'edusav', 'svg', 'edusav_logo_primary.svg')
  const srcSvgIcon = path.join(root, 'branding', 'edusav', 'svg', 'edusav_mark_icon.svg')
  const outDir = path.join(root, 'branding', 'edusav', 'png')
  const smallDir = path.join(outDir, 'small')
  const printDir = path.join(outDir, 'print')
  ;[outDir, smallDir, printDir].forEach(d => { if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true }) })
  const sizes = [16, 32, 64, 128, 256, 512, 1024]
  for (const size of sizes) {
    const out = path.join(size <= 64 ? smallDir : outDir, `edusav_logo_${size}.png`)
    const src = size <= 64 ? srcSvgIcon : srcSvgPrimary
    await sharp(src, { density: 300 })
      .resize(size, size, { fit: 'contain', background: { r:0, g:0, b:0, alpha:0 } })
      .png({ compressionLevel: 9 })
      .toFile(out)
  }
  const printOut = path.join(printDir, 'edusav_logo_print_300dpi.png')
  await sharp(srcSvgPrimary, { density: 300 })
    .resize(3000, 3000, { fit: 'contain', background: { r:0, g:0, b:0, alpha:0 } })
    .png({ compressionLevel: 9 })
    .toFile(printOut)
}

main().catch(err => { console.error(err); process.exit(1) })
