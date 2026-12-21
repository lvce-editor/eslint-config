import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-prettier-config', async () => {
  const { expected, parsed } = await runFixture('sample-prettier-config')
  expect(parsed).toStrictEqual(expected)
})
