'use client';

import { useRef, useState } from 'react';

import {
  MAINTENANCE_CATEGORIES,
  categoryLabels,
  getChecklist,
  getGuidedOptions,
  getRoutingSuggestion,
  isMaintenanceCategory,
} from '../../core/catalog/maintenance';
import { MAX_PHOTOS_PER_WORK_ORDER } from '../../core/rules/photos';
import type { GuidedAnswers } from '../../core/rules/generateDescription';
import { emptyDraft, resolveDraft, selectCategory } from '../../core/rules/workOrderDraft';
import { workOrderRepository } from '../../services/workOrderRepository';
import type { LocalProperty, LocalWorkOrderDraft, WorkOrderPriority } from '../../types/database';

interface WorkOrderFormProps {
  tenantId: string | null;
  properties: LocalProperty[];
  /** Imóvel selecionado (controlado pelo pai: cadastrar um imóvel já o seleciona). */
  propertyId: string;
  onPropertyIdChange: (propertyId: string) => void;
  onCreated: (workOrder: LocalWorkOrderDraft, photos: File[]) => void;
  onError: (message: string | null) => void;
}

const fieldClass =
  'w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none transition focus:border-cyan-400';
const labelClass = 'mb-1.5 block text-sm text-slate-300';

const guidedQuestions = [
  { key: 'environment', label: 'Onde exatamente?' },
  { key: 'item', label: 'Em qual item?' },
  { key: 'situation', label: 'O que aconteceu?' },
  { key: 'action', label: 'O que precisa ser feito?' },
] as const;

