import type { AnyNode, ArrayNode, MemberNode, ObjectNode, StringNode } from '@humanwhocodes/momoa'

export const isArrayNode = (node: AnyNode | null | undefined): node is ArrayNode => {
  return node?.type === 'Array'
}

export const isObjectNode = (node: AnyNode | null | undefined): node is ObjectNode => {
  return node?.type === 'Object'
}

export const isStringNode = (node: AnyNode | null | undefined): node is StringNode => {
  return node?.type === 'String'
}

const getMemberName = (member: MemberNode): string | undefined => {
  if (member.name.type === 'String') {
    return member.name.value
  }
  if (member.name.type === 'Identifier') {
    return member.name.name
  }
  return undefined
}

export const findMember = (node: AnyNode | null | undefined, name: string): MemberNode | undefined => {
  if (!isObjectNode(node)) {
    return undefined
  }
  return node.members.find((member) => getMemberName(member) === name)
}
