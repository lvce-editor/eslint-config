const RE_WHITESPACE = /^\s+/
const RE_NUMERIC_OCTAL = /0(?:o|O)?[0-7][0-7_]*(n)?\b/
const RE_PUNCTUATION = /^[{}]|[()]/
const RE_ANYTHING = /^.+/s
const RE_VERSION = /\d+\.\d+/

export const tokenizeLine = (line, lineState) => {
  const tokens = []
  let index = 0
  while (index < line.length) {
    const part = line.slice(index)
    const next = part.match(RE_WHITESPACE) || part.match(RE_NUMERIC_OCTAL) || part.match(RE_PUNCTUATION) || part.match(RE_ANYTHING)
    if (!next) {
      break
    }
    const tokenLength = next[0].length
    index += tokenLength
    tokens.push(tokenLength)
  }
  return {
    state: lineState.state,
    tokens,
  }
}

export const getVersion = (text) => {
  return text.match(RE_VERSION)
}
