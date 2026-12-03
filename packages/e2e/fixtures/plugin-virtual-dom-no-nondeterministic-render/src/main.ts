export const renderAge = (createdAt) => {
  const age = Date.now() - createdAt
  return [
    {
      childCount: 1,
      className: ClassNames.Age,
      type: VirtualDomElements.Span,
    },
    text(String(age)),
  ]
}

export const handleTick = (state) => {
  return { ...state, now: Date.now() }
}
