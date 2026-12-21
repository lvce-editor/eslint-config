import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-e2e-prefer-settings-update', async () => {
  const { expected, parsed } = await runFixture('sample-e2e-prefer-settings-update')
  expect(parsed).toStrictEqual(expected)
})
