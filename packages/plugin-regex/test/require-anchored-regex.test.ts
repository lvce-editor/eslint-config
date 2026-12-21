import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/require-anchored-regex.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2025,
    sourceType: 'module',
  },
})

const typescriptRuleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2025,
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

const valid = [
  // The usual tokenizer: every regex is anchored.
  `
const RE_WHITESPACE = /^\\s+/
const RE_NUMERIC = /^((0(x|X)[0-9a-fA-F]*)|(([0-9]+\\.?[0-9]*)|(\\.[0-9]+))((e|E)(\\+|-)?[0-9]+)?)\\b/
const RE_ANYTHING = /^.+/s

export const tokenizeLine = (line, lineState) => {
  let next = null
  let index = 0
  const tokens = []
  let token = TokenType.None
  let state = lineState.state
  while (index < line.length) {
    const part = line.slice(index)
    if ((next = part.match(RE_WHITESPACE))) {
      token = TokenType.Whitespace
    } else if ((next = part.match(RE_NUMERIC))) {
      token = TokenType.Numeric
    } else if ((next = part.match(RE_ANYTHING))) {
      token = TokenType.Text
    } else {
      throw new Error('no')
    }
    const tokenLength = next[0].length
    index += tokenLength
    tokens.push(token, tokenLength)
  }
  return { state, tokens }
}
`,
  // Every alternative is anchored.
  `
const RE_KEYWORD = /^(?:true|false)\\b/
const RE_QUOTE = /(?:^"|^')/
const RE_BRACKET = /^\\[|^\\]/
const RE_NAMED = /(?<name>^[a-z]+)/
const RE_CAPTURE = /(^#)!/
const RE_NESTED = /((?:^a|^b)|^c)d/
const RE_REPEATED = /(?:^ab)+c/
const RE_REPEATED_TWICE = /(?:^ab){1,2}c/

export const tokenizeLine = (line, lineState) => {
  const part = line.slice(lineState.index)
  return (
    part.match(RE_KEYWORD) ||
    part.match(RE_QUOTE) ||
    part.match(RE_BRACKET) ||
    part.match(RE_NAMED) ||
    part.match(RE_CAPTURE) ||
    part.match(RE_NESTED) ||
    part.match(RE_REPEATED) ||
    part.match(RE_REPEATED_TWICE)
  )
}
`,
  // Assertions before the caret don't consume text.
  `
const RE_WORD = /\\b^[a-z]+/
const RE_NOT_DIGIT = /(?!\\d)^\\w+/
const RE_LOOKAHEAD = /(?=^[a-z])\\w+/
const RE_LOOKBEHIND = /(?<!x)^\\w+/

export const tokenizeLine = (line, lineState) => {
  const part = line.slice(lineState.index)
  return part.match(RE_WORD) || part.match(RE_NOT_DIGIT) || part.match(RE_LOOKAHEAD) || part.match(RE_LOOKBEHIND)
}
`,
  // Characters that only look like alternatives or groups.
  `
const RE_PUNCTUATION = /^[|()\\]]/
const RE_ESCAPED = /^\\||^\\(/
const RE_CLASS_SET = /^[[a-z]\\q{ab|cd}]/v
const RE_MODIFIERS = /(?i:^select|^from)\\b/
const RE_BACKREFERENCE = /^(?<quote>["'])\\k<quote>/

export const tokenizeLine = (line, lineState) => {
  const part = line.slice(lineState.index)
  return (
    part.match(RE_PUNCTUATION) || part.match(RE_ESCAPED) || part.match(RE_CLASS_SET) || part.match(RE_MODIFIERS) || part.match(RE_BACKREFERENCE)
  )
}
`,
  // A sticky regex only matches at lastIndex.
  `
const RE_NUMBER = /\\d+/y

export const tokenizeLine = (line, lineState) => {
  RE_NUMBER.lastIndex = lineState.index
  return RE_NUMBER.exec(line)
}
`,
  // A global regex finds every match, it is not used to read the token at the current position.
  `
const RE_TAG = /<\\/?([A-Za-z]+)/g

export const tokenizeLine = (line, lineState) => {
  const names = []
  let match
  while ((match = RE_TAG.exec(line))) {
    names.push(match[1])
  }
  return { names, quotes: line.match(/"/g) }
}
`,
  // With the multiline flag the caret also matches after a line break, but a tokenizer gets a single line.
  `
const RE_KEY = /^[a-z]+/m

export const tokenizeLine = (line, lineState) => {
  return line.slice(lineState.index).match(RE_KEY)
}
`,
  // Only match() and exec() return the token, other methods may search the whole line.
  `
const RE_IMPORT_SOURCE = /\\bfrom\\s*"[^"]*"/

export const tokenizeLine = (line, lineState) => {
  const isImport = RE_IMPORT_SOURCE.test(line)
  const index = line.search(/\\d/)
  const words = line.split(/\\s+/)
  const all = [...line.matchAll(/\\w+/g)]
  return { all, index, isImport, text: line.replace(/\\s+$/, ''), words }
}
`,
  // The regex is unknown: imported, created at runtime, a parameter, reassigned or destructured.
  `
import { RE_IMPORTED } from './regexes.js'

const RE_DYNAMIC = new RegExp('\\\\d+')
let RE_REASSIGNED = /\\d+/
const { RE_DESTRUCTURED } = regexes
const [RE_FIRST] = [/\\d+/]

export const tokenizeLine = (line, lineState, RE_PARAMETER) => {
  const part = line.slice(lineState.index)
  return (
    part.match(RE_IMPORTED) ||
    part.match(RE_DYNAMIC) ||
    part.match(RE_REASSIGNED) ||
    part.match(RE_DESTRUCTURED) ||
    part.match(RE_FIRST) ||
    part.match(RE_PARAMETER) ||
    part.match(RE_UNDEFINED) ||
    part.match('text') ||
    part.match()
  )
}
`,
  // Functions other than tokenizeLine may search anywhere in a text.
  `
const RE_VERSION = /\\d+\\.\\d+\\.\\d+/
const RE_TAG = /<([a-z]+)>/

export const getVersion = (text) => {
  return text.match(RE_VERSION)
}

function getTag(line) {
  return RE_TAG.exec(line) || line.match(/\\d+/)
}

const tokenize = (line, lineState) => {
  return line.slice(lineState.index).match(/\\d+/)
}

export const version = process.version.match(RE_VERSION)
`,
  // From language-basics-elm: a helper outside tokenizeLine looks for the end of a prefix.
  `
const getQualifier = (prefix) => {
  const match = prefix.match(/(?:^|[^A-Za-z\\d_'])([A-Z][A-Za-z\\d_']*\\.)$/)
  return match ? match[1] : ''
}

export const tokenizeLine = (line, lineState) => {
  return getQualifier(line.slice(0, lineState.index))
}
`,
  // Other objects with a match method.
  `
export const tokenizeLine = (line, lineState) => {
  return matcher.match(line, lineState) || matcher.exec()
}
`,
]

