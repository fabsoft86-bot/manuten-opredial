import { describe, expect, it } from 'vitest';

import type { LocalWorkOrderDraft } from '../types/database';
import {
  fromRemoteRow,
  hasDetails,
  isMissingColumnError,
  toBasePayload,
  toFullPayload,
  type RemoteWorkOrderRow,
} from './workOrderRemote';

const baseRow: RemoteWorkOrderRow = {
  id: '1',
  tenant_id: 't',
  property_id: null,
  title: 'Torneira',
  description: null,
  status: 'open',
  priority: 'normal',
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
};

const guided = {
  environment: 'Banheiro',
  item: 'Torneira',
  situation: 'Está vazando',
  action: 'Solicitar vistoria hidráulica',
  checklist: ['Verificar de onde vem a água'],
  notes: '',
};

const details = {
  category: 'plumbing' as const,
  guided,
  assignee_name: 'Encanador',
  due_date: '2027-01-15',
};

const local: LocalWorkOrderDraft = {
  ...fromRemoteRow(baseRow),
  ...details,
  sync_status: 'pending_created',
  last_modified: '2026-12-01T00:00:00Z',
};

describe('sync dos detalhes da ordem', () => {
  it('envia os campos novos e não envia o controle local', () => {
    const payload = toFullPayload(local);
    expect(payload).toMatchObject(details);
    expect(payload).not.toHaveProperty('sync_status');
    expect(payload).not.toHaveProperty('last_modified');
    expect(toBasePayload(local)).not.toHaveProperty('category');
  });

  it('ida e volta não perde nenhum detalhe', () => {
    expect(fromRemoteRow(toFullPayload(local))).toMatchObject(details);
  });

  it('com banco antigo, preserva o que está no aparelho', () => {
    expect(fromRemoteRow(baseRow, local)).toMatchObject(details);
  });

  it('com banco atualizado, null remoto vale como null', () => {
    const row = { ...baseRow, category: null, guided: null, assignee_name: null, due_date: null };
    expect(fromRemoteRow(row, local)).toMatchObject({
      category: null,
      guided: null,
      assignee_name: null,
      due_date: null,
    });
  });

  it('reconhece só o erro de coluna nova ausente', () => {
    expect(
      isMissingColumnError({ code: '42703', message: 'column work_orders.category does not exist' }),
    ).toBe(true);
    expect(
      isMissingColumnError({
        code: 'PGRST204',
        message: "Could not find the 'due_date' column of 'work_orders' in the schema cache",
      }),
    ).toBe(true);
    expect(isMissingColumnError({ code: '42501', message: 'permission denied' })).toBe(false);
  });

  it('identifica ordens com detalhes', () => {
    expect(hasDetails(local)).toBe(true);
    expect(hasDetails({ ...local, category: null, guided: null, assignee_name: null, due_date: null }))
      .toBe(false);
  });
});
