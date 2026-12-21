import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-best-practices-no-unexplained-empty-catch', async () => {
  const { expected, parsed } = await runFixture('sample-best-practices-no-unexplained-empty-catch')
  expect(parsed).toStrictEqual(expected)
})
