import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-e2e-prefer-typed-api', async () => {
  const { expected, parsed } = await runFixture('sample-e2e-prefer-typed-api')
  expect(parsed).toStrictEqual(expected)
})
