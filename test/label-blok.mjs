// Uji: teks blok "jika" di laci dan di skrip sama dengan materi ("jika ... maka"), blok lain dan bahasa lain tidak berubah.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { serve } from './serve.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const { chromium } = createRequire(path.resolve(ROOT, '../ajarka/projects/ajarka-web/package.json'))('playwright')
const PORT = Number(process.env.STUDIO_PORT || 4101)
const PROYEK = fs.readFileSync(path.resolve(ROOT, '../ajarka/docs/content/materi/petualang-kode/p01-halo-scratch/proyek-awal-p01.sb3')).toString('base64')
const server = await serve(path.resolve(ROOT, process.env.STUDIO_OUT || 'build'), PORT)
const browser = await chromium.launch()
let gagal = 0
const cek = (nama, ok, info = '') => { console.log(`${ok ? 'lulus' : 'GAGAL'}  ${nama}${ok ? '' : `  ${info}`}`); if (!ok) gagal++ }
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const galat = []
  page.on('pageerror', (e) => galat.push(e.message))
  await page.goto(`http://localhost:${PORT}/`)
  await page.waitForFunction(() => window.ajarkaStudio, null, { timeout: 60000 })

  // Skrip di area kerja: selamanya > jika, lalu jika ... jika tidak.
  // Editor menunggu proyek dari halaman induk, jadi proyek contoh dimuat di sini dulu.
  await page.evaluate(async (b64) => {
    const { vm } = window.ajarkaStudio
    await vm.loadProject(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer)
    const t = vm.editingTarget
    for (const id of t.blocks.getScripts()) t.blocks.deleteBlock(id)
    const blok = (id, opcode, parent, next) => ({ id, opcode, next, parent, inputs: {}, fields: {}, shadow: false, topLevel: !parent, x: 40, y: 40 })
    for (const x of [blok('a', 'event_whenflagclicked', null, 'b'), blok('b', 'control_if', 'a', 'c'), blok('c', 'control_if_else', 'b', null)]) t.blocks.createBlock(x)
    vm.emitWorkspaceUpdate()
  }, PROYEK)
  await page.waitForTimeout(1500)
  // Teks tiap blok menurut urutan di SVG, lepas dari spasi keras.
  const teks = (jenis) => page.evaluate((j) => {
    const rapi = (e) => [...e.querySelectorAll(':scope > .blocklyText, :scope > g > .blocklyText')].map((t) => t.textContent.replace(/\u00a0/g, ' ').trim()).filter(Boolean).join(' | ')
    return [...document.querySelectorAll('.blocklyDraggable')].filter((e) => !!e.closest('.blocklyFlyout') === (j === 'laci')).map(rapi)
  }, jenis)
  const skrip = await teks('skrip')
  cek('skrip: blok jika berbunyi "jika | maka"', skrip.includes('jika | maka'), JSON.stringify(skrip))
  cek('skrip: jika tidak ikut berbunyi "jika | maka | jika tidak"', skrip.includes('jika | maka | jika tidak'), JSON.stringify(skrip))

  await page.locator('.blocklyToolboxCategory#control').click()
  await page.waitForTimeout(1200)
  const laci = await teks('laci')
  cek('laci Kontrol: "jika | maka"', laci.includes('jika | maka'), JSON.stringify(laci.slice(0, 60)))
  cek('laci Kontrol: "jika | maka | jika tidak"', laci.includes('jika | maka | jika tidak'))
  cek('tidak ada label "jika" tanpa "maka"', ![...skrip, ...laci].some((t) => t === 'jika' || t === 'jika | jika tidak'))
  cek('blok lain tetap: selamanya, tunggu sampai', laci.includes('selamanya') && laci.some((t) => t.startsWith('tunggu sampai')), JSON.stringify(laci.slice(0, 60)))
  if (process.env.POTRET) await page.screenshot({ path: process.env.POTRET })

  // Isi proyek tidak menyimpan teks blok: opcode sama, jadi karya lama dan pemeriksa misi tidak terpengaruh.
  const opcode = await page.evaluate(() => Object.values(window.ajarkaStudio.vm.editingTarget.blocks._blocks).map((b) => b.opcode).sort())
  cek('opcode proyek tidak berubah', JSON.stringify(opcode) === JSON.stringify(['control_if', 'control_if_else', 'event_whenflagclicked']), JSON.stringify(opcode))

  const asli = await page.evaluate(() => { const m = window.Blockly.Msg.Msg; const semula = m.CONTROL_IF; m.CONTROL_IF = 'if %1 then'; const en = m.CONTROL_IF; m.CONTROL_IF = 'jika %1'; return { semula, en, id: m.CONTROL_IF } })
  cek('hanya terjemahan resmi "jika %1" yang diganti', asli.en === 'if %1 then' && asli.id === 'jika %1 maka' && asli.semula === 'jika %1 maka', JSON.stringify(asli))
  cek('tanpa galat halaman', galat.length === 0, galat.join(' | ').slice(0, 300))
} finally {
  await browser.close()
  server.close()
}
console.log(gagal ? `${gagal} GAGAL` : 'semua lulus')
process.exit(gagal ? 1 : 0)
