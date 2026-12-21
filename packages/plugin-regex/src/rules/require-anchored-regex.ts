import type { Rule, Scope, SourceCode } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require regexes that tokenizeLine matches against the rest of the line to be anchored at the start',
  },
  hasSuggestions: true,
  messages: {
    anchorRegex: 'Anchor the regex at the start: `{{regex}}`.',
    requireAnchoredRegex:
      '`tokenizeLine` matches this regex against `{{text}}` and takes the token from the start of that text, but the regex is not anchored: it can match further right, and the token then gets the wrong text and length. Start the regex with `^` (or give it the sticky flag `y`).',
  },
  type: 'problem',
}

const tokenizeFunctionName = 'tokenizeLine'

const RE_OPTIONAL_QUANTIFIER = /^(?:[*?]|\{0+(?:,\d*)?\})/

interface Disjunction {
  readonly alternatives: number
  // Whether every alternative can only match at the start of the text.
  readonly anchored: boolean
  // The index after the `)` that closes the disjunction.
  readonly end: number
}

// `assertion` is a lookbehind or a negative lookahead: it consumes no text and says nothing about the position.
type GroupKind = 'assertion' | 'group' | 'lookahead'

interface GroupStart {
  readonly contentStart: number
  readonly kind: GroupKind
}

interface Element {
  // `true` when the element only matches at the start of the text, `false` when it can match anywhere, and `undefined` when
  // it is an assertion that says nothing about the position.
  readonly anchored: boolean | undefined
  readonly end: number
}

// The name of a function declaration, or of the variable that a function expression is assigned to.
const getFunctionName = (node: Rule.Node): string => {
  if (node.type === 'FunctionDeclaration') {
    // `export default function (line, lineState) {}` has no id.
    return (node.id as ESTree.Identifier | null)?.name ?? ''
  }
  if (node.type !== 'ArrowFunctionExpression' && node.type !== 'FunctionExpression') {
    return ''
  }
  const { parent } = node
  if (parent.type === 'VariableDeclarator' && parent.id.type === 'Identifier') {
    return parent.id.name
  }
  return ''
}

const isInsideTokenizeLine = (node: Rule.Node): boolean => {
  let current: Rule.Node | null = node.parent
  while (current) {
    if (getFunctionName(current) === tokenizeFunctionName) {
      return true
    }
    current = current.parent
  }
  return false
}

const getPropertyName = (node: ESTree.MemberExpression): string => {
  if (!node.computed && node.property.type === 'Identifier') {
    return node.property.name
  }
  if (node.property.type === 'Literal' && typeof node.property.value === 'string') {
    return node.property.value
  }
  return ''
}

const isRegexLiteral = (node: ESTree.Node): node is ESTree.RegExpLiteral => {
  return node.type === 'Literal' && 'regex' in node
}

const findVariable = (sourceCode: SourceCode, identifier: ESTree.Identifier): Scope.Variable | undefined => {
  let scope: Scope.Scope | null = sourceCode.getScope(identifier)
  while (scope) {
    const variable = scope.set.get(identifier.name)
    if (variable) {
      return variable
    }
    scope = scope.upper
  }
  return undefined
}

// An inline regex literal, or a `const` that is initialized with one. Anything else (imports, `new RegExp()`, parameters) is unknown.
const resolveRegex = (sourceCode: SourceCode, node: ESTree.Node): ESTree.RegExpLiteral | undefined => {
  if (isRegexLiteral(node)) {
    return node
  }
  if (node.type !== 'Identifier') {
    return undefined
  }
  const variable = findVariable(sourceCode, node)
  if (variable?.defs.length !== 1) {
    return undefined
  }
  const [definition] = variable.defs
  if (definition.type !== 'Variable' || definition.parent.kind !== 'const' || definition.node.id.type !== 'Identifier') {
    return undefined
  }
  const { init } = definition.node
  return init && isRegexLiteral(init) ? init : undefined
}

// Without the `v` flag a `[` inside a character class is a literal character, with it classes can be nested.
const skipCharacterClass = (pattern: string, start: number, nested: boolean): number => {
  let depth = 0
  for (let index = start; index < pattern.length; index++) {
    const char = pattern[index]
    if (char === '\\') {
      index++
    } else if (char === '[' && (nested || depth === 0)) {
      depth++
    } else if (char === ']') {
      depth--
      if (depth === 0) {
        return index + 1
      }
    }
  }
  return pattern.length
}

const getGroupStart = (pattern: string, index: number): GroupStart => {
  if (pattern[index + 1] !== '?') {
    return { contentStart: index + 1, kind: 'group' }
  }
  const char = pattern[index + 2]
  if (char === '=') {
    return { contentStart: index + 3, kind: 'lookahead' }
  }
  if (char === '!') {
    return { contentStart: index + 3, kind: 'assertion' }
  }
  if (char === '<' && (pattern[index + 3] === '=' || pattern[index + 3] === '!')) {
    return { contentStart: index + 4, kind: 'assertion' }
  }
  // `(?<name>` ends with `>`, `(?:` and `(?i:` end with `:`.
  const end = pattern.indexOf(char === '<' ? '>' : ':', index)
  return { contentStart: end === -1 ? pattern.length : end + 1, kind: 'group' }
}

