import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-rpc-no-low-level-packages', async () => {
  const { expected, parsed } = await runFixture('sample-rpc-no-low-level-packages')
  expect(parsed).toStrictEqual(expected)
})
