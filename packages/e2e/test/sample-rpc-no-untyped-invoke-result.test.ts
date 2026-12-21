import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-rpc-no-untyped-invoke-result', async () => {
  const { expected, parsed } = await runFixture('sample-rpc-no-untyped-invoke-result')
  expect(parsed).toStrictEqual(expected)
})
