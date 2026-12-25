import { mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { readCalendar } from './calendar.mjs'
import { drawActivity, SIZES, THEMES } from './picture.mjs'

/** 네 장을 모두 그린 뒤에 바꾼다. 중간에 실패해도 어제 그림과 섞이지 않는다. */
export function saveActivity(responseText, folder) {
  const calendar = readCalendar(JSON.parse(responseText))
  const pictures = Object.keys(THEMES).flatMap(theme => Object.keys(SIZES).map(size => ({
    file: join(folder, `activity-${size}-${theme}.svg`),
    svg: drawActivity(calendar, theme, size),
  })))
  mkdirSync(folder, { recursive: true })
  for (const { file, svg } of pictures) writeFileSync(`${file}.new`, svg)
  for (const { file } of pictures) renameSync(`${file}.new`, file)
}
