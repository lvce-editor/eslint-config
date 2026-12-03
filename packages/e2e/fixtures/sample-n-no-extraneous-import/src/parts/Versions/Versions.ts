import globrex from 'globrex'
import { valid } from 'semver'

export const isValidVersion = (version: string): boolean => {
  return valid(version) !== null
}

export const toRegex = (pattern: string): unknown => {
  return globrex(pattern)
}
