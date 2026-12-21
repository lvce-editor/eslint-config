import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-e2e-require-assertion', async () => {
  const { expected, parsed } = await runFixture('sample-e2e-require-assertion')
  expect(parsed).toStrictEqual(expected)
})
