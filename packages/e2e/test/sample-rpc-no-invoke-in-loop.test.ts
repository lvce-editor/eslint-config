import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-rpc-no-invoke-in-loop', async () => {
  const { expected, parsed } = await runFixture('sample-rpc-no-invoke-in-loop')
  expect(parsed).toStrictEqual(expected)
})
