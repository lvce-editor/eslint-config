import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-rpc-no-discarded-viewlet-commands', async () => {
  const { expected, parsed } = await runFixture('sample-rpc-no-discarded-viewlet-commands')
  expect(parsed).toStrictEqual(expected)
})
