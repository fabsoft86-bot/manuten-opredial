import { describe, expect, it } from 'vitest';

import { emptyDraft, resolveDraft, selectCategory } from './workOrderDraft';

/** Categoria hidráulica com as perguntas já respondidas. */
function answeredPlumbing() {
  const draft = selectCategory(emptyDraft, 'plumbing');
  return {
    ...draft,
    guided: { ...draft.guided, environment: 'Banheiro', item: 'Torneira', situation: 'Está vazando' },
  };
}

describe('rascunho da nova OS', () => {
  it('ao escolher a categoria, só a ação vem preenchida', () => {
    const { guided } = selectCategory(emptyDraft, 'plumbing');
    expect([guided.environment, guided.item, guided.situation]).toEqual(['', '', '']);
    expect(guided.action).toBe('Acionar encanador para reparar');
  });

  it('sem categoria, nada é preenchido sozinho', () => {
    expect(resolveDraft(emptyDraft, 'Prédio')).toEqual({ title: '', description: '', assignee: '' });
  });

  it('com categoria, preenche título, descrição e responsável', () => {
    const values = resolveDraft(answeredPlumbing(), 'Edifício Central');
    expect(values.title).toBe('Torneira: está vazando');
    expect(values.description).toContain('No local Edifício Central');
    expect(values.assignee).toBe('Encanador');
  });

  it('a sugestão acompanha a troca de categoria', () => {
    const draft = selectCategory(selectCategory(emptyDraft, 'plumbing'), 'electrical');
    expect(resolveDraft(draft, null).assignee).toBe('Eletricista');
    expect(draft.guided.item).toBe('');
  });

  it('o que o usuário editou não é sobrescrito, nem quando apagado', () => {
    const draft = {
      ...selectCategory(emptyDraft, 'plumbing'),
      assignee: 'Seu João',
      description: '',
    };
    const values = resolveDraft(selectCategory(draft, 'electrical'), null);
    expect(values.assignee).toBe('Seu João');
    expect(values.description).toBe('');
  });

  it('trocar de categoria limpa o checklist e mantém a observação', () => {
    const first = selectCategory(emptyDraft, 'plumbing');
    const draft = { ...first, guided: { ...first.guided, checklist: ['x'], notes: 'urgente' } };
    const next = selectCategory(draft, 'civil');
    expect(next.guided.checklist).toEqual([]);
    expect(next.guided.notes).toBe('urgente');
  });
});
