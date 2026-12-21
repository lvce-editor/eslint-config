import { RuleTester } from 'eslint'
import { fileURLToPath } from 'node:url'
import * as rule from '../src/rules/valid-event-listener-command.ts'

const getFilename = (fixture: string, path = 'src/parts/RenderEventListeners/RenderEventListeners.ts'): string => {
  return fileURLToPath(new URL(`../fixtures/command-map/${fixture}/${path}`, import.meta.url))
}

const filename = getFilename('view')

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
})

ruleTester.run('valid-event-listener-command', rule, {
  invalid: [
    {
      code: `
export const renderEventListeners = () => {
  return [
    {
      name: DomEventListenerFunctions.HandleWheel,
      params: ['handleWheel', EventExpression.DeltaMode, EventExpression.DeltaY],
      passive: true,
    },
    { name: DomEventListenerFunctions.HandleFocus, params: ['handleFocus'] },
  ]
}
`,
      errors: [
        {
          column: 61,
          data: { command: 'handleFocus' },
          endColumn: 74,
          line: 9,
          messageId: 'unknownCommand',
        },
      ],
      filename,
    },
    {
      code: `export const listeners = [{ name: 'handleClick', params: ['handleClick', 'event.clientX', 'event.clientY'] }]`,
      errors: [
        {
          data: { command: 'handleClick', suggestion: 'handleClickAt' },
          messageId: 'unknownCommandWithSuggestion',
          suggestions: [
            {
              data: { suggestion: 'handleClickAt' },
              messageId: 'replaceCommand',
              output: `export const listeners = [{ name: 'handleClick', params: ['handleClickAt', 'event.clientX', 'event.clientY'] }]`,
            },
          ],
        },
      ],
      filename,
    },
    {
      code: `export const listeners = [{ name: "handleWheel", params: ["handleWheels"] }]`,
      errors: [
        {
          data: { command: 'handleWheels', suggestion: 'handleWheel' },
          messageId: 'unknownCommandWithSuggestion',
          suggestions: [
            {
              data: { suggestion: 'handleWheel' },
              messageId: 'replaceCommand',
              output: `export const listeners = [{ name: "handleWheel", params: ["handleWheel"] }]`,
            },
          ],
        },
      ],
      filename,
    },
    {
      // a command with a prefix is looked up as it is
      code: `export const listeners = [{ name: 'handleInput', params: ['Source Control.handleWheel'] }]`,
      errors: [
        {
          data: { command: 'Source Control.handleWheel', suggestion: 'SourceControl.handleWheel' },
          messageId: 'unknownCommandWithSuggestion',
          suggestions: [
            {
              data: { suggestion: 'SourceControl.handleWheel' },
              messageId: 'replaceCommand',
              output: `export const listeners = [{ name: 'handleInput', params: ['SourceControl.handleWheel'] }]`,
            },
          ],
        },
      ],
      filename,
    },
    {
      code: `export const listeners = [{ name: 'handleInput', params: ['Editor.handleInput'] }]`,
      errors: [
        {
          data: { command: 'Editor.handleInput' },
          messageId: 'unknownCommand',
        },
      ],
      filename,
    },
    {
      code: `export const getEventListeners = () => [{ name: 'handleBlur', params: ['handleBlur'] }]`,
      errors: [
        {
          messageId: 'unknownCommand',
        },
      ],
      filename: getFilename('view', 'src/parts/GetEventListeners/GetEventListeners.ts'),
    },
    {
      code: `export const listeners = [{ name: 'handlePointerDown', params: ['handlePointerDown'] }]`,
      errors: [
        {
          data: { command: 'handlePointerDown' },
          messageId: 'unknownCommand',
        },
      ],
      filename: getFilename('spread-local'),
    },
  ],
  valid: [
    {
      code: `
export const renderEventListeners = () => {
  return [
    { name: DomEventListenerFunctions.HandleWheel, params: ['handleWheel', EventExpression.DeltaMode, EventExpression.DeltaY], passive: true },
    { name: DomEventListenerFunctions.HandleClickAt, params: ['handleClickAt', 'event.clientX', 'event.clientY'] },
    { name: DomEventListenerFunctions.HandleInput, params: ['SourceControl.acceptInput'] },
  ]
}
`,
      filename,
    },
    {
      // commands of the command map are found under any prefix
      code: `export const listeners = [{ name: 'handleClose', params: ['closeSuggest'] }, { name: 'handleLoad', params: ['initialize'] }]`,
      filename,
    },
    {
      // the renderer worker adds these commands to a view
      code: `export const listeners = [{ name: 'handleFocus', params: ['focus'] }, { name: 'handleReload', params: ['hotReload'] }]`,
      filename,
    },
    {
      // only prevents the default action of the event, no command is sent
      code: `export const listeners = [{ name: 'handleDragOver', params: [], preventDefault: true }]`,
      filename,
    },
    {
      code: `export const listeners = [{ name: 'handleClick', params: ['event.clientX'] }, { name: 'handleBlur', params: [''] }]`,
      filename,
    },
    {
      code: `export const listeners = [{ name: 'handleClick', params: [commandId, 'handleFocus'] }, { name: 'handleBlur', params }]`,
      filename,
    },
    {
      // not an event listener: no name property
      code: `export const message = { method: 'Viewlet.send', params: ['handleFocus'] }`,
      filename,
    },
    {
      // keys of a spread object literal of the same file are part of the command map
      code: `export const listeners = [{ name: 'handleClick', params: ['handleClick'] }, { name: 'handleShow', params: ['show'] }]`,
      filename: getFilename('spread-local'),
    },
    {
      code: `export const listeners = [{ name: 'handleFocus', params: ['handleFocus'] }]`,
      filename: getFilename('spread-imported'),
    },
    {
      code: `export const listeners = [{ name: 'handleBlur', params: ['handleBlur'] }]`,
      filename: getFilename('computed-key'),
    },
    {
      code: `export const listeners = [{ name: 'handleInput', params: ['handleInput'] }]`,
      filename: getFilename('re-export'),
    },
    {
      code: `export const listeners = [{ name: 'handleWheel', params: ['handleWheel'] }]`,
      filename: getFilename('mutated'),
    },
    {
      code: `export const listeners = [{ name: 'handleKeyDown', params: ['handleKeyDown'] }]`,
      filename: getFilename('missing'),
    },
    {
      // the file is not on disk
      code: `export const listeners = [{ name: 'handleKeyUp', params: ['handleKeyUp'] }]`,
      filename: 'src/parts/RenderEventListeners/RenderEventListeners.ts',
    },
    `export const listeners = [{ name: 'handleContextMenu', params: ['handleContextMenu'], preventDefault: true }]`,
  ],
})
