import { readFile, rm } from 'node:fs/promises'

export const readSettings = async (path) => {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch {
    // ignore
  }
  return {}
}

export const readSettingsWithReason = async (path) => {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch {
    // The settings file need not exist yet.
  }
  return {}
}

export const readSettingsWithFallback = async (path) => {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch {
    return {}
  }
}

export const removeFile = async (path) => {
  await rm(path).catch(() => {})
}

export const removeFileWithReason = async (path) => {
  await rm(path).catch(() => {
    // The file may already have been removed.
  })
}
