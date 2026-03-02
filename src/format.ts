/**
 * Truncate a list of items and format them as text.
 * Appends a summary line if results were truncated.
 */
export function truncateResults<T>(
  items: T[],
  limit: number,
  formatter: (item: T) => string,
  entityName: string
): string {
  const total = items.length;
  const truncated = items.slice(0, limit);
  const lines = truncated.map(formatter);

  if (total > limit) {
    lines.push(
      `\n--- Showing ${limit} of ${total} ${entityName}. Use tighter filters to narrow results. ---`
    );
  }

  return lines.join("\n\n");
}

/** Format a JSON response as readable text content for MCP */
export function jsonContent(data: unknown) {
  return {
    content: [
      { type: "text" as const, text: JSON.stringify(data, null, 2) },
    ],
  };
}

/** Format plain text as MCP content */
export function textContent(text: string) {
  return {
    content: [{ type: "text" as const, text }],
  };
}
