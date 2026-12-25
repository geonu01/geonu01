const LEVELS = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE']
const ONE_DAY = 24 * 60 * 60 * 1000

/**
 * GraphQL 응답을 { total, weeks }로 바꾼다. 하루는 { row, count, level }이고 row 0이 일요일이다.
 * 조금이라도 이상하면 멈춘다. 틀린 그림으로 덮어쓰는 것보다 어제 그림이 남는 편이 낫다.
 */
export function readCalendar(response) {
  if (response?.errors) throw new Error('GitHub가 오류를 돌려줬다')
  const calendar = response?.data?.user?.contributionsCollection?.contributionCalendar
  if (!calendar) throw new Error('응답에 활동 달력이 없다')

  const { totalContributions: total, weeks } = calendar
  if (!isCount(total)) throw new Error('활동 수가 0 이상의 정수가 아니다')
  if (!Array.isArray(weeks) || weeks.length < 52 || weeks.length > 54) throw new Error('달력이 1년 길이가 아니다')

  let previous = null
  let sum = 0
  const readWeeks = weeks.map((week, index) => {
    const days = week?.contributionDays
    if (!Array.isArray(days) || days.length === 0 || days.length > 7) throw new Error(`${index + 1}번째 주의 날짜가 이상하다`)
    return days.map((day, position) => {
      const time = readDate(day?.date)
      if (previous !== null && time !== previous + ONE_DAY) throw new Error(`${day.date} 앞에 빠지거나 겹친 날이 있다`)
      if (day.weekday !== new Date(time).getUTCDay()) throw new Error(`${day.date}의 요일이 맞지 않다`)
      if (position > 0 && day.weekday === 0) throw new Error(`${day.date}에서 주가 나뉘지 않았다`)
      if (!isCount(day.contributionCount)) throw new Error(`${day.date}의 활동 수가 이상하다`)
      const level = LEVELS.indexOf(day.contributionLevel)
      if (level < 0) throw new Error(`${day.date}의 활동 단계를 모르겠다`)
      previous = time
      sum += day.contributionCount
      return { row: day.weekday, count: day.contributionCount, level }
    })
  })
  if (sum !== total) throw new Error('날마다 더한 수와 전체 활동 수가 다르다')
  return { total, weeks: readWeeks }
}

const isCount = value => Number.isSafeInteger(value) && value >= 0

function readDate(text) {
  const time = /^\d{4}-\d{2}-\d{2}$/.test(text) ? Date.parse(`${text}T00:00:00Z`) : NaN
  if (Number.isNaN(time)) throw new Error('날짜를 읽을 수 없다')
  return time
}
