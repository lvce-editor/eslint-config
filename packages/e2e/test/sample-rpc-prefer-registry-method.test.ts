import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-rpc-prefer-registry-method', async () => {
  const { expected, parsed } = await runFixture('sample-rpc-prefer-registry-method')
  expect(parsed).toStrictEqual(expected)
})
