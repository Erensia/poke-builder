// 8.4 A2 — 흰 글자(--on-color) 규칙의 배경을 양방향으로 확인한다.
// 실행(저장소 루트): node "docs/00_기획문서/02_backlog/08_ver.8.0/04_ver.8.4/측정도구/a2-contrast-check.mjs"
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const rules = readdirSync('src', { recursive: true })
  .filter((f) => f.endsWith('.css'))
  .flatMap((f) => {
    const css = readFileSync(join('src', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({
      at: `${f} ${sel.trim().replace(/\s+/g, ' ')}`,
      bg: body.match(/(?<![\w-])background(?:-color|-image)?\s*:\s*([^;]+)/)?.[1].trim() ?? '',
      white: /(?<![\w-])color\s*:\s*var\(--on-color\)/.test(body),
    }))
  })

const white = rules.filter((r) => r.white)
const bad = white.filter((r) => /var\(--(gradient|violet|safe|blue)\)/.test(r.bg))
const fill = white.filter((r) => /var\(--(gradient-fill|fill-violet|fill-safe)\)/.test(r.bg))
const danger = white.filter((r) => r.bg.includes('var(--danger-strong)'))
const rest = white.filter((r) => !bad.includes(r) && !fill.includes(r) && !danger.includes(r))

console.log({ white: white.length, bad: bad.length, fill: fill.length, danger: danger.length, rest: rest.length })
for (const r of rest) console.log('  rest:', r.at, '|', r.bg || '(배경 없음)')
for (const r of bad) console.log('  bad:', r.at)
assert.deepEqual([white.length, bad.length, fill.length, danger.length, rest.length], [30, 0, 16, 3, 11])
console.log('PASS')
