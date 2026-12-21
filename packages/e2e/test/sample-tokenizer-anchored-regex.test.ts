import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-tokenizer-anchored-regex', async () => {
  const { expected, parsed } = await runFixture('sample-tokenizer-anchored-regex')
  expect(parsed).toStrictEqual(expected)
})
