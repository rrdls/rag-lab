export const modes = ['lexical', 'semantic', 'hybrid'] as const;
export type Mode = typeof modes[number];
export const labels: Record<Mode, string> = {lexical: 'Lexical', semantic: 'Semântica', hybrid: 'Híbrida'};
export const metrics: Record<Mode, string> = {lexical: 'BM25', semantic: 'Cosseno', hybrid: 'RRF'};
export const DEFAULT_TOP_K = 12;
export const MAX_TOP_K = 50;
export type SearchFilters = {country?: 'BR' | 'PT' | null; revision?: string | null; valid_on?: string | null};

export function filtersLabel(filters?: SearchFilters) {
  return [filters?.country === 'BR' ? 'Brasil' : filters?.country === 'PT' ? 'Portugal' : null,
    filters?.revision, filters?.valid_on].filter(Boolean).join(' · ');
}

export type Hit = {
  id: string; rank: number; score: number; text: string; source: string;
  page?: number; pages?: number[]; section?: string; document_id?: string | null; has_original?: boolean;
  metadata?: import('./document-metadata').Metadata;
};
export type Retrieval = {
  query: string; version: string | null; mode: Mode; rankings: Record<Mode, Hit[]>;
  states: Record<Mode, 'ok' | 'unavailable'>; context: Hit[]; top_k?: number; filters?: SearchFilters;
};
export type Turn = {
  id: string; question: string; mode: Mode; query: string; answer: string;
  citations: string[]; sent?: string[]; retrieval: Retrieval | null; error: string | null; top_k?: number; filters?: SearchFilters;
  model?: string;
};
export type Chat = {id: string; title: string};
export type ChatModelCatalog = {default: string; current: boolean; models: {id: string; name: string}[]};

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch('/api' + path, init);
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(typeof result?.detail === 'string' ? result.detail : 'O laboratório não conseguiu concluir a operação.');
  }
  return response.json();
}

export function pageLabel(page?: number, pages?: number[]) {
  if (pages && pages.length > 1) return 'p. ' + pages.join(', ');
  return page ? 'p. ' + page : null;
}

export function sourceName(hit: Pick<Hit, 'source' | 'page' | 'pages' | 'section'>) {
  return [hit.source, pageLabel(hit.page, hit.pages), hit.section].filter(Boolean).join(' · ');
}
