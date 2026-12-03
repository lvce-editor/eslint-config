import { beforeEach, expect, jest, test } from '@jest/globals'
import * as Add from '../src/parts/Add/Add.ts'

beforeEach(() => {
  jest.useFakeTimers()
})

test('add after timeout', () => {
  let result = 0
  setTimeout(() => {
    result = Add.add(1, 2)
  }, 10)
  jest.runAllTimers()
  expect(result).toBe(3)
})
