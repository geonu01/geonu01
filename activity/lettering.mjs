import letters from './letters.json' with { type: 'json' }

/** 1000 단위로 잰 글자 폭을 글자 크기에 맞춰 더한다. */
export const textWidth = (text, size, weight) =>
  [...text].reduce((sum, char) => sum + glyph(char, weight).advance, 0) * (size / 1000)

/** README 안의 그림은 바깥 글꼴을 부를 수 없어서 글자를 윤곽선으로 그린다. */
export function drawText(text, { x, y, size, weight, fill, align = 'left' }) {
  const left = align === 'right' ? x - textWidth(text, size, weight) : x
  let pen = 0
  const outlines = [...text].map(char => {
    const { advance, outline } = glyph(char, weight)
    const drawn = outline && `<path transform="translate(${pen} 0)" d="${outline}"/>`
    pen += advance
    return drawn
  })
  return `<g transform="translate(${+left.toFixed(2)} ${y}) scale(${size / 1000})" fill="${fill}">${outlines.join('')}</g>`
}

function glyph(char, weight) {
  const found = letters[weight][char]
  if (!found) throw new Error(`letters.json에 '${char}' 글자가 없다`)
  return found
}
