// The API may cap a response below the requested page size. An empty page is the end.
type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>
type Query<T> = {
  order(column: string): { limit(size: number): Page<T> }
  gt(column: string, cursor: string): { order(column: string): { limit(size: number): Page<T> } }
}

export async function readAllRows<T extends { id: string }>(query: () => Query<T>): Promise<T[]> {
  const rows: T[] = []
  let cursor: string | undefined
  while (true) {
    const page = query()
    const { data, error } = await (cursor ? page.gt('id', cursor) : page).order('id').limit(500)
    if (error) throw new Error(error.message)
    if (!data?.length) return rows
    rows.push(...data)
    cursor = data[data.length - 1].id
  }
}
