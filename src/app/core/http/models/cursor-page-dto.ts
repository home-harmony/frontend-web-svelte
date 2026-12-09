/**
 * Backend cursor page envelope (Rust `infrastructure::db::pagination::Page<T>`), shared by every
 * cursor-paginated route. `next_cursor` is an opaque token; `null` on the last page.
 */
export interface CursorPageResponse<T> {
  readonly items: readonly T[];
  readonly next_cursor: string | null;
  readonly has_more: boolean;
}
