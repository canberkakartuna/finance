// Resolves {{path.like.this}} placeholders against a context object.
// Missing or non-string values fall back to `fallback` (default "—").
export function resolveTemplate(
  template: string,
  context: Record<string, unknown>,
  fallback = '—'
): string {
  return template.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, path: string) => {
    const value = path
      .split('.')
      .reduce<unknown>((acc, key) => (acc != null && typeof acc === 'object' ? (acc as Record<string, unknown>)[key] : undefined), context);
    if (value == null || value === '') return fallback;
    return String(value);
  });
}
