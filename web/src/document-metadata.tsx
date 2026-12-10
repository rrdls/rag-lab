import type { Chunk, ChunkConfig } from './ingest-preview';
import { pageLabel, type SearchFilters } from './lab';
import { SelectField } from './select-field';

export type Metadata = {
  source_id?: string;
  country?: 'BR' | 'PT';
  revision?: string;
  valid_from?: string;
  valid_to?: string;
};

const metadataLabels: Record<string, string> = {
  source_id: 'ID na fonte', country: 'País', revision: 'Revisão',
  valid_from: 'Válido desde', valid_to: 'Válido até',
  valid_from_day: 'Dia ordinal de início', valid_to_day: 'Dia ordinal de fim',
};
const strategyLabels: Record<string, string> = { structural: 'Estrutural', recursive: 'Recursivo', fixed: 'Fixo', semantic: 'Semântico' };
type MetadataRow = [string, string | number | null | undefined];

export function MetadataDetails({ metadata, fields = [] }: { metadata?: Metadata; fields?: MetadataRow[] }) {
  const rows = [...fields, ...Object.entries(metadata ?? {}).map(([key, value]): MetadataRow =>
    [metadataLabels[key] ?? key, value])].filter(([, value]) => value != null && value !== '');
  return rows.length ? <dl>{rows.map(([label, value]) => <div className="metadata-row" key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    : <p className="source-note">Sem metadados adicionais.</p>;
}

type ChunkMetadata = Chunk & {
  id?: string; document_id?: string; source?: string; number?: number; embedding_model?: string; has_original?: boolean;
};

export function ChunkMetadataDetails({ chunk, config }: { chunk: ChunkMetadata; config: ChunkConfig }) {
  const fields: MetadataRow[] = [
    ['ID do chunk', chunk.id], ['ID do documento', chunk.document_id],
    ['Número do trecho', chunk.number], ['Origem', chunk.source],
    ['Seção', chunk.section], ['Páginas', pageLabel(chunk.page, chunk.pages)],
    ['Bloco', chunk.block], ['Posição no bloco', chunk.offset],
    ['Estratégia', strategyLabels[config.strategy] ?? config.strategy],
    ['Tamanho configurado (caracteres)', config.size], ['Overlap (caracteres)', config.overlap],
    ['Limiar de similaridade', config.similarity], ['Modelo de embedding', chunk.embedding_model],
    ['Arquivo original', chunk.has_original == null ? undefined : chunk.has_original ? 'Disponível' : 'Indisponível'],
  ];
  return <MetadataDetails metadata={chunk.metadata} fields={fields}/>;
}

function CountryField({ value, onChange }: {value?: Metadata['country']; onChange: (value?: Metadata['country']) => void}) {
  return <SelectField label="País" disabled={false} value={value ?? 'any'} options={[
    ['any', 'Qualquer país'], ['BR', 'Brasil'], ['PT', 'Portugal'],
  ]} onChange={next => onChange(next === 'BR' || next === 'PT' ? next : undefined)}/>;
}

export function DocumentMetadataFields({ value, onChange, disabled }: {
  value: Metadata; onChange: (value: Metadata) => void; disabled: boolean;
}) {
  return <fieldset className="metadata-fields document-fields" disabled={disabled}>
    <label>ID na fonte<input className="field-control" maxLength={120} value={value.source_id ?? ''}
      placeholder="Opcional" onChange={event => onChange({...value, source_id: event.target.value.trimStart() || undefined})}/></label>
    <CountryField value={value.country} onChange={country => onChange({...value, country})}/>
    <label>Revisão<input className="field-control" maxLength={80} value={value.revision ?? ''}
      placeholder="Ex. v3" onChange={event => onChange({...value, revision: event.target.value.trimStart() || undefined})}/></label>
    <label>Válido desde<input type="date" className="field-control" value={value.valid_from ?? ''}
      onChange={event => onChange({...value, valid_from: event.target.value || undefined})}/></label>
    <label>Válido até<input type="date" className="field-control" min={value.valid_from} value={value.valid_to ?? ''}
      onChange={event => onChange({...value, valid_to: event.target.value || undefined})}/></label>
  </fieldset>;
}

export function SearchFilterFields({ value, onChange }: { value: SearchFilters; onChange: (value: SearchFilters) => void }) {
  return <div className="metadata-fields">
    <CountryField value={value.country ?? undefined} onChange={country => onChange({...value, country})}/>
    <label>Vigente em<input type="date" className="field-control" value={value.valid_on ?? ''}
      onChange={event => onChange({...value, valid_on: event.target.value || undefined})}/></label>
    <label>Revisão<input className="field-control" maxLength={80} value={value.revision ?? ''}
      placeholder="Qualquer revisão" onChange={event => onChange({...value, revision: event.target.value.trimStart() || undefined})}/></label>
  </div>;
}
