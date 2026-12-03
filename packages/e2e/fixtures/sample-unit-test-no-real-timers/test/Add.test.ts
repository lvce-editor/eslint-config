import { test, expect } from '@jest/globals'
import * as Add from '../src/parts/Add/Add.ts'

test('add', async () => {
  await new Promise((resolve) => setTimeout(resolve, 10))
  expect(Add.add(1, 2)).toBe(3)
})
