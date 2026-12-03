/**
 * Conversão entre a ordem local (Dexie) e a linha do Supabase. Funções puras.
 *
 * Também cobre o intervalo em que o banco remoto ainda não recebeu a migration
 * de detalhes da OS: nesse caso o app usa só as colunas antigas, sem apagar os
 * campos novos guardados no aparelho.
 */
import { isMaintenanceCategory } from '../core/catalog/maintenance';
import { parseGuided } from '../core/rules/generateDescription';
import type { LocalWorkOrderDraft, WorkOrder } from '../types/database';

export const BASE_COLUMNS =
  'id, tenant_id, property_id, title, description, status, priority, created_at, updated_at';
export const FULL_COLUMNS = `${BASE_COLUMNS}, category, guided, assignee_name, due_date`;

export const MISSING_MIGRATION_MESSAGE =
  'O banco ainda não tem a atualização da Sprint 1. A ordem continua salva neste aparelho.';

type DetailKey = 'category' | 'guided' | 'assignee_name' | 'due_date';

export type RemoteWorkOrderRow = Omit<WorkOrder, DetailKey> & {
  category?: string | null;
  guided?: unknown;
  assignee_name?: string | null;
  due_date?: string | null;
};

/** 42703: coluna inexistente (select). PGRST204: coluna fora do schema (gravação). */
export function isMissingColumnError(error: { code?: string; message: string }): boolean {
  if (error.code !== '42703' && error.code !== 'PGRST204') return false;
  return /category|guided|assignee_name|due_date/.test(error.message);
}

export function fromRemoteRow(
  row: RemoteWorkOrderRow,
  local?: Partial<Pick<WorkOrder, DetailKey>>,
): WorkOrder {
  // `undefined` = a coluna não veio (banco antigo): mantém o valor do aparelho.
  const category =
    row.category === undefined
      ? local?.category ?? null
      : isMaintenanceCategory(row.category) ? row.category : null;

  return {
    ...row,
    category,
    guided: row.guided === undefined ? local?.guided ?? null : parseGuided(row.guided),
    assignee_name:
      row.assignee_name === undefined ? local?.assignee_name ?? null : row.assignee_name,
    due_date: row.due_date === undefined ? local?.due_date ?? null : row.due_date,
  };
}

export function toBasePayload(workOrder: LocalWorkOrderDraft) {
  return {
    id: workOrder.id,
    tenant_id: workOrder.tenant_id,
    property_id: workOrder.property_id,
    title: workOrder.title,
    description: workOrder.description,
    status: workOrder.status,
    priority: workOrder.priority,
    created_at: workOrder.created_at,
    updated_at: workOrder.updated_at,
  };
}

export function toFullPayload(workOrder: LocalWorkOrderDraft) {
  return {
    ...toBasePayload(workOrder),
    category: workOrder.category ?? null,
    guided: workOrder.guided ?? null,
    assignee_name: workOrder.assignee_name ?? null,
    due_date: workOrder.due_date ?? null,
  };
}

export function hasDetails(workOrder: LocalWorkOrderDraft): boolean {
  return Boolean(
    workOrder.category || workOrder.guided || workOrder.assignee_name || workOrder.due_date,
  );
}
