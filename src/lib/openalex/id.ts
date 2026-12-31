// OpenAlex ids: they arrive as full addresses ("https://openalex.org/A123") and are kept as the last part.
export function openAlexId(value: string): string {
  return value.split('/').filter(Boolean).pop() ?? value;
}

export const isResearcherId = (value: string) => /^A\d+$/.test(value);
