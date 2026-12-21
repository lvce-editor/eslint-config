import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-virtual-dom-require-registered-event-listener', async () => {
  const { expected, parsed } = await runFixture('sample-virtual-dom-require-registered-event-listener')
  expect(parsed).toStrictEqual(expected)
})
