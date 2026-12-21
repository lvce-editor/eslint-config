import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-rpc-no-lazy-rpc-try-catch', async () => {
  const { expected, parsed } = await runFixture('sample-rpc-no-lazy-rpc-try-catch')
  expect(parsed).toStrictEqual(expected)
})
