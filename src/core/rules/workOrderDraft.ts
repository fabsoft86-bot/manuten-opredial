/**
 * Estado do formulário de nova OS e o que é calculado a partir dele.
 * Regra: título, descrição e responsável são automáticos até o usuário editar.
 */
import {
  getGuidedOptions,
  getRoutingSuggestion,
  type MaintenanceCategory,
} from '../catalog/maintenance';
import { generateDescription, suggestTitle, type GuidedAnswers } from './generateDescription';

export interface WorkOrderDraft {
  category: MaintenanceCategory | null;
  guided: GuidedAnswers;
  /** `null` = automático; texto (mesmo vazio) = editado pelo usuário. */
  title: string | null;
  description: string | null;
  assignee: string | null;
  dueDate: string;
}

const emptyAnswers: GuidedAnswers = {
  environment: '',
  item: '',
  situation: '',
  action: '',
  checklist: [],
  notes: '',
};

export const emptyDraft: WorkOrderDraft = {
  category: null,
  guided: emptyAnswers,
  title: null,
  description: null,
  assignee: null,
  dueDate: '',
};

/**
 * Troca a categoria: limpa as respostas e o checklist. Onde, item e situação são
 * escolhidos pelo usuário; a ação recomendada já vem com a 1ª opção.
 */
export function selectCategory(
  draft: WorkOrderDraft,
  category: MaintenanceCategory | null,
): WorkOrderDraft {
  if (!category) {
    return { ...draft, category: null, guided: { ...emptyAnswers, notes: draft.guided.notes } };
  }

  const options = getGuidedOptions(category);
  return {
    ...draft,
    category,
    guided: {
      environment: '',
      item: '',
      situation: '',
      action: options.action[0],
      checklist: [],
      notes: draft.guided.notes,
    },
  };
}

/** Valores que aparecem na tela e são gravados na ordem. */
export function resolveDraft(draft: WorkOrderDraft, location: string | null) {
  const { category, guided } = draft;

  return {
    title: draft.title ?? (category ? suggestTitle(guided.item, guided.situation) : ''),
    description:
      draft.description ?? (category ? generateDescription({ ...guided, location }) : ''),
    assignee: draft.assignee ?? (category ? getRoutingSuggestion(category) : ''),
  };
}