// Whether a quantifier at `index` (`?`, `*`, `{0}`, `{0,2}`) allows the group before it to match nothing.
const isOptional = (pattern: string, index: number): boolean => {
  return RE_OPTIONAL_QUANTIFIER.test(pattern.slice(index))
}

// Reads the element at `index`, which is not a group and not a `|`.
const readElement = (pattern: string, index: number, unicodeSets: boolean): Element => {
  switch (pattern[index]) {
    case '[':
      return { anchored: false, end: skipCharacterClass(pattern, index, unicodeSets) }
    case '\\': {
      // `\b` and `\B` are assertions, every other escape matches a character.
      const isAssertion = pattern[index + 1] === 'b' || pattern[index + 1] === 'B'
      return { anchored: isAssertion ? undefined : false, end: index + 2 }
    }
    case '^':
      return { anchored: true, end: index + 1 }
    case '$':
      return { anchored: undefined, end: index + 1 }
    default:
      return { anchored: false, end: index + 1 }
  }
}

const getGroupAnchored = (pattern: string, kind: GroupKind, group: Disjunction): boolean | undefined => {
  if (kind === 'group') {
    return group.anchored && !isOptional(pattern, group.end)
  }
  // A lookahead like `(?=^a)` requires the start of the text. Other assertions leave it to the next element.
  return kind === 'lookahead' && group.anchored ? true : undefined
}

// Reads the alternatives that start at `start`, up to the closing `)` or the end of the pattern. An alternative is anchored
// when the first thing in it that is not an assertion is `^`, or a group whose alternatives are all anchored.
const parseDisjunction = (pattern: string, start: number, unicodeSets: boolean): Disjunction => {
  let alternatives = 1
  let anchored = true
  // Undecided while the current alternative has only had assertions that say nothing about the position.
  let startsAnchored: boolean | undefined
  let index = start
  while (index < pattern.length && pattern[index] !== ')') {
    if (pattern[index] === '|') {
      anchored &&= startsAnchored === true
      startsAnchored = undefined
      alternatives++
      index++
    } else if (pattern[index] === '(') {
      const { contentStart, kind } = getGroupStart(pattern, index)
      const group = parseDisjunction(pattern, contentStart, unicodeSets)
      startsAnchored ??= getGroupAnchored(pattern, kind, group)
      index = group.end
    } else {
      const element = readElement(pattern, index, unicodeSets)
      startsAnchored ??= element.anchored
      index = element.end
    }
  }
  return { alternatives, anchored: anchored && startsAnchored === true, end: index + 1 }
}

// The regex that the call matches and the text it is matched against, for `text.match(regex)` and `regex.exec(text)`.
const getMatch = (node: ESTree.CallExpression): readonly [regex: ESTree.Node, text: ESTree.Node] | undefined => {
  const { callee } = node
  const argument = node.arguments.at(0)
  if (!argument || callee.type !== 'MemberExpression') {
    return undefined
  }
  const name = getPropertyName(callee)
  if (name === 'match') {
    return [argument, callee.object]
  }
  if (name === 'exec') {
    return [callee.object, argument]
  }
  return undefined
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context
  // A regex is reported once, however often it is used.
  const checked = new Set<ESTree.RegExpLiteral>()

  return {
    CallExpression(node: ESTree.CallExpression & Rule.NodeParentExtension): void {
      const match = getMatch(node)
      if (!match || !isInsideTokenizeLine(node)) {
        return
      }
      const [regexNode, text] = match
      const regex = resolveRegex(sourceCode, regexNode)
      if (!regex || checked.has(regex)) {
        return
      }
      checked.add(regex)
      const { flags, pattern } = regex.regex
      // A sticky regex only matches at `lastIndex`. A global regex is used to find every match, not the token at the start.
      if (flags.includes('y') || flags.includes('g')) {
        return
      }
      const { alternatives, anchored } = parseDisjunction(pattern, 0, flags.includes('v'))
      if (anchored) {
        return
      }
      // The caret has to apply to every alternative.
      const anchoredPattern = alternatives > 1 ? `(?:${pattern})` : pattern
      const fixed = `/^${anchoredPattern}/${flags}`
      context.report({
        data: {
          text: sourceCode.getText(text),
        },
        messageId: 'requireAnchoredRegex',
        node: regex,
        suggest: [
          {
            data: {
              regex: fixed,
            },
            fix(fixer: Rule.RuleFixer): Rule.Fix {
              return fixer.replaceText(regex, fixed)
            },
            messageId: 'anchorRegex',
          },
        ],
      })
    },
  }
}
