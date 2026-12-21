import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-rpc-no-unawaited-promise-binding', async () => {
  const { expected, parsed } = await runFixture('sample-rpc-no-unawaited-promise-binding')
  expect(parsed).toStrictEqual(expected)
})
