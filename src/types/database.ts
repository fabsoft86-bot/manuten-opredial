import type { MaintenanceCategory } from '../core/catalog/maintenance';
import type { GuidedAnswers } from '../core/rules/generateDescription';
// Gerado por `supabase gen types typescript --local`. Não editar à mão.
import type { Database } from './supabase';

type Tables = Database['public']['Tables'];

export type UserRole = 'admin' | 'manager' | 'technician' | 'viewer';
export type WorkOrderStatus =
  | 'draft'
  | 'open'
  | 'in_progress'
  | 'pending_review'
  | 'completed'
  | 'cancelled';
export type WorkOrderPriority = 'low' | 'normal' | 'high' | 'urgent';
export type SyncStatus = 'synced' | 'pending_created' | 'pending_updated';

export type Tenant = Tables['tenants']['Row'];

// Colunas com CHECK chegam como `string` no tipo gerado; aqui são restringidas.
export type Profile = Omit<Tables['profiles']['Row'], 'role'> & { role: UserRole };

export type Property = Tables['properties']['Row'];

export interface LocalProperty extends Property {
  sync_status: SyncStatus;
  last_modified: string;
}

export type WorkOrder = Omit<
  Tables['work_orders']['Row'],
  'status' | 'priority' | 'category' | 'guided'
> & {
  status: WorkOrderStatus;
  priority: WorkOrderPriority;
  category: MaintenanceCategory | null;
  guided: GuidedAnswers | null;
};

export interface LocalWorkOrderDraft extends WorkOrder {
  sync_status: SyncStatus;
  last_modified: string;
}

export type OfflineWorkOrder = LocalWorkOrderDraft;

export type PhotoKind = 'before' | 'after';

export type WorkOrderMedia = Omit<Tables['work_order_media']['Row'], 'kind'> & { kind: PhotoKind };
