import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-tokenizer-line-state', async () => {
  const { expected, parsed } = await runFixture('sample-tokenizer-line-state')
  expect(parsed).toStrictEqual(expected)
})
