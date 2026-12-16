import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-unremoved-listener.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

ruleTester.run('no-unremoved-listener', rule, {
  invalid: [
    {
      code: `
export const create = (): void => {
  window.addEventListener('resize', () => {
    layout()
  })
}
`,
      errors: [{ data: { target: 'window' }, messageId: 'inlineHandler' }],
    },
    {
      code: `
export function create(): void {
  document.addEventListener('keydown', function (event) {
    handleKeyDown(event)
  }, { capture: true })
}
`,
      errors: [{ data: { target: 'document' }, messageId: 'inlineHandler' }],
    },
    {
      code: `
export const create = (state: State): void => {
  window.addEventListener('resize', state.handleResize.bind(state))
}
`,
      errors: [{ messageId: 'inlineHandler' }],
    },
    {
      code: `
const handleResize = (): void => {}

export const create = (): void => {
  window.addEventListener('resize', handleResize)
}
`,
      errors: [{ data: { target: 'window' }, messageId: 'neverRemoved' }],
    },
    {
      code: `
const handleResize = (): void => {}
const handleScroll = (): void => {}

export const create = (): void => {
  window.addEventListener('resize', handleResize)
}

export const dispose = (): void => {
  window.removeEventListener('resize', handleScroll)
}
`,
      errors: [{ messageId: 'neverRemoved' }],
    },
    {
      code: `
const handleResize = (): void => {}

export const create = (): void => {
  window.addEventListener('resize', handleResize)
}

export const dispose = (): void => {
  window.removeEventListener('scroll', handleResize)
}
`,
      errors: [{ messageId: 'neverRemoved' }],
    },
    {
      code: `
const handleResize = (): void => {}

export const create = (): void => {
  window.addEventListener('resize', handleResize)
}

export const dispose = (): void => {
  document.removeEventListener('resize', handleResize)
}
`,
      errors: [{ messageId: 'neverRemoved' }],
    },
    {
      code: `
export const create = (): void => {
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', handleChange)
}
`,
      errors: [{ data: { target: "matchMedia('(prefers-color-scheme: dark)')" }, messageId: 'neverRemoved' }],
    },
    {
      code: `
export const create = (): void => {
  const query = window.matchMedia('(prefers-color-scheme: dark)')
  query.addEventListener('change', handleChange)
}
`,
      errors: [{ data: { target: 'query' }, messageId: 'neverRemoved' }],
    },
    {
      code: `
export const create = (): void => {
  document.body.addEventListener('pointerdown', handlePointerDown)
  document.documentElement.addEventListener('pointerup', handlePointerUp)
}
`,
      errors: [
        { data: { target: 'document.body' }, messageId: 'neverRemoved' },
        { data: { target: 'document.documentElement' }, messageId: 'neverRemoved' },
      ],
    },
    {
      code: `
export const create = (): void => {
  globalThis.addEventListener('message', handleMessage)
  self.addEventListener('error', handleError)
  window.visualViewport!.addEventListener('resize', handleResize)
  visualViewport.addEventListener('scroll', handleScroll)
  navigator.connection.addEventListener('change', handleChange)
  window.document.addEventListener('copy', handleCopy)
}
`,
      errors: [
        { data: { target: 'globalThis' }, messageId: 'neverRemoved' },
        { data: { target: 'self' }, messageId: 'neverRemoved' },
        { data: { target: 'window.visualViewport' }, messageId: 'neverRemoved' },
        { data: { target: 'visualViewport' }, messageId: 'neverRemoved' },
        { data: { target: 'navigator.connection' }, messageId: 'neverRemoved' },
        { data: { target: 'window.document' }, messageId: 'neverRemoved' },
      ],
    },
    {
      code: `
export const create = (): void => {
  window.addEventListener('resize', handleResize, { once: false })
  window.addEventListener('scroll', handleScroll, true)
}
`,
      errors: [{ messageId: 'neverRemoved' }, { messageId: 'neverRemoved' }],
    },
  ],
  valid: [
    `
window.addEventListener('resize', () => {
  layout()
})
document.addEventListener('keydown', handleKeyDown)
`,
    `
export const create = (signal: AbortSignal): void => {
  window.addEventListener('resize', () => layout(), { signal })
  document.addEventListener('keydown', handleKeyDown, { passive: true, signal: controller.signal })
}
`,
    `
export const create = (): void => {
  window.addEventListener('load', () => layout(), { once: true })
}
`,
    `
const handleResize = (): void => {}

export const create = (): void => {
  window.addEventListener('resize', handleResize)
}

export const dispose = (): void => {
  window.removeEventListener('resize', handleResize)
}
`,
    `
export const create = (state: State): void => {
  document.addEventListener(DomEventType.KeyDown, state.handleKeyDown, true)
}

export const dispose = (state: State): void => {
  document.removeEventListener(DomEventType.KeyDown, state.handleKeyDown, true)
}
`,
    `
export const create = (): void => {
  document.body.addEventListener("pointerdown", handlePointerDown)
  return () => {
    document.body.removeEventListener('pointerdown', handlePointerDown)
  }
}
`,
    `
export const create = (): HTMLElement => {
  const element = document.createElement('div')
  element.addEventListener('click', () => {
    handleClick()
  })
  element.addEventListener('pointerdown', handlePointerDown)
  return element
}
`,
    `
export const create = ($Viewlet: HTMLElement): void => {
  $Viewlet.addEventListener('wheel', handleWheel, { passive: true })
  this.addEventListener('focus', handleFocus)
}
`,
  ],
})
