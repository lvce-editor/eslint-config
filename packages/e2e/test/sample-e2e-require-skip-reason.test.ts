import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-e2e-require-skip-reason', async () => {
  const { expected, parsed } = await runFixture('sample-e2e-require-skip-reason')
  expect(parsed).toStrictEqual(expected)
})
