import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-virtual-dom-no-any-state', async () => {
  const { expected, parsed } = await runFixture('sample-virtual-dom-no-any-state')
  expect(parsed).toStrictEqual(expected)
})
