import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-e2e-no-first-last', async () => {
  const { expected, parsed } = await runFixture('sample-e2e-no-first-last')
  expect(parsed).toStrictEqual(expected)
})
