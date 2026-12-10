import { useEffect, useState } from 'react';
import { ChunkMetadataDetails, MetadataDetails, type Metadata } from './document-metadata';
import { DoclingComparison, ParsedTable, type DoclingExtraction, type DoclingOptions } from './docling-comparison';
import { pageLabel } from './lab';

export type ChunkConfig = { strategy: string; size?: number; overlap?: number; similarity?: number };
export type Processing = { clean: boolean; pdf_parser: 'plain' | 'layout' | 'docling'; docling?: DoclingOptions };
export type Chunk = { text: string; page?: number; pages?: number[]; section?: string; offset?: number; metadata?: Metadata; block?: number };
type Block = Chunk & {id: number; kind: string; rows?: string[][]};
export type Preview = {
  id: string; name: string; config: ChunkConfig; chunks: Chunk[]; metadata: Metadata;
  docling?: DoclingExtraction;
  blocks: Block[]; extracted: Chunk[]; removed_margins: string[];
  semantic_boundaries: {block: number; offset: number; score: number; cut: boolean; reason?: string}[];
};

const views = ['Original', 'Extraído', 'Preparado', 'Blocos', 'Chunks', 'Metadados'] as const;

function Original({ file }: {file: File}) {
  const [content, setContent] = useState('');
  const isPdf = /\.pdf$/i.test(file.name);
  useEffect(() => {
    if (isPdf) {
      const url = URL.createObjectURL(new Blob([file], {type: 'application/pdf'}));
      setContent(url);
      return () => URL.revokeObjectURL(url);
    }
    let active = true;
    void file.text().then(text => { if (active) setContent(text); });
    return () => { active = false; };
  }, [file, isPdf]);
  return isPdf && content
    ? <iframe className="original-pdf" title="PDF original" src={content}/>
    : <pre className="inspect-text">{content}</pre>;
}

export function IngestPreview({ preview, file, busy, publish }: {
  preview: Preview; file: File; busy: boolean; publish: () => void;
}) {
  const [view, setView] = useState<typeof views[number] | 'Comparar extrações'>(preview.chunks.length ? 'Chunks' : 'Comparar extrações');
  const availableViews = preview.docling ? [...views, 'Comparar extrações' as const] : views;
  return <section className="panel preview">
    <header><div><h2>Prévia · {preview.chunks.length} trechos</h2>
      <p>Confira os dados que serão publicados.</p></div>
      <button className="primary" disabled={busy || !preview.chunks.length} onClick={publish}>Publicar</button></header>
    {!preview.chunks.length && <p className="notice">Nenhum trecho extraído. Compare com uma extração usando OCR.</p>}
    {preview.docling?.status === 'partial_success' && <p className="notice">O Docling retornou uma extração parcial. Confira as páginas antes de publicar.</p>}
    <nav className="base-tabs preview-tabs" aria-label="Etapas da prévia">
      {availableViews.map(name => <button type="button" key={name} className={view === name ? 'current' : ''}
        aria-pressed={view === name} onClick={() => setView(name)}>{name}</button>)}
    </nav>
    {preview.docling && <div hidden={view !== 'Comparar extrações'}>
      <DoclingComparison previewId={preview.id} baseline={preview.docling}/>
    </div>}
    {view === 'Original' && <Original file={file}/>}
    {view === 'Extraído' && (preview.docling ? <pre className="inspect-text">{preview.docling.markdown || 'Nenhum texto extraído.'}</pre> : preview.extracted.map(({text, page}, index) => <details key={index} open={index === 0}>
      <summary>{page ? 'Página ' + page : 'Texto extraído'}</summary><pre className="inspect-text">{text}</pre></details>))}
    {view === 'Preparado' && <>
      {preview.removed_margins.length > 0 && <p className="notice">
        {preview.docling ? 'Cabeçalhos e rodapés foram removidos antes do chunking.' : 'Linhas de margem removidas: ' + preview.removed_margins.join(' · ')}
      </p>}
      <pre className="inspect-text">{preview.blocks.map(block => block.text).join('\n\n')}</pre>
    </>}
    {view === 'Blocos' && preview.blocks.map(block => <details key={block.id} open={block.id === 1 || block.kind === 'table'}>
      <summary>{block.kind === 'table' ? 'Tabela' : block.section ?? 'Texto'} · bloco {block.id}{block.page ? ' · p. ' + block.page : ''}</summary>
      {block.rows?.length ? <ParsedTable rows={block.rows}/> : <p className="verbatim">{block.text}</p>}
    </details>)}
    {view === 'Chunks' && <>
      {preview.config.strategy === 'semantic' && <details open><summary>Fronteiras semânticas</summary>
        {preview.semantic_boundaries.length ? <div className="table-scroll"><table className="preview-table">
          <thead><tr><th>Bloco ou seção</th><th>Posição</th><th>Cosseno</th><th>Decisão</th></tr></thead>
          <tbody>{preview.semantic_boundaries.map(item => <tr key={item.block + ':' + item.offset}>
            <td>{preview.blocks[item.block - 1]?.section ?? item.block}</td><td>{item.offset}</td><td>{item.score.toFixed(3)}</td>
            <td>{item.reason === 'size' ? 'Corte por tamanho' : item.cut ? 'Corte por similaridade' : 'Mantido'}</td>
          </tr>)}</tbody>
        </table></div> : <p>O conteúdo não tem unidades vizinhas suficientes para comparar.</p>}
      </details>}
      {preview.chunks.map((chunk, index) => <details key={index} open={index === 0}>
        <summary>{['Trecho ' + (index + 1), chunk.text.length + ' caracteres', pageLabel(chunk.page, chunk.pages), chunk.section].filter(Boolean).join(' · ')}</summary>
        <p className="verbatim">{chunk.text}</p>{chunk.offset != null && <small>Posição no bloco: {chunk.offset}</small>}
      </details>)}
    </>}
    {view === 'Metadados' && <>
      <h3>Metadados do documento</h3><MetadataDetails metadata={preview.metadata}/>
      {preview.chunks.map((chunk, index) => <details key={index}>
        <summary>Trecho {index + 1}</summary>
        <ChunkMetadataDetails chunk={{...chunk, number: index + 1, source: preview.name}} config={preview.config}/>
      </details>)}
    </>}
  </section>;
}
