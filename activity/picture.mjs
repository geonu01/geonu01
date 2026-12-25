import { DIGITS } from './digits.mjs'
import { drawText } from './lettering.mjs'

const DARK_INK = '#15171a'
const YELLOW = '#ffd60a'
const GREEN = '#2fa84f'

export const THEMES = {
  light: {
    ink: DARK_INK, paper: '#ffffff', note: '#50565e', coral: '#ff5a36',
    levels: ['#e3e6e9', '#b5e3bf', '#6fcb86', '#2fa84f', '#176c30'],
  },
  dark: {
    ink: '#f1f4f7', paper: '#0d1117', note: '#a9b2bc', coral: '#ff6a48',
    levels: ['#242b34', '#155a2b', '#218a40', '#38b85c', '#8be3a0'],
  },
}

// 휴대폰에서는 그림이 약 0.8배로 줄어든다. 달력을 반으로 줄이고 설명을 두 줄로 나눠야 칸과 글자가 읽힌다.
export const SIZES = {
  wide: { width: 846, digits: 190, calendar: 112, footer: 46, weeks: 53, margin: 16, holeWidth: 300 },
  phone: { width: 360, digits: 132, calendar: 98, footer: 64, weeks: 26, margin: 12, holeWidth: 124 },
}

const LINE = 1.5
const SECONDS_PER_DIGIT = 6
const EASING = 'cubic-bezier(.7,0,.2,1)'
const round = value => +value.toFixed(2)
const sum = values => values.reduce((total, value) => total + value, 0)

export function drawActivity({ total, weeks }, themeName, sizeName) {
  const theme = THEMES[themeName]
  const size = SIZES[sizeName]
  const { width } = size
  const height = size.digits + size.calendar + size.footer
  const calendarTop = size.digits
  const calendarBottom = calendarTop + size.calendar

  const number = total === 0 ? drawZero(size) : drawNumber(total, theme, size)
  // GitHub가 반대 밝기의 그림을 보여 줘도 읽히도록 바탕을 직접 칠한다.
  const paper = `<rect width="${width}" height="${height}" fill="${theme.paper}"/>`
  const frame = `M0 ${calendarTop}H${width}M0 ${calendarBottom}H${width}`
    + `M${LINE / 2} ${LINE / 2}H${width - LINE / 2}V${height - LINE / 2}H${LINE / 2}Z`

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
    `<style>${number.css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>`,
    paper,
    number.shapes,
    `<g transform="translate(0 ${calendarTop})">${drawCalendar(weeks.slice(-size.weeks), theme, size)}</g>`,
    `<path d="${frame}" fill="none" stroke="${theme.ink}" stroke-width="${LINE}"/>`,
    drawFooter(total, theme, size, calendarBottom),
    '</svg>',
  ].join('\n') + '\n'
}

function drawZero({ width, digits: height, holeWidth }) {
  const inset = 12
  const inner = height - inset * 2
  const hole = {
    x: (width - holeWidth) / 2,
    y: round(inset + inner * 0.28),
    height: round(inner * 0.44),
  }
  return {
    css: '.hole{transform-box:fill-box;transform-origin:center;animation:breathe 12s ease-in-out infinite alternate}'
      + '@keyframes breathe{to{transform:scaleX(2.1)}}',
    shapes: `<rect width="${width}" height="${height}" fill="${YELLOW}"/>`
      + `<rect x="${inset}" y="${inset}" width="${width - inset * 2}" height="${inner}" fill="${DARK_INK}"/>`
      + `<rect class="hole" x="${hole.x}" y="${hole.y}" width="${holeWidth}" height="${hole.height}" fill="${YELLOW}"/>`,
  }
}

function drawNumber(total, theme, { width, digits: height }) {
  const digits = [...String(total)].map(Number)
  const skins = [[GREEN, DARK_INK], [YELLOW, DARK_INK], [theme.coral, DARK_INK], [theme.ink, theme.paper]]
  const steps = digitSteps(digits.length, width)
  const last = digits.length - 1

  const rules = digits.length === 1 ? [] : digits.flatMap((_, index) => [
    animate(`digit${index}`, steps, step => `translateX(${round(step[index].x)}px) scaleX(${(step[index].width / 100).toFixed(4)})`),
    index > 0 ? animate(`edge${index}`, steps, step => `translateX(${round(step[index].x)}px)`) : '',
  ])

  const cells = digits.map((digit, index) => {
    const { x, width: cellWidth } = steps[0][index]
    const [background, ink] = skins[index % skins.length]
    // 옆 칸과 맞닿는 곳에 바탕이 실처럼 비치지 않게 조금 겹친다. 마지막 칸은 그림 끝에서 멈춘다.
    const overlap = index === last ? 100 : 100.4
    return `<g class="digit${index}" transform="translate(${round(x)} 0) scale(${(cellWidth / 100).toFixed(4)} 1)">`
      + `<rect width="${overlap}" height="${height}" fill="${background}"/>`
      + `<path transform="translate(4 12) scale(.92 ${(height - 24) / 100})" d="${DIGITS[digit]}" fill="${ink}" fill-rule="evenodd"/></g>`
  })
  const edges = steps[0].slice(1).map(({ x }, index) =>
    `<path class="edge${index + 1}" transform="translate(${round(x)} 0)" d="M0 0V${height}" stroke="${theme.ink}" stroke-width="${LINE}"/>`)
  return { css: rules.join(''), shapes: cells.join('') + edges.join('') }
}

