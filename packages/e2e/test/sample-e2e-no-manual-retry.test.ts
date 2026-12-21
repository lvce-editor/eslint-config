import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-e2e-no-manual-retry', async () => {
  const { expected, parsed } = await runFixture('sample-e2e-no-manual-retry')
  expect(parsed).toStrictEqual(expected)
})
