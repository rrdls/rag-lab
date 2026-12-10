import { useEffect, useState } from 'react';
import { api } from './lab';
import { MetadataDetails, type Metadata } from './document-metadata';
import { OriginalDownload } from './original-download';
import type { ChunkConfig, Processing } from './ingest-preview';

export type DocumentEntry = {
  id: string; name: string; count: number; config: ChunkConfig;
  original_preview?: string | null; metadata?: Metadata; processing?: Processing; sha256?: string | null;
};
type Snapshot = {
  id: string; model: string; created_at?: string | null; documents: DocumentEntry[];
  purged?: boolean;
  event?: {action: string; before: DocumentEntry | null; after: DocumentEntry | null} | null;
};
const actions: Record<string, string> = {added: 'Documento adicionado', updated: 'Documento atualizado',
  archived: 'Documento retirado', cleared: 'Base limpa'};

function VersionDocument({ title, document }: {title: string; document: DocumentEntry | null}) {
  return <section><h4>{title}</h4>
    {document ? <>
      <p>{document.name} · {document.count} trechos</p>
      {document.sha256 && <code className="break" title={document.sha256}>SHA-256 {document.sha256}</code>}
      <p>Corte {document.config.strategy}{document.processing?.pdf_parser === 'layout' ? ' · parsing de layout' : ''}</p>
      <MetadataDetails metadata={document.metadata}/>
    </> : <p>Sem registros para este documento.</p>}
  </section>;
}

export function VersionHistory({ active }: { active?: string }) {
  const [versions, setVersions] = useState<Snapshot[]>();
  const [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    void api<Snapshot[]>('/base/versions').then(items => { if (alive) setVersions(items); })
      .catch((err: Error) => { if (alive) setError(err.message); });
    return () => { alive = false; };
  }, [active]);
  return <section className="panel version-history">
    <h2>Versões da base</h2>
    {error && <p className="feedback" role="alert">{error}</p>}
    {!error && !versions && <p>Carregando versões…</p>}
    {versions?.length === 0 && <p>Publique um documento para criar a primeira versão.</p>}
    {versions?.map(snapshot => <details key={snapshot.id} open={snapshot.id === active}>
      <summary>{snapshot.id === active ? 'Ativa · ' : ''}{snapshot.event ? actions[snapshot.event.action] : 'Publicação anterior'}
        {' · '}{snapshot.documents.length} documentos · {snapshot.documents.reduce((sum, item) => sum + item.count, 0)} trechos</summary>
      <p><code className="break">{snapshot.id}</code>{snapshot.created_at && ' · ' + snapshot.created_at + ' UTC'}</p>
      {snapshot.purged && <p className="source-note">Índices removidos do Qdrant.</p>}
      {snapshot.event && snapshot.event.action !== 'cleared' && <div className="version-diff">
        <VersionDocument title="Antes" document={snapshot.event.before}/>
        <VersionDocument title="Depois" document={snapshot.event.after}/>
      </div>}
      {snapshot.documents.some(document => document.original_preview) && <details>
        <summary>Originais desta versão</summary>
        {snapshot.documents.map(document => document.original_preview && <div className="document-actions" key={document.id}>
          <span>{document.name}</span><OriginalDownload collection={snapshot.id} documentId={document.id}/>
        </div>)}
      </details>}
    </details>)}
  </section>;
}
