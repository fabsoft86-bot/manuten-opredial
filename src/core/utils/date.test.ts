import { describe, expect, it } from 'vitest';

import { formatDueDate } from './date';

describe('formatDueDate', () => {
  it('formata a data sem mudar o dia', () => {
    expect(formatDueDate('2027-01-01')).toBe('01/01/2027');
  });

  it('retorna vazio sem prazo', () => {
    expect(formatDueDate(null)).toBe('');
    expect(formatDueDate('')).toBe('');
  });
});
