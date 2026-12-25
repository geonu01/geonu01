// node activity/draw.mjs <GraphQL 응답 파일>
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { saveActivity } from './save.mjs'

const responseFile = process.argv[2]
if (!responseFile) throw new Error('GraphQL 응답 파일을 적어 주세요')
saveActivity(readFileSync(responseFile, 'utf8'), fileURLToPath(new URL('../images/', import.meta.url)))
