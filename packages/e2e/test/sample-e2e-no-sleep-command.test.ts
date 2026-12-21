import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-e2e-no-sleep-command', async () => {
  const { expected, parsed } = await runFixture('sample-e2e-no-sleep-command')
  expect(parsed).toStrictEqual(expected)
})
