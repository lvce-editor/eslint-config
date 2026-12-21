import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-e2e-require-name-matches-filename', async () => {
  const { expected, parsed } = await runFixture('sample-e2e-require-name-matches-filename')
  expect(parsed).toStrictEqual(expected)
})
