import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { readCalendar } from './calendar.mjs'
import { exampleResponse } from './example.mjs'
import { textWidth } from './lettering.mjs'
import { digitSteps, drawActivity, footerTexts, SIZES, THEMES, weekColumns } from './picture.mjs'
import { saveActivity } from './save.mjs'

const TOTALS = [0, 7, 38, 349, 1204, 12034]
// 1년의 첫날이 일요일부터 토요일까지 한 번씩 걸리고, 윤년도 들어간다.
const YEARS = [
  ...[21, 22, 23, 24, 25, 26, 27].map(day => ({ firstDate: `2025-12-${day}`, days: 365 })),
  { firstDate: '2027-12-26', days: 371 },
]
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.01, `${actual} ≠ ${expected}`)

test('활동 수와 시작 요일이 달라도 그림이 깨지지 않는다', () => {
  for (const total of TOTALS) for (const year of YEARS) {
    const calendar = readCalendar(exampleResponse(total, year))
    assert.equal(calendar.total, total)
    for (const theme of Object.keys(THEMES)) for (const size of Object.keys(SIZES)) {
      const svg = drawActivity(calendar, theme, size)
      assert.doesNotMatch(svg, /NaN|undefined|Infinity|null|<script|<text|<image|href=|url\(/)
      assert.equal(svg.match(/<g[ >]/g).length, svg.match(/<\/g>/g).length)
      assert.match(svg, /prefers-reduced-motion/)
      assert.ok(svg.length < 300 * 1024)
    }
  }
})

test('숫자 칸은 어느 순간에도 그림 폭을 딱 채우고 너무 홀쭉해지지 않는다', () => {
  for (const { width } of Object.values(SIZES)) for (let count = 1; count <= 5; count++) {
    for (const cells of digitSteps(count, width)) {
      let right = 0
      for (const cell of cells) {
        near(cell.x, right)
        assert.ok(cell.width >= 50, `${count}자리에서 칸이 ${cell.width}`)
        right += cell.width
      }
      near(right, width)
    }
  }
})

test('달력의 열은 폭을 딱 채우고, 바쁜 주가 더 넓다', () => {
  for (const total of TOTALS) for (const size of Object.values(SIZES)) {
    const weeks = readCalendar(exampleResponse(total)).weeks.slice(-size.weeks)
    const columns = weekColumns(weeks, size.width)
    const counts = weeks.map(week => week.reduce((sum, day) => sum + day.count, 0))
    near(columns.at(-1).x + columns.at(-1).width, size.width)
    const byCount = counts.map((count, i) => ({ count, width: columns[i].width })).sort((a, b) => a.count - b.count)
    byCount.slice(1).forEach((week, i) => assert.ok(week.width >= byCount[i].width - 0.01))
  }
})

test('설명 글이 칸을 넘거나 서로 겹치지 않는다', () => {
  for (const total of TOTALS) for (const size of Object.values(SIZES)) {
    const texts = footerTexts(total, size)
    const widths = texts.map(({ text, size: fontSize, weight }) => textWidth(text, fontSize, weight))
    widths.forEach(width => assert.ok(width <= size.width - size.margin * 2, `${total}건에서 ${width}`))
    if (texts[0].line === texts[1].line) assert.ok(widths[0] + widths[1] + 24 <= size.width - size.margin * 2)
    texts.forEach(({ line }) => assert.ok(line < size.footer - 8))
  }
})

test('글자와 바탕의 대비가 4.5:1 이상이다', () => {
  const luminance = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0)
  const contrast = (a, b) => {
    const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y)
    return (light + 0.05) / (dark + 0.05)
  }
  for (const { ink, paper, note, coral } of Object.values(THEMES)) {
    for (const pair of [[ink, paper], [note, paper], ['#15171a', coral], ['#15171a', '#2fa84f'], ['#15171a', '#ffd60a']]) {
      assert.ok(contrast(...pair) >= 4.5, pair.join(' '))
    }
  }
})

test('응답이 비었거나 형식이 다르면 그림을 바꾸지 않고 실패한다', () => {
  const change = edit => {
    const response = exampleResponse(38)
    edit(response.data.user.contributionsCollection.contributionCalendar)
    return JSON.stringify(response)
  }
  const broken = {
    '빈 파일': '',
    'JSON이 아님': '<html>',
    '빈 객체': '{}',
    '없는 계정': '{"data":{"user":null}}',
    '오류가 섞인 응답': JSON.stringify({ ...exampleResponse(38), errors: [{ message: 'x' }] }),
    '주가 없음': change(calendar => { calendar.weeks = [] }),
    '반년치만 옴': change(calendar => { calendar.weeks = calendar.weeks.slice(-26) }),
    '하루가 빠짐': change(calendar => { calendar.weeks[9].contributionDays.splice(2, 1) }),
    '빈 주': change(calendar => { calendar.weeks[9].contributionDays = [] }),
    '문자로 온 활동 수': change(calendar => { calendar.weeks[9].contributionDays[2].contributionCount = '3' }),
    '음수': change(calendar => { calendar.totalContributions = -1 }),
    '없는 날짜': change(calendar => { calendar.weeks[9].contributionDays[2].date = '2026-02-31' }),
    '모르는 단계': change(calendar => { calendar.weeks[9].contributionDays[2].contributionLevel = 'MANY' }),
    '합계가 다름': change(calendar => { calendar.totalContributions = 39 }),
  }
  const folder = mkdtempSync(join(tmpdir(), 'activity-'))
  const images = join(folder, 'images')
  const contents = () => readdirSync(images).sort().map(name => [name, readFileSync(join(images, name), 'utf8')])
  try {
    saveActivity(JSON.stringify(exampleResponse(7)), images)
    const before = contents()
    assert.deepEqual(before.map(([name]) => name), [
      'activity-phone-dark.svg', 'activity-phone-light.svg', 'activity-wide-dark.svg', 'activity-wide-light.svg',
    ])
    for (const [name, text] of Object.entries(broken)) {
      assert.throws(() => saveActivity(text, images), name)
      assert.deepEqual(contents(), before, name)
    }
    saveActivity(JSON.stringify(exampleResponse(38)), images)
    assert.notDeepEqual(contents(), before)

    // 워크플로가 멈추려면 명령도 실패로 끝나야 한다.
    const responseFile = join(folder, 'response.json')
    writeFileSync(responseFile, broken['없는 계정'])
    assert.equal(spawnSync(process.execPath, [fileURLToPath(new URL('draw.mjs', import.meta.url)), responseFile]).status, 1)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})