const getMessage = (text: string): string => {
  return `\`tokenizeLine\` matches this regex against \`${text}\` and takes the token from the start of that text, but the regex is not anchored: it can match further right, and the token then gets the wrong text and length. Start the regex with \`^\` (or give it the sticky flag \`y\`).`
}

const invalid = [
  // From language-basics-javascript: in "café = 0o755" the octal regex matches "0o755" while the tokenizer is at "é = 0o755",
  // so the five characters "é = 0" become a numeric token.
  {
    code: `
const RE_WHITESPACE = /^\\s+/
const RE_VARIABLE_NAME = /^#?[a-zA-Z_$][a-zA-Z\\d\\_]*/
const RE_NUMERIC_OCTAL = /0(?:o|O)?[0-7][0-7_]*(n)?\\b/
const RE_ANYTHING = /^.+/u

export const tokenizeLine = (line, lineState) => {
  let next = null
  let index = 0
  const tokens = []
  let token = TokenType.None
  let state = lineState.state
  while (index < line.length) {
    const part = line.slice(index)
    switch (state) {
      case State.TopLevelContent:
        if ((next = part.match(RE_WHITESPACE))) {
          token = TokenType.Whitespace
          state = State.TopLevelContent
        } else if ((next = part.match(RE_VARIABLE_NAME))) {
          token = TokenType.VariableName
          state = State.TopLevelContent
        } else if ((next = part.match(RE_NUMERIC_OCTAL))) {
          token = TokenType.Numeric
          state = State.TopLevelContent
        } else if ((next = part.match(RE_ANYTHING))) {
          token = TokenType.Text
          state = State.TopLevelContent
        } else {
          throw new Error('no')
        }
        break
      default:
        throw new Error('no')
    }
    const tokenLength = next[0].length
    index += tokenLength
    tokens.push(token, tokenLength)
  }
  return { state, tokens }
}
`,
    errors: [
      {
        column: 26,
        endColumn: 55,
        endLine: 4,
        line: 4,
        message: getMessage('part'),
        suggestions: [
          {
            data: { regex: String.raw`/^0(?:o|O)?[0-7][0-7_]*(n)?\b/` },
            messageId: 'anchorRegex',
            output: `
const RE_WHITESPACE = /^\\s+/
const RE_VARIABLE_NAME = /^#?[a-zA-Z_$][a-zA-Z\\d\\_]*/
const RE_NUMERIC_OCTAL = /^0(?:o|O)?[0-7][0-7_]*(n)?\\b/
const RE_ANYTHING = /^.+/u

export const tokenizeLine = (line, lineState) => {
  let next = null
  let index = 0
  const tokens = []
  let token = TokenType.None
  let state = lineState.state
  while (index < line.length) {
    const part = line.slice(index)
    switch (state) {
      case State.TopLevelContent:
        if ((next = part.match(RE_WHITESPACE))) {
          token = TokenType.Whitespace
          state = State.TopLevelContent
        } else if ((next = part.match(RE_VARIABLE_NAME))) {
          token = TokenType.VariableName
          state = State.TopLevelContent
        } else if ((next = part.match(RE_NUMERIC_OCTAL))) {
          token = TokenType.Numeric
          state = State.TopLevelContent
        } else if ((next = part.match(RE_ANYTHING))) {
          token = TokenType.Text
          state = State.TopLevelContent
        } else {
          throw new Error('no')
        }
        break
      default:
        throw new Error('no')
    }
    const tokenLength = next[0].length
    index += tokenLength
    tokens.push(token, tokenLength)
  }
  return { state, tokens }
}
`,
          },
        ],
      },
    ],
  },
  // A regex is reported once, where it is defined, however often it is used.
  {
    code: `
const RE_VARIABLE_NAME_SPECIAL = /./u

export const tokenizeLine = (line, lineState) => {
  const part = line.slice(lineState.index)
  if (lineState.state === 1) {
    return part.match(RE_VARIABLE_NAME_SPECIAL)
  }
  return part.match(RE_VARIABLE_NAME_SPECIAL) || RE_VARIABLE_NAME_SPECIAL.exec(part)
}
`,
    errors: [
      {
        line: 2,
        messageId: 'requireAnchoredRegex',
        suggestions: [
          {
            messageId: 'anchorRegex',
            output: `
const RE_VARIABLE_NAME_SPECIAL = /^./u

export const tokenizeLine = (line, lineState) => {
  const part = line.slice(lineState.index)
  if (lineState.state === 1) {
    return part.match(RE_VARIABLE_NAME_SPECIAL)
  }
  return part.match(RE_VARIABLE_NAME_SPECIAL) || RE_VARIABLE_NAME_SPECIAL.exec(part)
}
`,
          },
        ],
      },
    ],
  },
  // Patterns that can only match at the start anyway are reported too: the caret is free and makes the invariant visible.
  {
    code: `
const RE_TRIPLE_QUOTED_STRING_CONTENT_DOUBLE_QUOTES = /.*(?=""")/s
const RE_TRIPLE_QUOTED_STRING_CONTENT_COMMON = /.*/s

export const tokenizeLine = (line, lineState) => {
  const part = line.slice(lineState.index)
  return part.match(RE_TRIPLE_QUOTED_STRING_CONTENT_DOUBLE_QUOTES) || part.match(RE_TRIPLE_QUOTED_STRING_CONTENT_COMMON)
}
`,
    errors: [
      {
        line: 2,
        messageId: 'requireAnchoredRegex',
        suggestions: [
          {
            messageId: 'anchorRegex',
            output: `
const RE_TRIPLE_QUOTED_STRING_CONTENT_DOUBLE_QUOTES = /^.*(?=""")/s
const RE_TRIPLE_QUOTED_STRING_CONTENT_COMMON = /.*/s

export const tokenizeLine = (line, lineState) => {
  const part = line.slice(lineState.index)
  return part.match(RE_TRIPLE_QUOTED_STRING_CONTENT_DOUBLE_QUOTES) || part.match(RE_TRIPLE_QUOTED_STRING_CONTENT_COMMON)
}
`,
          },
        ],
      },
      {
        line: 3,
        messageId: 'requireAnchoredRegex',
        suggestions: [
          {
            messageId: 'anchorRegex',
            output: `
const RE_TRIPLE_QUOTED_STRING_CONTENT_DOUBLE_QUOTES = /.*(?=""")/s
const RE_TRIPLE_QUOTED_STRING_CONTENT_COMMON = /^.*/s

export const tokenizeLine = (line, lineState) => {
  const part = line.slice(lineState.index)
  return part.match(RE_TRIPLE_QUOTED_STRING_CONTENT_DOUBLE_QUOTES) || part.match(RE_TRIPLE_QUOTED_STRING_CONTENT_COMMON)
}
`,
          },
        ],
      },
    ],
  },
  // Only the first alternative is anchored. The suggestion wraps the alternatives, so the caret applies to all of them.
  {
    code: `
const RE_BOOLEAN = /^true|false/

export const tokenizeLine = (line, lineState) => {
  return line.slice(lineState.index).match(RE_BOOLEAN)
}
`,
    errors: [
      {
        message: getMessage('line.slice(lineState.index)'),
        suggestions: [
          {
            data: { regex: '/^(?:^true|false)/' },
            messageId: 'anchorRegex',
            output: `
const RE_BOOLEAN = /^(?:^true|false)/

export const tokenizeLine = (line, lineState) => {
  return line.slice(lineState.index).match(RE_BOOLEAN)
}
`,
          },
        ],
      },
    ],
  },
  // From language-basics-typescript: the regex can also match after a later "return".
  {
    code: `
const RE_REGEX = /((?:^|\\b(?:return|yield))\\s*)\\/[^/]+\\//

export const tokenizeLine = (line, lineState) => {
  return line.slice(lineState.index).match(RE_REGEX)
}
`,
    errors: [
      {
        messageId: 'requireAnchoredRegex',
        suggestions: [
          {
            messageId: 'anchorRegex',
            output: `
const RE_REGEX = /^((?:^|\\b(?:return|yield))\\s*)\\/[^/]+\\//

export const tokenizeLine = (line, lineState) => {
  return line.slice(lineState.index).match(RE_REGEX)
}
`,
          },
        ],
      },
    ],
  },
  // Inline regexes, exec() and regexes defined inside the function.
  {
    code: `
export function tokenizeLine(line, lineState) {
  const RE_LOCAL_TIME = /\\d{2}:\\d{2}/
  const part = line.slice(lineState.index)
  return part.match(/[a-z]+|[A-Z]+/i) || RE_LOCAL_TIME.exec(part) || /\\d/.exec(part)
}
`,
    errors: [
      {
        column: 25,
        line: 3,
        messageId: 'requireAnchoredRegex',
        suggestions: [
          {
            messageId: 'anchorRegex',
            output: `
export function tokenizeLine(line, lineState) {
  const RE_LOCAL_TIME = /^\\d{2}:\\d{2}/
  const part = line.slice(lineState.index)
  return part.match(/[a-z]+|[A-Z]+/i) || RE_LOCAL_TIME.exec(part) || /\\d/.exec(part)
}
`,
          },
        ],
      },
      {
        column: 21,
        line: 5,
        messageId: 'requireAnchoredRegex',
        suggestions: [
          {
            data: { regex: '/^(?:[a-z]+|[A-Z]+)/i' },
            messageId: 'anchorRegex',
            output: `
export function tokenizeLine(line, lineState) {
  const RE_LOCAL_TIME = /\\d{2}:\\d{2}/
  const part = line.slice(lineState.index)
  return part.match(/^(?:[a-z]+|[A-Z]+)/i) || RE_LOCAL_TIME.exec(part) || /\\d/.exec(part)
}
`,
          },
        ],
      },
      {
        column: 70,
        line: 5,
        messageId: 'requireAnchoredRegex',
        suggestions: [
          {
            messageId: 'anchorRegex',
            output: `
export function tokenizeLine(line, lineState) {
  const RE_LOCAL_TIME = /\\d{2}:\\d{2}/
  const part = line.slice(lineState.index)
  return part.match(/[a-z]+|[A-Z]+/i) || RE_LOCAL_TIME.exec(part) || /^\\d/.exec(part)
}
`,
          },
        ],
      },
    ],
  },
  // A caret that is optional, or that is not an anchor, does not anchor the regex.
  {
    code: `
const RE_OPTIONAL = /(?:^#)?\\w+/
const RE_OPTIONAL_RANGE = /(?:^#){0,1}\\w+/
const RE_NEGATED_CLASS = /[^\\s]+/
const RE_ESCAPED = /\\^\\w+/
const RE_AFTER_TEXT = /\\s*^\\w+/
const RE_EITHER = /(^|\\s)\\w+/
const RE_NEGATIVE_LOOKAHEAD = /(?!^\\d)\\w+/
const RE_EMPTY_ALTERNATIVE = /^a|/
const RE_CLASS_SET = /[[a-z]--[^b]]|^c/v

export const tokenizeLine = (line, lineState) => {
  const part = line.slice(lineState.index)
  const callback = () => part.match(RE_OPTIONAL) || part.match(RE_OPTIONAL_RANGE)
  return (
    callback() ||
    part.match(RE_NEGATED_CLASS) ||
    part.match(RE_ESCAPED) ||
    part.match(RE_AFTER_TEXT) ||
    part?.match(RE_EITHER) ||
    part['match'](RE_NEGATIVE_LOOKAHEAD) ||
    part.match(RE_EMPTY_ALTERNATIVE) ||
    part.match(RE_CLASS_SET)
  )
}
`,
    errors: [
      {
        line: 2,
        messageId: 'requireAnchoredRegex',
        suggestions: [
          {
            data: { regex: String.raw`/^(?:^#)?\w+/` },
            messageId: 'anchorRegex',
            output: `
const RE_OPTIONAL = /^(?:^#)?\\w+/
const RE_OPTIONAL_RANGE = /(?:^#){0,1}\\w+/
const RE_NEGATED_CLASS = /[^\\s]+/
const RE_ESCAPED = /\\^\\w+/
const RE_AFTER_TEXT = /\\s*^\\w+/
const RE_EITHER = /(^|\\s)\\w+/
const RE_NEGATIVE_LOOKAHEAD = /(?!^\\d)\\w+/
const RE_EMPTY_ALTERNATIVE = /^a|/
const RE_CLASS_SET = /[[a-z]--[^b]]|^c/v

export const tokenizeLine = (line, lineState) => {
  const part = line.slice(lineState.index)
  const callback = () => part.match(RE_OPTIONAL) || part.match(RE_OPTIONAL_RANGE)
  return (
    callback() ||
    part.match(RE_NEGATED_CLASS) ||
    part.match(RE_ESCAPED) ||
    part.match(RE_AFTER_TEXT) ||
    part?.match(RE_EITHER) ||
    part['match'](RE_NEGATIVE_LOOKAHEAD) ||
    part.match(RE_EMPTY_ALTERNATIVE) ||
    part.match(RE_CLASS_SET)
  )
}
`,
          },
        ],
      },
      { line: 3, messageId: 'requireAnchoredRegex', suggestions: 1 },
      { line: 4, messageId: 'requireAnchoredRegex', suggestions: 1 },
      { line: 5, messageId: 'requireAnchoredRegex', suggestions: 1 },
      { line: 6, messageId: 'requireAnchoredRegex', suggestions: 1 },
      { line: 7, messageId: 'requireAnchoredRegex', suggestions: 1 },
      { line: 8, messageId: 'requireAnchoredRegex', suggestions: 1 },
      { line: 9, messageId: 'requireAnchoredRegex', suggestions: 1 },
      { line: 10, messageId: 'requireAnchoredRegex', suggestions: 1 },
    ],
  },
]

