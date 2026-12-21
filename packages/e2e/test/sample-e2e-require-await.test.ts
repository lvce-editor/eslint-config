import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-e2e-require-await', async () => {
  const { expected, parsed } = await runFixture('sample-e2e-require-await')
  expect(parsed).toStrictEqual(expected)
})
