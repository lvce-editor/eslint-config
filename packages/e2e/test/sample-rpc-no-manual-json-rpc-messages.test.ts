import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-rpc-no-manual-json-rpc-messages', async () => {
  const { expected, parsed } = await runFixture('sample-rpc-no-manual-json-rpc-messages')
  expect(parsed).toStrictEqual(expected)
})
