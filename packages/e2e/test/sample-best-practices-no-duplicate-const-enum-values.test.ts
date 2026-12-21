import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-best-practices-no-duplicate-const-enum-values', async () => {
  const { expected, parsed } = await runFixture('sample-best-practices-no-duplicate-const-enum-values')
  expect(parsed).toStrictEqual(expected)
})
