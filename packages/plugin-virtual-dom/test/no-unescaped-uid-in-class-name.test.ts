import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-unescaped-uid-in-class-name.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

ruleTester.run('no-unescaped-uid-in-class-name', rule, {
  invalid: [
    {
      // lvce-editor/text-search-view#114, before the fix
      code: `
export const getCss = (headerHeight: number, messageHeight: number, uid: number = 0): string => {
  const rules = [
    \`.Search-\${uid} .SearchHeader {
  contain: strict;
  height: \${headerHeight}px;
}

.Search-\${uid} .SearchHeaderDetails {
  height: \${messageHeight}px;
}
\`,
  ]
  return rules.join('\\n')
}
`,
      errors: [
        {
          data: { name: 'uid', text: '.Search-${uid}' },
          line: 4,
          messageId: 'noUnescapedUidInClassName',
        },
        {
          data: { name: 'uid', text: '.Search-${uid}' },
          line: 9,
          messageId: 'noUnescapedUidInClassName',
        },
      ],
    },
    {
      // lvce-editor/board-view-worker#83, before the fix
      code: `
const cardHeightClass = (card, titleHeight) => {
  const id = card.id.replaceAll(unsafeClassCharacter, (character) => \`_\${character.codePointAt(0)!.toString(16)}_\`)
  const className = \`BoardCardHeight-\${uid}-\${id}\`
  heights.set(className, getCardHeight(card, titleHeight))
  return className
}
`,
      errors: [
        {
          column: 40,
          data: { name: 'uid', text: 'BoardCardHeight-${uid}' },
          endColumn: 43,
          line: 4,
          messageId: 'noUnescapedUidInClassName',
        },
      ],
    },
    {
      code: `const className = \`Viewlet Search-\${state.uid}\``,
      errors: [{ data: { name: 'uid', text: 'Search-${uid}' }, messageId: 'noUnescapedUidInClassName' }],
    },
    {
      code: `const searchClassName = MergeClassNames.mergeClassNames(ClassNames.Viewlet, \`Search-\${uid}\`)`,
      errors: [{ messageId: 'noUnescapedUidInClassName' }],
    },
    {
      code: `const className = 'Search-' + uid`,
      errors: [{ data: { name: 'uid', text: 'Search-${uid}' }, messageId: 'noUnescapedUidInClassName' }],
    },
    {
      code: `const css = '.Search-' + uid + ' .SearchHeader { height: ' + height + 'px; }'`,
      errors: [{ data: { name: 'uid', text: '.Search-${uid}' }, messageId: 'noUnescapedUidInClassName' }],
    },
    {
      code: `const selector = \`.Viewlet.Search-\${parentUid} > .SearchHeader\``,
      errors: [{ data: { name: 'parentUid', text: '.Viewlet.Search-${parentUid}' }, messageId: 'noUnescapedUidInClassName' }],
    },
    {
      code: `const css = \`.A { color: red; }.Search\${uid} { height: 1px; }\``,
      errors: [{ messageId: 'noUnescapedUidInClassName' }],
    },
    {
      // String(uid) and uid.toString() do not escape anything
      code: `
const a = \`.Search-\${String(uid)} .SearchHeader {}\`
const b = \`.Search-\${uid.toString()} .SearchHeader {}\`
const c = \`.Search-\${state.uid!} .SearchHeader {}\`
`,
      errors: [{ messageId: 'noUnescapedUidInClassName' }, { messageId: 'noUnescapedUidInClassName' }, { messageId: 'noUnescapedUidInClassName' }],
    },
    {
      code: `export const getSearchClassName = (uid: number): string => \`Search-\${uid}\``,
      errors: [{ messageId: 'noUnescapedUidInClassName' }],
    },
    {
      code: `
export function getSearchClassName(uid) {
  return \`Search-\${uid}\`
}
`,
      errors: [{ messageId: 'noUnescapedUidInClassName' }],
    },
    {
      code: `const className = isActive ? \`Search-\${uid}\` : ClassNames.Search`,
      errors: [{ messageId: 'noUnescapedUidInClassName' }],
    },
  ],
  valid: [
    {
      // lvce-editor/text-search-view#114, after the fix
      code: `
const getSearchSelector = (uid: number): string => {
  const escapedUid = String(uid).replaceAll('.', '\\\\.')
  return \`.Search-\${escapedUid}\`
}

export const getCss = (headerHeight: number, messageHeight: number, uid: number = 0): string => {
  const searchSelector = getSearchSelector(uid)
  const rules = [
    \`\${searchSelector} .SearchHeader {
  contain: strict;
  height: \${headerHeight}px;
}

\${searchSelector} .SearchHeaderDetails {
  height: \${messageHeight}px;
}
\`,
  ]
  return rules.join('\\n')
}
`,
    },
    {
      // lvce-editor/board-view-worker#83, after the fix
      code: `
const toClassPart = (value: string): string =>
  value.replaceAll(unsafeClassCharacter, (character) => \`_\${character.codePointAt(0)!.toString(16)}_\`)

export const getCardHeightClassName = (uid: number, cardId: string): string =>
  \`BoardCardHeight-\${toClassPart(String(uid))}-\${toClassPart(cardId)}\`
`,
    },
    {
      // the class attribute itself may contain a dot, only the selector needs escaping
      // (text-search-view keeps this next to the escaped selector)
      code: `
const dom = {
  childCount: 1,
  className: MergeClassNames.mergeClassNames(className, \`Search-\${uid}\`),
  type: VirtualDomElements.Div,
}
`,
    },
    {
      code: `const css = \`.Search-\${CSS.escape(String(uid))} .SearchHeader {}\``,
    },
    {
      code: `const css = \`.Search-\${safeUid} .SearchHeader {}\``,
    },
    {
      // not a class name: rpc calls, log messages, keys, urls and attribute selectors
      code: `
await RendererWorker.invoke(\`Viewlet.send-\${uid}\`)
console.log(\`search-\${uid} was disposed\`)
const key = \`Search-\${uid}\`
const message = 'viewlet ' + uid + ' not found'
const path = \`/tmp/search.cache-\${uid}\`
const url = \`\${origin}/remote/file.txt-\${uid}\`
const selector = \`[data-uid="\${uid}"]\`
const id = \`Search-\${uid}-\${index}\`
`,
    },
    {
      // other interpolated values are not uids
      code: `
const dom = {
  childCount: 0,
  className: \`Indent-\${indent}\`,
  type: VirtualDomElements.Div,
}
const css = \`.Indent-\${indent} { padding-left: \${indent}px; }\`
`,
    },
    {
      code: `const dom = { className: isActive(uid) ? ClassNames.Active : ClassNames.Inactive }`,
    },
    {
      code: `const className = isFocused ? 'Search-' + index : ''`,
    },
    {
      code: `const css = \`.Search { height: \${uid}px; }\``,
    },
  ],
})
