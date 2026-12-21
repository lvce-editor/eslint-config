import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-tsconfig-module-resolution', async () => {
  const { expected, parsed } = await runFixture('sample-tsconfig-module-resolution')
  expect(parsed).toStrictEqual(expected)
})
