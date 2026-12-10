import { ChevronRight, FileText, UploadCloud } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from './lab';
import { OriginalDownload } from './original-download';
import { Modal } from './modal';
import { ChunkMetadataDetails, DocumentMetadataFields, type Metadata } from './document-metadata';
import { IngestPreview, type Chunk, type ChunkConfig, type Preview, type Processing } from './ingest-preview';
import { SelectField } from './select-field';
import { VersionHistory, type DocumentEntry } from './version-history';
import { DoclingFields, DOCLING_DEFAULTS } from './docling-comparison';

type FormConfig = Required<ChunkConfig>;
type RecordMeta = Chunk & {id: string; source: string; document_id: string; number: number; embedding_model: string; config: ChunkConfig; has_original?: boolean};
type RecordDetail = RecordMeta & {vectors: {dense: number[]; lexical?: {indices: number[]; values: number[]}}};
type Catalog = {id: string; dimension: number; model: string; documents: DocumentEntry[]};
type RecordPage = {items: RecordMeta[]; cursor: string | null};
const strategies: Record<string, string> = {structural: 'Estrutural', recursive: 'Recursivo', fixed: 'Fixo', semantic: 'Semântico'};

export function KnowledgeBase() {
  const [tab, setTab] = useState<'documents' | 'ingest' | 'records' | 'versions'>('documents');
  const [base, setBase] = useState<Catalog | null>(null);
  const [health, setHealth] = useState<string>();
  const [file, setFile] = useState<File>();
  const [config, setConfig] = useState<FormConfig>({strategy: 'structural', size: 800, overlap: 100, similarity: 0.55});
  const [metadata, setMetadata] = useState<Metadata>({});
  const [processing, setProcessing] = useState<Pick<Processing, 'clean' | 'docling'>>({clean: false});
  const [preview, setPreview] = useState<Preview>();
  const [document, setDocument] = useState('');
  const [records, setRecords] = useState<RecordPage>();
  const [record, setRecord] = useState<RecordDetail>();
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DocumentEntry | 'all' | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const isStructural = config.strategy === 'structural';
  const isSemantic = config.strategy === 'semantic';
  const isPdf = !!file && /\.pdf$/i.test(file.name);
  const supportsStructural = !file || /\.(md|pdf)$/i.test(file.name);

  async function refresh() {
    const [catalog, info] = await Promise.all([api<Catalog | null>('/base'), api<{qdrant: string}>('/health')]);
    setBase(catalog); setHealth(info.qdrant);
  }
  useEffect(() => { void refresh().catch((err: Error) => setError(err.message)); }, []);

  function changeConfig(next: FormConfig) { setConfig(next); setPreview(undefined); setStatus(''); }

  async function prepare(event: FormEvent) {
    event.preventDefault();
    if (!file || busy) return;
    setError(''); setStatus(''); setPreview(undefined); setBusy(true);
    const data = new FormData();
    data.set('file', file);
    data.set('strategy', config.strategy);
    data.set('metadata', JSON.stringify(metadata));
    data.set('clean', String(processing.clean));
    if (isPdf) data.set('docling_options', JSON.stringify(processing.docling ?? DOCLING_DEFAULTS));
    if (isSemantic) data.set('similarity', String(config.similarity));
    if (!isStructural && !isSemantic) {
      data.set('size', String(config.size));
      data.set('overlap', String(config.overlap));
    }
    try { setPreview(await api<Preview>('/previews', {method: 'POST', body: data})); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  async function publish() {
    if (!preview || busy) return;
    setBusy(true); setError(''); setStatus('Indexando nos dois índices…');
    try {
      const result = await api<{action: string}>('/previews/' + preview.id + '/publish', {method: 'POST'});
      setPreview(undefined); setFile(undefined); setMetadata({});
      setRecords(undefined); setDocument(''); setRecord(undefined);
      await refresh();
      setStatus(result.action === 'unchanged' ? 'Documento e configuração já publicados. Nenhuma versão foi criada.'
        : 'Nova versão publicada nos índices lexical e semântico.');
      setTab('documents');
    } catch (err) { setStatus(''); setError((err as Error).message); }
    finally { setBusy(false); }
  }

  async function reindex(item: DocumentEntry) {
    if (!base || busy) return;
    setBusy(true); setError(''); setStatus('');
    try {
      const response = await fetch('/api/base/' + base.id + '/documents/' + item.id + '/original');
      if (!response.ok) throw new Error('O arquivo original está indisponível. Faça um novo upload.');
      setFile(new File([await response.blob()], item.name));
      setConfig({strategy: item.config.strategy === 'structural' && !/\.(md|pdf)$/i.test(item.name) ? 'recursive' : item.config.strategy,
        size: item.config.size ?? 800, overlap: item.config.overlap ?? 100, similarity: item.config.similarity ?? 0.55});
      setMetadata(item.metadata ?? {});
      setProcessing({clean: item.processing?.clean ?? false, docling: item.processing?.docling});
      setPreview(undefined); setTab('ingest');
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  async function removeFromBase() {
    if (!base || busy || !deleteTarget) return;
    setBusy(true); setDeleteError(''); setError(''); setStatus('');
    try {
      if (deleteTarget === 'all') {
        const result = await api<{deleted_collections: number; pending_collections: number}>('/base/' + base.id, {method: 'DELETE'});
        setStatus(result.pending_collections
          ? 'A busca foi esvaziada. Algumas coleções ficaram pendentes no Qdrant. Use Limpar base novamente para concluir.'
          : 'Base limpa. ' + result.deleted_collections + ' coleções removidas do Qdrant.');
      } else {
        await api('/base/' + base.id + '/documents/' + deleteTarget.id, {method: 'DELETE'});
        setStatus('Documento retirado da base ativa.');
      }
      setRecords(undefined); setDocument(''); setRecord(undefined);
      await refresh();
      setDeleteTarget(null);
    } catch (err) { setDeleteError((err as Error).message); }
    finally { setBusy(false); }
  }

  async function openDocument(id: string, cursor?: string) {
    if (!base || !id) return;
    setTab('records'); setDocument(id); setRecord(undefined); setError(''); setBusy(true);
    if (!cursor) setRecords(undefined);
    try {
      const query = new URLSearchParams({document_id: id});
      if (cursor) query.set('cursor', cursor);
      const next = await api<RecordPage>('/base/' + base.id + '/records?' + query);
      setRecords(current => ({items: [...(cursor ? current?.items ?? [] : []), ...next.items].sort((a, b) => a.number - b.number), cursor: next.cursor}));
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  async function openRecord(id: string) {
    if (!base) return;
    setError(''); setBusy(true);
    try { setRecord(await api<RecordDetail>('/base/' + base.id + '/records/' + id)); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  return <section className="knowledge">
    <div className="page-heading"><div><h1>Base de conhecimento</h1><p>Prepare documentos e inspecione o que ficou indexado.</p></div>
      {tab !== 'ingest' && <div className="document-actions">
        {base && <button type="button" className="secondary clear-base" disabled={busy}
          onClick={() => { setDeleteError(''); setDeleteTarget('all'); }}>Limpar base</button>}
        <button className="primary" disabled={busy} onClick={() => { setTab('ingest'); setStatus(''); }}><UploadCloud size={17}/> Adicionar documento</button>
      </div>}
    </div>
    <nav className="base-tabs" aria-label="Base de conhecimento">
      <button disabled={busy} className={tab === 'documents' ? 'current' : ''} onClick={() => setTab('documents')}>Documentos</button>
      <button disabled={busy} className={tab === 'ingest' ? 'current' : ''} onClick={() => setTab('ingest')}>Ingestão</button>
      <button disabled={busy} className={tab === 'records' ? 'current' : ''} onClick={() => {
        if (base?.documents.length && !records) void openDocument(base.documents[0].id);
        else setTab('records');
      }}>Registros</button>
      <button disabled={busy} className={tab === 'versions' ? 'current' : ''} onClick={() => setTab('versions')}>Versões da base</button>
    </nav>
    {error && <p className="feedback" role="alert">{error}</p>}
    {status && <p className="notice" role="status">{status}</p>}
    {tab === 'documents' && <>
      <div className="base-index">
        <div><strong>Lexical</strong><span>BM25 · {health === 'unavailable' ? 'indisponível' : base?.documents.length ? 'indexado' : 'vazio'}</span></div>
        <div><strong>Semântico</strong><span>{health === 'unavailable' ? 'indisponível' : base?.documents.length ? base.dimension + ' dimensões · indexado' : 'vazio'}</span></div>
        <div><strong>Híbrido</strong><span>Fusão dos rankings por RRF</span></div>
      </div>
      <div className="panel document-list"><h2>Documentos{base ? ' · ' + base.documents.length : ''}</h2>
        {!base?.documents.length && <p>Nenhum documento publicado. Adicione um arquivo para começar.</p>}
        {base?.documents.map(item => <div className="document-row" key={item.id}>
          <button className="document-open" disabled={busy} onClick={() => void openDocument(item.id)}>
            <FileText size={19}/><span><strong>{item.name}</strong><small>{item.count} trechos · {strategies[item.config.strategy]}</small></span><ChevronRight size={17}/>
          </button>
          <div className="document-actions">
            {item.original_preview && <><OriginalDownload collection={base.id} documentId={item.id}/>
              <button type="button" className="secondary" disabled={busy} onClick={() => void reindex(item)}>Reindexar</button></>}
            <button type="button" className="secondary" disabled={busy} onClick={() => { setDeleteError(''); setDeleteTarget(item); }}>Retirar da base</button>
          </div>
        </div>)}
      </div>
    </>}
    {tab === 'ingest' && <>
      <form className="panel" onSubmit={prepare}>
        <h2>Configurar ingestão</h2>
        <div className="upload">
          <div className="upload-info">
            <span className="upload-icon"><FileText size={20} aria-hidden/></span>
            <div><strong>{file?.name ?? 'Arquivo para ingestão'}</strong><small id="accepted-files">PDF, Markdown ou TXT · até 10 MB</small></div>
          </div>
          <button className="secondary" type="button" disabled={busy} aria-describedby="accepted-files"
            onClick={() => fileInput.current?.click()}>
            <UploadCloud size={16} aria-hidden/>{file ? 'Trocar arquivo' : 'Selecionar arquivo'}
          </button>
          <input ref={fileInput} type="file" hidden accept=".pdf,.md,.txt" disabled={busy} onChange={event => {
            const nextFile = event.target.files?.[0];
            setFile(nextFile);
            if (nextFile && !/\.(md|pdf)$/i.test(nextFile.name) && isStructural) {
              setConfig({...config, strategy: 'recursive'});
            }
            setPreview(undefined); setStatus('');
          }}/>
        </div>
        <div className="fields">
          <SelectField label="Estratégia" disabled={busy} value={config.strategy}
            options={Object.entries(strategies).filter(([strategy]) => supportsStructural || strategy !== 'structural')}
            onChange={strategy => changeConfig({...config, strategy})}/>
          {!isStructural && !isSemantic && <>
            <label>Tamanho (caracteres)<input className="field-control" type="number" required min={100} max={4000} value={config.size} disabled={busy}
              onChange={event => changeConfig({...config, size: event.target.valueAsNumber || 0})}/></label>
            <label>Overlap (caracteres)<input className="field-control" type="number" required min={0} max={1000} value={config.overlap} disabled={busy}
              onChange={event => changeConfig({...config, overlap: event.target.valueAsNumber || 0})}/></label>
          </>}
          {isSemantic && <label>Limiar de similaridade<input className="field-control" type="number" required min={0} max={1} step={0.01}
            value={config.similarity} disabled={busy} onChange={event => changeConfig({...config, similarity: event.target.valueAsNumber || 0})}/></label>}
        </div>
        {isPdf && <DoclingFields options={processing.docling ?? DOCLING_DEFAULTS} disabled={busy}
          onChange={docling => { setProcessing({...processing, docling}); setPreview(undefined); }}/>}
        <label className="clean-option"><input type="checkbox" checked={processing.clean} disabled={busy}
          onChange={event => { setProcessing({...processing, clean: event.target.checked}); setPreview(undefined); }}/> Normalizar espaços</label>
        <details className="metadata-editor"><summary>Metadados do documento</summary>
          <DocumentMetadataFields value={metadata} disabled={busy} onChange={next => { setMetadata(next); setPreview(undefined); }}/>
        </details>
        <button type="submit" className="primary" disabled={busy || !file}>{busy && !preview ? 'Preparando…' : 'Gerar prévia'}</button>
      </form>
      {preview && file && <IngestPreview key={preview.id} preview={preview} file={file} busy={busy} publish={() => void publish()}/>}
    </>}
    {tab === 'versions' && <VersionHistory active={base?.id}/>}
    {tab === 'records' && <div className="record-layout">
      <div className="panel">
        <h2>Trechos indexados</h2>
        {base ? <SelectField label="Documento" value={document} disabled={busy} placeholder="Selecione um documento"
          options={base.documents.map(item => [item.id, item.name])} onChange={id => void openDocument(id)}/>
          : <p>Publique um documento para inspecionar seus registros.</p>}
        <div className="record-list">{records?.items.map(item => <button type="button" key={item.id} disabled={busy}
          aria-pressed={record?.id === item.id} onClick={() => void openRecord(item.id)}>
          <strong>Trecho {item.number}</strong><span>{item.text}</span>
        </button>)}</div>
        {records?.cursor && <button className="secondary" disabled={busy} onClick={() => void openDocument(document, records.cursor!)}>Carregar mais</button>}
      </div>
      <div className="panel"><h2>Registro no Qdrant</h2>
        {!record ? <p>Selecione um trecho para abrir seus dados.</p> : <>
          <p className="verbatim">{record.text}</p>
          {base?.documents.some(item => item.id === record.document_id && item.original_preview)
            ? <OriginalDownload collection={base.id} documentId={record.document_id}/>
            : <p><small>Reenvie o documento para disponibilizar o arquivo original.</small></p>}
          <details open><summary>Metadados do trecho</summary><ChunkMetadataDetails chunk={record} config={record.config}/></details>
          <details><summary>Vetor semântico · {record.vectors.dense.length} dimensões</summary><pre>{JSON.stringify(record.vectors.dense)}</pre></details>
          <details><summary>Vetor lexical · {record.vectors.lexical?.indices.length ?? 0} posições</summary><pre>{JSON.stringify(record.vectors.lexical ?? null, null, 2)}</pre></details>
        </>}
      </div>
    </div>}
    {deleteTarget && <Modal title={deleteTarget === 'all' ? 'Limpar base' : 'Retirar documento'}
      close={() => { if (!busy) setDeleteTarget(null); }}>
      {deleteTarget === 'all' ? <p>Remover todos os índices lexicais e vetoriais do laboratório, incluindo os de versões anteriores? Os chats e arquivos originais serão preservados.</p>
        : <p>Retirar <strong>{deleteTarget.name}</strong> da busca ativa? O original e as versões anteriores serão preservados.</p>}
      {deleteError && <p className="feedback" role="alert">{deleteError}</p>}
      <div className="dialog-actions">
        <button type="button" className="secondary" disabled={busy} onClick={() => setDeleteTarget(null)}>Cancelar</button>
        <button type="button" className="danger-button" disabled={busy} onClick={() => void removeFromBase()}>
          {busy ? 'Processando…' : deleteTarget === 'all' ? 'Confirmar limpeza' : 'Confirmar retirada'}
        </button>
      </div>
    </Modal>}
  </section>;
}
