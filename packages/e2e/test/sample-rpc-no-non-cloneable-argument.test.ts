import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-rpc-no-non-cloneable-argument', async () => {
  const { expected, parsed } = await runFixture('sample-rpc-no-non-cloneable-argument')
  expect(parsed).toStrictEqual(expected)
})
