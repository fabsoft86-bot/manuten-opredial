'use client';

import { useEffect, useState } from 'react';

import {
  MAINTENANCE_CATEGORIES,
  categoryLabels,
  getChecklist,
  getGuidedOptions,
  getRoutingSuggestion,
  type MaintenanceCategory,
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
  /** Fecha a tela do chamado, mantendo o que já foi respondido. */
  onClose: () => void;
}

const fieldClass =
  'w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none transition focus:border-cyan-400';
const labelClass = 'mb-1.5 block text-sm text-slate-300';

/** Pergunta de uma tela: tocar numa opção responde e avança. */
function Choices({
  options,
  value,
  onSelect,
}: {
  options: readonly { value: string; label: string }[];
  value: string;
  onSelect: (value: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onSelect(option.value)}
          className={`min-h-20 rounded-2xl border px-3 py-4 text-base font-medium transition hover:border-cyan-400 ${
            value === option.value
              ? 'border-cyan-400 bg-cyan-500/15 text-cyan-100'
              : 'border-slate-700 bg-slate-900 text-slate-100'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

const questions = {
  category: 'Qual é o problema?',
  property: 'Em qual imóvel?',
  environment: 'Onde exatamente?',
  item: 'Em qual item?',
  situation: 'O que aconteceu?',
  review: 'Confira e envie',
} as const;

export function WorkOrderForm({
  tenantId,
  properties,
  propertyId,
  onPropertyIdChange,
  onCreated,
  onError,
  onClose,
}: WorkOrderFormProps) {
  const [draft, setDraft] = useState(emptyDraft);
  const [priority, setPriority] = useState<WorkOrderPriority>('normal');
  const [photos, setPhotos] = useState<File[]>([]);
  const [showMore, setShowMore] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);

  const onlyPropertyId = properties.length === 1 ? properties[0].id : '';
  useEffect(() => {
    if (onlyPropertyId && !propertyId) onPropertyIdChange(onlyPropertyId);
  }, [onlyPropertyId, propertyId, onPropertyIdChange]);

  const location = properties.find((property) => property.id === propertyId)?.name ?? null;
  const values = resolveDraft(draft, location);
  const options = draft.category ? getGuidedOptions(draft.category) : null;

  const steps: (keyof typeof questions)[] = [
    'category',
    ...(properties.length > 1 ? (['property'] as const) : []),
    'environment',
    'item',
    'situation',
    'review',
  ];
  const step = steps[Math.min(stepIndex, steps.length - 1)];
  const next = () => setStepIndex((current) => current + 1);
  const back = () => (stepIndex === 0 ? onClose() : setStepIndex(stepIndex - 1));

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

  const addPhotos = (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const added = Array.from(input.files ?? []);
    // Limpa o campo para permitir tirar outra foto em seguida.
    input.value = '';
    setPhotos((current) => [...current, ...added].slice(0, MAX_PHOTOS_PER_WORK_ORDER));
  };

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
      setShowMore(false);
      setStepIndex(0);
      setSaveError(null);
      onCreated(newOrder, photos);
      onError(null);
      onClose();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Não foi possível salvar a ordem localmente.');
    }
  };

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col px-4 py-5">
      <div className="mb-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={back}
          className="rounded-lg px-2 py-2 text-sm text-slate-300 hover:text-white"
        >
          ← {stepIndex === 0 ? 'Fechar' : 'Voltar'}
        </button>
        <div aria-label={`Passo ${stepIndex + 1} de ${steps.length}`} className="flex gap-1.5">
          {steps.map((name, index) => (
            <span
              key={name}
              className={`h-2 w-2 rounded-full ${index <= stepIndex ? 'bg-cyan-400' : 'bg-slate-700'}`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar chamado"
          className="rounded-lg px-2 py-2 text-sm text-slate-300 hover:text-white"
        >
          ✕
        </button>
      </div>

      <h2 className="mb-5 text-2xl font-semibold text-white">{questions[step]}</h2>

      {step === 'category' ? (
        <Choices
          options={MAINTENANCE_CATEGORIES.map((category) => ({
            value: category,
            label: categoryLabels[category],
          }))}
          value={draft.category ?? ''}
          onSelect={(value) => {
            // Voltar e tocar na mesma categoria não apaga as respostas.
            if (value !== draft.category) {
              setDraft((current) => selectCategory(current, value as MaintenanceCategory));
            }
            next();
          }}
        />
      ) : null}

      {step === 'property' ? (
        <Choices
          options={[
            ...properties.map((property) => ({ value: property.id, label: property.name })),
            { value: '', label: 'Sem imóvel' },
          ]}
          value={propertyId}
          onSelect={(value) => {
            onPropertyIdChange(value);
            next();
          }}
        />
      ) : null}

      {options && (step === 'environment' || step === 'item' || step === 'situation') ? (
        <Choices
          options={options[step].map((option) => ({ value: option, label: option }))}
          value={draft.guided[step]}
          onSelect={(value) => {
            setAnswers({ [step]: value });
            next();
          }}
        />
      ) : null}

      {step === 'review' && draft.category && options ? (
        <form onSubmit={handleCreate} className="space-y-5">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
            <p className="text-lg font-medium text-white">{values.title}</p>
            <p className="mt-1 text-sm text-slate-400">
              {[categoryLabels[draft.category], draft.guided.environment, location]
                .filter(Boolean)
                .join(' • ')}
            </p>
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
          <label
            className={`flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-slate-600 px-4 py-4 text-sm font-semibold text-slate-200 transition hover:border-cyan-400 focus-within:border-cyan-400 ${
              photos.length >= MAX_PHOTOS_PER_WORK_ORDER ? 'pointer-events-none opacity-50' : ''
            }`}
          >
            📷 Adicionar foto ({photos.length}/{MAX_PHOTOS_PER_WORK_ORDER})
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={photos.length >= MAX_PHOTOS_PER_WORK_ORDER}
              onChange={addPhotos}
              className="sr-only"
            />
          </label>
          {photos.length > 0 ? (
            <ul className="mt-2 space-y-1 text-xs text-slate-400">
              {photos.map((photo, index) => (
                <li key={`${photo.name}-${index}`} className="flex justify-between gap-2">
                  <span className="truncate">{photo.name}</span>
                  <button
                    type="button"
                    onClick={() => setPhotos((current) => current.filter((_, i) => i !== index))}
                    className="text-rose-300 hover:text-rose-200"
                  >
                    Remover
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <details
          open={showMore}
          onToggle={(event) => setShowMore(event.currentTarget.open)}
          // Campo obrigatório vazio aqui dentro: abre para o aviso aparecer.
          onInvalidCapture={(event) => {
            event.currentTarget.open = true;
          }}
          className="rounded-xl border border-slate-800 p-3"
        >
          <summary className="cursor-pointer text-sm font-medium text-slate-200">Mais opções</summary>
          <div className="mt-3 space-y-4">
            <div>
              <label htmlFor="guided-action" className={labelClass}>O que precisa ser feito?</label>
              <select
                id="guided-action"
                value={draft.guided.action}
                onChange={(event) => setAnswers({ action: event.target.value })}
                className={fieldClass}
              >
                {options.action.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </div>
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
              <label htmlFor="guided-notes" className={labelClass}>Observação adicional</label>
              <input
                id="guided-notes"
                value={draft.guided.notes}
                onChange={(event) => setAnswers({ notes: event.target.value })}
                className={fieldClass}
                placeholder="Opcional"
              />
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
          </div>
        </details>

          {saveError ? <p role="alert" className="text-sm text-rose-300">{saveError}</p> : null}

          <button
            type="submit"
            disabled={!tenantId}
            className="w-full rounded-2xl bg-violet-500 px-4 py-4 text-base font-semibold text-white transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
          >
            {tenantId ? 'Enviar chamado' : 'Aguardando tenant'}
          </button>
        </form>
      ) : null}
    </div>
  );
}
