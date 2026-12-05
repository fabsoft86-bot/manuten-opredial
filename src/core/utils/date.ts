/** "2027-01-15" -> "15/01/2027", sem passar por Date (que mudaria o dia pelo fuso). */
export function formatDueDate(value: string | null | undefined): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '';
}
