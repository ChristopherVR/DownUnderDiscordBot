/**
 * The file path a `DATABASE_URL` names. The variable keeps the `file:` form
 * it has always had here, but the SQLite driver opens a plain path.
 */
export function databasePath(url: string): string {
  return url.replace(/^file:/, '');
}
