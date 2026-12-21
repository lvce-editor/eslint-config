import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-virtual-dom-no-discarded-state-result', async () => {
  const { expected, parsed } = await runFixture('sample-virtual-dom-no-discarded-state-result')
  expect(parsed).toStrictEqual(expected)
})