export function WorkOrderForm({
  tenantId,
  properties,
  propertyId,
  onPropertyIdChange,
  onCreated,
  onError,
}: WorkOrderFormProps) {
  const [draft, setDraft] = useState(emptyDraft);
  const [priority, setPriority] = useState<WorkOrderPriority>('normal');
  const [photos, setPhotos] = useState<File[]>([]);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const location = properties.find((property) => property.id === propertyId)?.name ?? null;
  const values = resolveDraft(draft, location);
  const options = draft.category ? getGuidedOptions(draft.category) : null;

  const setAnswers = (answers: Partial<GuidedAnswers>) =>
    setDraft((current) => ({ ...current, guided: { ...current.guided, ...answers } }));

  const toggleCheck = (entry: string, checked: boolean) =>
    setDraft((current) => ({
      ...current,
      guided: {
        ...current.guided,
        // Mantém a ordem do checklist, não a ordem dos cliques.
        checklist: getChecklist(current.category).filter((item) =>
          item === entry ? checked : current.guided.checklist.includes(item),
        ),
      },
    }));

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!values.title.trim() || !tenantId) return;

    try {
      const newOrder = await workOrderRepository.createWorkOrder({
        tenant_id: tenantId,
        property_id: propertyId || null,
        title: values.title.trim(),
        description: values.description.trim() || null,
        status: 'open',
        priority,
        category: draft.category,
        guided: draft.category ? { ...draft.guided, notes: draft.guided.notes.trim() } : null,
        assignee_name: values.assignee.trim() || null,
        due_date: draft.dueDate || null,
      });

      setDraft(emptyDraft);
      setPriority('normal');
      onPropertyIdChange('');
      setPhotos([]);
      if (photoInputRef.current) photoInputRef.current.value = '';
      onCreated(newOrder, photos);
      onError(null);
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Não foi possível salvar a ordem localmente.');
    }
  };

  return (
    <>
      <h2 className="mb-4 text-xl font-semibold text-white">Nova Ordem de Serviço</h2>
      <form onSubmit={handleCreate} className="space-y-4">
        <div>
          <label htmlFor="property-id" className={labelClass}>Imóvel</label>
          <select
            id="property-id"
            value={propertyId}
            onChange={(event) => onPropertyIdChange(event.target.value)}
            className={fieldClass}
          >
            <option value="">Sem imóvel vinculado</option>
            {properties.map((property) => (
              <option key={property.id} value={property.id}>
                {property.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="category" className={labelClass}>Categoria</label>
          <select
            id="category"
            value={draft.category ?? ''}
            onChange={(event) => {
              const { value } = event.target;
              setDraft((current) =>
                selectCategory(current, isMaintenanceCategory(value) ? value : null),
              );
            }}
            className={fieldClass}
          >
            <option value="">Escolher (preenchimento guiado)</option>
            {MAINTENANCE_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {categoryLabels[category]}
              </option>
            ))}
          </select>
        </div>

        {options ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {guidedQuestions.map(({ key, label }) => (
                <div key={key}>
                  <label htmlFor={`guided-${key}`} className={labelClass}>{label}</label>
                  <select
                    id={`guided-${key}`}
                    value={draft.guided[key]}
                    onChange={(event) => setAnswers({ [key]: event.target.value })}
                    className={fieldClass}
                  >
                    {options[key].map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <fieldset className="space-y-2 rounded-xl border border-slate-800 p-3">
              <legend className="px-1 text-sm text-slate-300">
                Antes de enviar, se conseguir, confirme:
              </legend>
              {getChecklist(draft.category).map((entry) => (
                <label key={entry} className="flex items-start gap-2 text-sm text-slate-200">
                  <input
                    type="checkbox"
                    checked={draft.guided.checklist.includes(entry)}
                    onChange={(event) => toggleCheck(entry, event.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-cyan-400"
                  />
                  <span>{entry}</span>
                </label>
              ))}
            </fieldset>

            <div>
              <label htmlFor="guided-notes" className={labelClass}>Observação adicional</label>
              <input
                id="guided-notes"
                value={draft.guided.notes}
                onChange={(event) => setAnswers({ notes: event.target.value })}
                className={fieldClass}
                placeholder="Opcional"
              />
            </div>
          </>
        ) : null}

        <div>
          <label htmlFor="title" className={labelClass}>Título</label>
          <input
            id="title"
            value={values.title}
            onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
            className={fieldClass}
            placeholder="Ex: Vala de drenagem entupida"
            required
          />
        </div>
        <div>
          <label htmlFor="description" className={labelClass}>Descrição</label>
          <textarea
            id="description"
            value={values.description}
            onChange={(event) =>
              setDraft((current) => ({ ...current, description: event.target.value }))
            }
            rows={4}
            className={fieldClass}
            placeholder="Descreva o problema encontrado..."
          />
          {draft.category && draft.description !== null ? (
            <button
              type="button"
              onClick={() => setDraft((current) => ({ ...current, description: null }))}
              className="mt-1 text-xs text-cyan-300 hover:text-cyan-200"
            >
              Regerar descrição
            </button>
          ) : null}
        </div>
        <div>
          <label htmlFor="priority" className={labelClass}>Prioridade</label>
          <select
            id="priority"
            value={priority}
            onChange={(event) => setPriority(event.target.value as WorkOrderPriority)}
            className={fieldClass}
          >
            <option value="low">Baixa</option>
            <option value="normal">Normal</option>
            <option value="high">Alta</option>
            <option value="urgent">Urgente</option>
          </select>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <div>
            <label htmlFor="assignee" className={labelClass}>Responsável</label>
            <input
              id="assignee"
              value={values.assignee}
              onChange={(event) =>
                setDraft((current) => ({ ...current, assignee: event.target.value }))
              }
              className={fieldClass}
              placeholder={
                draft.category ? getRoutingSuggestion(draft.category) : 'Equipe ou profissional'
              }
            />
          </div>
          <div>
            <label htmlFor="due-date" className={labelClass}>Prazo</label>
            <input
              id="due-date"
              type="date"
              value={draft.dueDate}
              onChange={(event) =>
                setDraft((current) => ({ ...current, dueDate: event.target.value }))
              }
              className={`${fieldClass} [color-scheme:dark]`}
            />
          </div>
        </div>
        <div>
          <label htmlFor="photos" className={labelClass}>
            Fotos do problema (até {MAX_PHOTOS_PER_WORK_ORDER})
          </label>
          <input
            ref={photoInputRef}
            id="photos"
            type="file"
            accept="image/*"
            multiple
            onChange={(event) =>
              setPhotos(
                Array.from(event.target.files ?? []).slice(0, MAX_PHOTOS_PER_WORK_ORDER),
              )
            }
            className="w-full text-sm text-slate-300"
          />
          {photos.length > 0 ? (
            <p className="mt-1 text-xs text-slate-400">
              {photos.length} foto(s) selecionada(s). O envio precisa de internet.
            </p>
          ) : null}
        </div>
        <button
          type="submit"
          disabled={!tenantId}
          className="w-full rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
        >
          {tenantId ? 'Criar Ordem de Serviço' : 'Aguardando tenant'}
        </button>
      </form>
    </>
  );
}
