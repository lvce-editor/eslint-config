import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-e2e-no-nth-css-pseudo', async () => {
  const { expected, parsed } = await runFixture('sample-e2e-no-nth-css-pseudo')
  expect(parsed).toStrictEqual(expected)
})