ruleTester.run('require-anchored-regex', rule, {
  invalid,
  valid,
})

typescriptRuleTester.run('require-anchored-regex (typescript)', rule, {
  invalid: [
    {
      code: `
const RE_NUMBER: RegExp = /\\d+/

export const tokenizeLine = (line: string, lineState: LineState): RegExpMatchArray | null => {
  const part: string = line.slice(lineState.index)
  return part.match(RE_NUMBER)
}
`,
      errors: [
        {
          line: 2,
          messageId: 'requireAnchoredRegex',
          suggestions: [
            {
              messageId: 'anchorRegex',
              output: `
const RE_NUMBER: RegExp = /^\\d+/

export const tokenizeLine = (line: string, lineState: LineState): RegExpMatchArray | null => {
  const part: string = line.slice(lineState.index)
  return part.match(RE_NUMBER)
}
`,
            },
          ],
        },
      ],
    },
  ],
  valid: [
    `
const RE_NUMBER: RegExp = /^\\d+/

export const tokenizeLine = (line: string, lineState: LineState): RegExpMatchArray | null => {
  const part: string = line.slice(lineState.index)
  return part.match(RE_NUMBER)
}
`,
    `
const RE_NUMBER = /\\d+/

export const getNumber = (line: string): RegExpMatchArray | null => {
  return line.match(RE_NUMBER)
}
`,
  ],
})
