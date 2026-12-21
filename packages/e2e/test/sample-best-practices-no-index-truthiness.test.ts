import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-best-practices-no-index-truthiness', async () => {
  const { expected, parsed } = await runFixture('sample-best-practices-no-index-truthiness')
  expect(parsed).toStrictEqual(expected)
})
