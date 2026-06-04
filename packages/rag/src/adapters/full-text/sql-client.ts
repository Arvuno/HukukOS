/**
 * Minimal SQL client interface used by the Postgres adapters.
 *
 * We don't import `pg` here directly so that the RAG package can stay
 * adapter-agnostic. Production wires a real `pg.Pool` wrapper.
 */
export interface SqlClient {
  query<T = unknown>(sql: string, params: unknown[]): Promise<T[]>;
}
