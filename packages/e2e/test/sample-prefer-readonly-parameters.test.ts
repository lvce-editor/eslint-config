import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-prefer-readonly-parameters', async () => {
  const { expected, parsed } = await runFixture('sample-prefer-readonly-parameters')
  expect(parsed).toStrictEqual(expected)
})
