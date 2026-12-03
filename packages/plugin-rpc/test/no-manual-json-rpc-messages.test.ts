import { RuleTester } from 'eslint'
import * as rule from '../src/rules/no-manual-json-rpc-messages.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
})

ruleTester.run('no-manual-json-rpc-messages', rule, {
  invalid: [
    {
      code: `
ipc.send({
  jsonrpc: '2.0',
  method: 'Viewlet.send',
  params: [id, 'handleData', event.data],
})
`,
      errors: [{ data: { method: 'Viewlet.send' }, messageId: 'noManualJsonRpcMessage' }],
    },
    {
      code: `socket.send({ 'jsonrpc': "2.0", "method": 'FileSystem.executeWatchCallback', params: [watcherId] })`,
      errors: [{ data: { method: 'FileSystem.executeWatchCallback' }, messageId: 'noManualJsonRpcMessage' }],
    },
    {
      code: `const message = { id: 1, jsonrpc: '2.0', method: 'Editor2.handleTab', params: [] }`,
      errors: [{ messageId: 'noManualJsonRpcMessage' }],
    },
  ],
  valid: [
    `connection.send({ jsonrpc: '2.0', method: 'initialize', params: {} })`,
    `connection.send({ jsonrpc: '2.0', method: 'textDocument/didOpen', params: {} })`,
    `port.postMessage({ jsonrpc: '2.0', method: 'setPort' })`,
    `port.postMessage({ jsonrpc: '2.0', id: 1, result: null })`,
    `port.postMessage({ jsonrpc: '2.0', method })`,
    `port.postMessage({ jsonrpc: '1.0', method: 'Viewlet.send' })`,
    `rpc.send('Viewlet.send', id, 'handleData', data)`,
    `const options = { method: 'Viewlet.send' }`,
  ],
})
