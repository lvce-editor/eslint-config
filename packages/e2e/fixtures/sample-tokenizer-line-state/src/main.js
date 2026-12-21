export const tokenizeLine = (line, lineState) => {
  const { stack } = lineState
  if (line.startsWith('{')) {
    stack.push(lineState.state)
  }
  return {
    stack,
    state: line.length,
  }
}

export const tokenizeLineWithCopy = (line, lineState) => {
  const stack = [...lineState.stack]
  if (line.startsWith('{')) {
    stack.push(lineState.state)
  }
  return {
    stack,
    state: line.length,
  }
}
