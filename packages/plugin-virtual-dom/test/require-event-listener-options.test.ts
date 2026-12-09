import { RuleTester } from 'eslint'
import * as rule from '../src/rules/require-event-listener-options.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
})

ruleTester.run('require-event-listener-options', rule, {
  invalid: [
    {
      code: `
const listener = {
  name: 'handleDragOver',
  params: ['handleDragOver'],
}
`,
      errors: [
        {
          messageId: 'requirePreventDefault',
        },
      ],
    },
    {
      code: `
const listener = {
  name: 'handleDrop',
  params: ['handleDrop'],
  preventDefault: false,
}
`,
      errors: [
        {
          messageId: 'requirePreventDefault',
        },
      ],
    },
    {
      code: `
const listener = {
  name: 'handleDrop',
  params: ['handleDrop'],
  preventDefault,
}
`,
      errors: [
        {
          messageId: 'requirePreventDefault',
        },
      ],
    },
    {
      code: `
const listener = {
  name: DomEventListenersFunctions.HandleDragOver,
  params: ['handleDragOver', EventExpression.ClientX, EventExpression.ClientY],
}
`,
      errors: [
        {
          messageId: 'requirePreventDefault',
        },
      ],
    },
    {
      code: `
const listener = {
  name: DomEventListenersFunctions.HandleDrop,
  params: ['handleDrop'],
  preventDefault: false,
}
`,
      errors: [
        {
          messageId: 'requirePreventDefault',
        },
      ],
    },
    {
      code: `
const listener = {
  name: DomEventListenersFunctions.HandleContextMenu,
  params: ['handleContextMenu', EventExpression.Button, EventExpression.ClientX, EventExpression.ClientY],
}
`,
      errors: [
        {
          messageId: 'requirePreventDefault',
        },
      ],
    },
    {
      code: `
const listener = {
  name: DomEventListenersFunctions.HandleContextMenuWelcome,
  params: ['handleContextMenuWelcome'],
  preventDefault: false,
}
`,
      errors: [
        {
          messageId: 'requirePreventDefault',
        },
      ],
    },
    {
      code: `
const listener = {
  name: 'handleContextMenu',
  params: ['handleContextMenu'],
}
`,
      errors: [
        {
          messageId: 'requirePreventDefault',
        },
      ],
    },
    {
      code: `
const listener = {
  name: DomEventListenersFunctions.HandleWheel,
  params: ['handleWheel', EventExpression.DeltaMode, EventExpression.DeltaY],
}
`,
      errors: [
        {
          messageId: 'requirePassive',
        },
      ],
    },
    {
      code: `
const listener = {
  name: DomEventListenersFunctions.HandleWheel,
  params: ['handleWheel'],
  passive: false,
}
`,
      errors: [
        {
          messageId: 'requirePassive',
        },
      ],
    },
    {
      code: `
const listener = {
  name: DomEventListenersFunctions.HandleWheel,
  params: ['handleWheel'],
  passive,
}
`,
      errors: [
        {
          messageId: 'requirePassive',
        },
      ],
    },
    {
      code: `
const listener = {
  name: 'handleWheel',
  params: ['handleWheel'],
  preventDefault: true,
}
`,
      errors: [
        {
          messageId: 'requirePassive',
        },
      ],
    },
  ],
  valid: [
    {
      code: `
const listener = {
  name: 'handleDragOver',
  params: ['handleDragOver'],
  preventDefault: true,
}
`,
    },
    {
      code: `
const listener = {
  name: 'handleDrop',
  params: ['handleDrop'],
  preventDefault: true,
}
`,
    },
    {
      code: `
const listener = {
  name: 'handleClick',
  params: ['handleClick'],
}
`,
    },
    {
      code: `
const unrelated = {
  name: 'handleDrop',
}
`,
    },
    {
      code: `
const unrelated = {
  name: DomEventListenersFunctions.HandleClick,
  params: ['handleClick', EventExpression.ClientX],
}
`,
    },
    {
      code: `
const unrelated = {
  name: DomEventListenersFunctions.HandleDoubleClick,
  params: ['handleDoubleClick', EventExpression.ClientX, EventExpression.ClientY],
}
`,
    },
    {
      code: `
const listener = {
  name: DomEventListenersFunctions.HandleDragOver,
  params: ['handleDragOver', EventExpression.ClientX, EventExpression.ClientY],
  preventDefault: true,
}
`,
    },
    {
      code: `
const listener = {
  name: DomEventListenersFunctions.HandleContextMenu,
  params: ['handleContextMenu', EventExpression.Button, EventExpression.ClientX],
  preventDefault: true,
}
`,
    },
    {
      code: `
const listener = {
  name: DomEventListenersFunctions.HandleContextMenuWelcome,
  params: ['handleContextMenuWelcome'],
  preventDefault: true,
}
`,
    },
    {
      code: `
const listener = {
  name: DomEventListenersFunctions.HandleWheel,
  params: ['handleWheel', EventExpression.DeltaMode, EventExpression.DeltaY],
  passive: true,
}
`,
    },
    {
      code: `
const listener = {
  name: DomEventListenersFunctions.HandleDrop,
  params: ['handleDrop'],
  preventDefault: true,
}
`,
    },
    {
      code: `
const listener = {
  name: 'handleWheel',
  params: ['handleWheel'],
  passive: true,
}
`,
    },
  ],
})