/** 한 자리씩 돌아가며 넓어지는 칸의 위치. 첫 단계에서는 마지막 자리가 넓다. */
export function digitSteps(count, width) {
  if (count === 1) return [[{ x: 0, width }]]
  // 휴대폰의 네 자리부터는 나머지 칸이 너무 홀쭉해져서 덜 넓힌다.
  const widest = width / count < 100 ? 1.6 : 2.1
  const unit = width / (count - 1 + widest)
  return Array.from({ length: count }, (_, step) => {
    const wide = (step + count - 1) % count
    return Array.from({ length: count }, (_, index) => ({
      x: unit * (index + (index > wide ? widest - 1 : 0)),
      width: unit * (index === wide ? widest : 1),
    }))
  })
}

function animate(name, steps, transform) {
  const share = 100 / steps.length
  const hold = share * 0.58
  const frames = steps.map((step, index) =>
    `${round(share * index)}%,${round(share * index + hold)}%{transform:${transform(step)}}`)
  frames.push(`to{transform:${transform(steps[0])}}`)
  return `.${name}{animation:${name} ${steps.length * SECONDS_PER_DIGIT}s ${EASING} infinite}@keyframes ${name}{${frames.join('')}}`
}

function drawCalendar(weeks, theme, { width, calendar: height }) {
  const rowHeight = height / 7
  const columns = weekColumns(weeks, width)
  const squares = theme.levels.map(() => '')
  weeks.forEach((week, index) => {
    const { x, width: columnWidth } = columns[index]
    for (const { row, level } of week) {
      squares[level] += `M${round(x)} ${round(row * rowHeight)}h${round(columnWidth)}v${round(rowHeight)}h${-round(columnWidth)}z`
    }
  })
  const lines = columns.slice(1).map(({ x }) => `M${round(x)} 0v${height}`)
    .concat([1, 2, 3, 4, 5, 6].map(row => `M0 ${round(row * rowHeight)}H${width}`))
  return squares.map((d, level) => d && `<path d="${d}" fill="${theme.levels[level]}"/>`).join('')
    + `<path d="${lines.join('')}" stroke="${theme.paper}" stroke-width="${LINE}"/>`
}

/** 가장 바쁜 주는 쉰 주보다 다섯 배 넓다. 활동이 적은 해에는 한두 건으로 그만큼 넓어지지 않는다. */
export function weekColumns(weeks, width) {
  const counts = weeks.map(week => sum(week.map(day => day.count)))
  const busiest = Math.max(14, ...counts)
  const weights = counts.map(count => 1 + 4 * (count / busiest))
  const unit = width / sum(weights)
  let x = 0
  return weights.map(weight => {
    const column = { x, width: weight * unit }
    x += column.width
    return column
  })
}

/** 설명 글. 넓은 화면에서는 양 끝에, 휴대폰에서는 두 줄로 놓는다. */
export function footerTexts(total, { width, margin, weeks }) {
  const phone = weeks < 53
  const count = { text: `최근 1년 활동 ${total.toLocaleString('en-US')}건`, size: 16, weight: 'semibold', x: margin, line: 29 }
  if (phone) {
    const note = total === 0 ? '쌓이면 칸을 나눠 씁니다' : `최근 ${weeks}주 달력, 바쁜 주일수록 열이 넓습니다`
    return [{ ...count, line: 26 }, { text: note, size: 15, weight: 'medium', x: margin, line: 49 }]
  }
  const note = total === 0 ? '0일 때 글자가 가장 큽니다. 쌓이면 칸을 나눠 씁니다' : '바쁜 주일수록 열이 넓습니다'
  return [count, { text: note, size: 15, weight: 'medium', x: width - margin, line: 29, align: 'right' }]
}

function drawFooter(total, theme, size, top) {
  const [count, note] = footerTexts(total, size)
  return drawText(count.text, { ...count, y: top + count.line, fill: theme.ink })
    + drawText(note.text, { ...note, y: top + note.line, fill: theme.note })
}
