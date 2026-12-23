export function withoutParams(search: string, names: readonly string[]): string {
  const params = new URLSearchParams(search);
  for (const name of names) {
    params.delete(name);
  }
  const rest = params.toString();
  return rest === '' ? '' : `?${rest}`;
}
