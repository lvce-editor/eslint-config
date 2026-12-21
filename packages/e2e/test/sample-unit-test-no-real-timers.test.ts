import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-unit-test-no-real-timers', async () => {
  const { expected, parsed } = await runFixture('sample-unit-test-no-real-timers')
  expect(parsed).toStrictEqual(expected)
})
