// 시험에만 쓰는 지어낸 응답. 저장소의 그림에는 쓰지 않는다.
const ONE_DAY = 24 * 60 * 60 * 1000
const LEVELS = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE']

export function exampleResponse(total, { firstDate = '2025-12-21', days = 370 } = {}) {
  const counts = Array(days).fill(0)
  // 큰 수를 곱해 흩뿌린다. 난수와 달리 돌릴 때마다 같은 달력이 나온다.
  for (let i = 0; i < total; i++) counts[Math.floor(((i * 7919) % 9973) / 9973 * ((i * 31) % days))]++
  counts.reverse()
  const busiest = Math.max(1, ...counts)

  const weeks = []
  counts.forEach((count, index) => {
    const date = new Date(Date.parse(`${firstDate}T00:00:00Z`) + index * ONE_DAY)
    const weekday = date.getUTCDay()
    if (index === 0 || weekday === 0) weeks.push({ contributionDays: [] })
    weeks.at(-1).contributionDays.push({
      date: date.toISOString().slice(0, 10),
      weekday,
      contributionCount: count,
      contributionLevel: LEVELS[Math.ceil((count / busiest) * 4)],
    })
  })
  return { data: { user: { contributionsCollection: { contributionCalendar: { totalContributions: total, weeks } } } } }
}
