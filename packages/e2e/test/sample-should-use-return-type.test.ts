import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-should-use-return-type', async () => {
  const { expected, parsed } = await runFixture('sample-should-use-return-type')
  expect(parsed).toStrictEqual(expected)
})
