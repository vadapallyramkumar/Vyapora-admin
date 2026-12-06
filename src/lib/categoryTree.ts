import type { Category } from '../data/categories'

/** Collect all descendant category ids under `rootId` (not including root). */
export function collectDescendantIds(
  categories: Category[],
  rootId: string,
): Set<string> {
  const byParent = new Map<string | null | undefined, Category[]>()
  for (const category of categories) {
    const key = category.parentId ?? null
    const list = byParent.get(key) ?? []
    list.push(category)
    byParent.set(key, list)
  }

  const result = new Set<string>()
  const stack = [...(byParent.get(rootId) ?? [])]
  while (stack.length) {
    const next = stack.pop()!
    result.add(next.id)
    const children = byParent.get(next.id)
    if (children?.length) stack.push(...children)
  }
  return result
}

/** Categories eligible as parents for create/edit (excludes self + descendants). */
export function parentOptionsFor(
  categories: Category[],
  currentId?: string,
): Category[] {
  const excluded = currentId
    ? new Set([currentId, ...collectDescendantIds(categories, currentId)])
    : new Set<string>()

  return categories
    .filter((c) => !excluded.has(c.id))
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
}

export type CategoryTreeNode = Category & { children: CategoryTreeNode[] }

/** Build a forest of category trees from a flat list. */
export function buildCategoryForest(categories: Category[]): CategoryTreeNode[] {
  const nodes = new Map<string, CategoryTreeNode>()
  for (const category of categories) {
    nodes.set(category.id, { ...category, children: [] })
  }

  const roots: CategoryTreeNode[] = []
  for (const node of nodes.values()) {
    const parentId = node.parentId ?? null
    if (parentId && nodes.has(parentId)) {
      nodes.get(parentId)!.children.push(node)
    } else {
      roots.push(node)
    }
  }

  const sortNodes = (list: CategoryTreeNode[]) => {
    list.sort(
      (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
    )
    for (const child of list) sortNodes(child.children)
  }
  sortNodes(roots)
  return roots
}
