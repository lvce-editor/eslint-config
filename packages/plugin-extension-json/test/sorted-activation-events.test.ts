import json from '@eslint/json'
import { RuleTester } from 'eslint'
import * as rule from '../src/rules/sorted-activation-events.ts'

const ruleTester = new RuleTester({
  language: 'json/json',
  plugins: {
    json,
  },
})

ruleTester.run('sorted-activation-events', rule, {
  invalid: [
    {
      code: '{"activation": ["onView:b", "onCommand:a"]}',
      errors: [{ messageId: 'unsortedActivation' }],
      output: '{"activation": ["onCommand:a", "onView:b"]}',
    },
    {
      code: '{"activation": ["onCommand:a", "onCommand:a.b", "onCommand:a-b"]}',
      errors: [{ messageId: 'unsortedActivation' }],
      output: '{"activation": ["onCommand:a", "onCommand:a-b", "onCommand:a.b"]}',
    },
    {
      code: `{
  "activation": [
    "onCommand:remote-ssh.connect",
    "onFileSystem:remote-ssh",
    "onCommand:remote-ssh.cloudflare",
    "onExplorerContextMenu",
    "onPorts:remote-ssh",
    "onCommand:remote-ssh.request"
  ]
}`,
      errors: [{ messageId: 'unsortedActivation' }],
      output: `{
  "activation": [
    "onCommand:remote-ssh.cloudflare",
    "onCommand:remote-ssh.connect",
    "onCommand:remote-ssh.request",
    "onExplorerContextMenu",
    "onFileSystem:remote-ssh",
    "onPorts:remote-ssh"
  ]
}`,
    },
    {
      code: '{"activation": ["onView:b", "onCommand:a", "onCommand:a"]}',
      errors: [{ messageId: 'unsortedActivation' }],
      output: '{"activation": ["onCommand:a", "onCommand:a", "onView:b"]}',
    },
  ],
  valid: [
    {
      code: '{}',
    },
    {
      code: '{"activation": []}',
    },
    {
      code: '{"activation": ["onCommand:a"]}',
    },
    {
      code: '{"activation": ["onCommand:a", "onCommand:a", "onView:b"]}',
    },
    {
      code: '{"activation": ["onCommand:a", "onCommand:b", "onExplorerContextMenu", "onFileSystem:x", "onPorts:x"]}',
    },
    {
      code: '{"activation": null}',
    },
    {
      code: '{"activation": {}}',
    },
    {
      code: '{"activation": ["onView:b", 1]}',
    },
    {
      code: '{"contributes": {"activation": ["onView:b", "onCommand:a"]}}',
    },
    {
      code: '{"other": ["onView:b", "onCommand:a"]}',
    },
  ],
})
