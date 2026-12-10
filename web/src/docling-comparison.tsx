import { useState } from 'react';
import { api } from './lab';
import { SelectField } from './select-field';

export type DoclingOptions = { tables: boolean; table_mode: 'fast' | 'accurate'; ocr: boolean };
export const DOCLING_DEFAULTS: DoclingOptions = {tables: true, table_mode: 'accurate', ocr: false};
type ParsedPage = {page: number; markdown: string; tables: string[][][]};
export type DoclingExtraction = {
  options: DoclingOptions;
  status: 'success' | 'partial_success';
  seconds: number;
  markdown: string;
  pages: ParsedPage[];
};

export function DoclingFields({ options, disabled, onChange }: {
  options: DoclingOptions; disabled: boolean; onChange: (options: DoclingOptions) => void;
}) {
  return <fieldset className="docling-controls" disabled={disabled}>
    <legend>Opções do Docling</legend>
    <label className="clean-option"><input type="checkbox" checked={options.tables}
      onChange={event => onChange({...options, tables: event.target.checked})}/> Reconhecer tabelas</label>
    {options.tables && <SelectField label="Modo de tabela" value={options.table_mode} disabled={disabled}
      options={[[ 'fast', 'Rápido' ], [ 'accurate', 'Preciso' ]]}
      onChange={value => onChange({...options, table_mode: value === 'fast' ? 'fast' : 'accurate'})}/>}
    <label className="clean-option"><input type="checkbox" checked={options.ocr}
      onChange={event => onChange({...options, ocr: event.target.checked})}/> OCR</label>
  </fieldset>;
}

export function ParsedTable({ rows }: { rows: string[][] }) {
  if (!rows.length) return null;
  return <div className="table-scroll"><table className="preview-table">
    <thead><tr>{rows[0].map((cell, index) => <th scope="col" key={index}>{cell}</th>)}</tr></thead>
    <tbody>{rows.slice(1).map((row, index) => <tr key={index}>{row.map((cell, column) => <td key={column}>{cell}</td>)}</tr>)}</tbody>
  </table></div>;
}

const changes: [keyof DoclingOptions, string][] = [
  ['tables', 'Alternar reconhecimento de tabelas'],
  ['table_mode', 'Alternar Rápido e Preciso'],
  ['ocr', 'Alternar OCR'],
];

function variant(options: DoclingOptions, change: keyof DoclingOptions): DoclingOptions {
  if (change === 'tables') return {...options, tables: !options.tables};
  if (change === 'ocr') return {...options, ocr: !options.ocr};
  return {...options, table_mode: options.table_mode === 'fast' ? 'accurate' : 'fast'};
}

function ExtractionPanel({ title, extraction, page }: {title: string; extraction: DoclingExtraction; page: number}) {
  const content = extraction.pages.find(value => value.page === page);
  const options = extraction.options;
  const seconds = extraction.seconds.toLocaleString('pt-BR', {maximumFractionDigits: 2});
  return <section className="extraction-panel">
    <header><h3>{title}</h3><span className="tag">{seconds} s · PDF inteiro</span></header>
    <p>{options.tables ? 'Tabelas ligadas · ' + (options.table_mode === 'fast' ? 'Rápido' : 'Preciso') : 'Tabelas desligadas'}
      {' · OCR ' + (options.ocr ? 'ligado' : 'desligado')}</p>
    {extraction.status === 'partial_success' && <p className="notice">Extração parcial.</p>}
    <h4>{content?.tables.length ? 'Tabelas reconstruídas · ' + content.tables.length : 'Nenhuma tabela reconstruída nesta página'}</h4>
    {content?.tables.map((rows, index) => <ParsedTable key={index} rows={rows}/>)}
    <h4>Markdown da página</h4>
    {content?.markdown ? <pre className="inspect-text">{content.markdown}</pre> : <p>Nenhum texto extraído nesta página.</p>}
  </section>;
}

export function DoclingComparison({ previewId, baseline }: {previewId: string; baseline: DoclingExtraction}) {
  const [change, setChange] = useState<keyof DoclingOptions>('tables');
  const [page, setPage] = useState(String(baseline.pages.find(value => value.tables.length)?.page ?? baseline.pages[0]?.page ?? 1));
  const [result, setResult] = useState<DoclingExtraction>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pages = [...new Set([...baseline.pages, ...(result?.pages ?? [])].map(value => value.page))].sort((a, b) => a - b);

  async function run() {
    setBusy(true); setError(''); setResult(undefined);
    try {
      const response = await api<DoclingExtraction>('/previews/' + previewId + '/compare-docling', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(variant(baseline.options, change)),
      });
      setResult(response);
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  return <div className="docling-comparison">
    <div className="docling-comparison-controls">
      <SelectField label="Página" value={page} disabled={busy || !pages.length}
        options={pages.map(number => [String(number), 'Página ' + number])} onChange={setPage}/>
      <SelectField label="Opção a comparar" value={change} disabled={busy}
        options={changes.filter(([key]) => key !== 'table_mode' || baseline.options.tables)}
        onChange={value => { setChange(value as keyof DoclingOptions); setResult(undefined); setError(''); }}/>
      <button className="primary" type="button" disabled={busy} onClick={() => void run()}>
        {busy ? 'Comparando…' : 'Executar comparação'}
      </button>
    </div>
    {error && <p className="feedback" role="alert">{error}</p>}
    {busy && <p className="loading" role="status">Processando o mesmo PDF com a opção alterada…</p>}
    <div className="extraction-grid">
      <ExtractionPanel title="Extração de referência" extraction={baseline} page={Number(page)}/>
      {result && <ExtractionPanel title="Extração alternativa" extraction={result} page={Number(page)}/>}
    </div>
  </div>;
}
