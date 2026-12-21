import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-e2e-no-text-selector', async () => {
  const { expected, parsed } = await runFixture('sample-e2e-no-text-selector')
  expect(parsed).toStrictEqual(expected)
})
