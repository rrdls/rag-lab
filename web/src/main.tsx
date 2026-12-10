import { ArrowUp, BookOpen, ChartNoAxesColumnIncreasing, Database, MessageSquare, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ChatModelPicker } from './chat-model-picker';
import { KnowledgeBase } from './knowledge';
import { Modal } from './modal';
import { OriginalDownload } from './original-download';
import { MetadataDetails, SearchFilterFields } from './document-metadata';
import { api, DEFAULT_TOP_K, MAX_TOP_K, filtersLabel, labels, metrics, modes, sourceName, type Chat, type Hit, type Mode, type SearchFilters, type Turn } from './lab';
import './styles.css';

function Rankings({ turn, close, openSource }: { turn: Turn; close: () => void; openSource: (hit: Hit) => void }) {
  const [tab, setTab] = useState(turn.mode);
  const retrieval = turn.retrieval!;
  const sent = new Set(turn.sent ?? (turn.error ? [] : retrieval.context.map(hit => hit.id)));
  return <Modal title="Rankings da recuperação" close={close} wide>
    <div className="comparison-query">
      <span>Consulta executada · Top‑K {retrieval.top_k ?? DEFAULT_TOP_K}</span><p>{retrieval.query}</p>
      {filtersLabel(retrieval.filters) && <span>Filtros aplicados · {filtersLabel(retrieval.filters)}</span>}
    </div>
    <div className="ranking-tabs" aria-label="Ranking em exibição">
      {modes.map(mode => <button type="button" className={tab === mode ? 'selected' : ''} key={mode}
        onClick={() => setTab(mode)} aria-pressed={tab === mode}>{labels[mode]}</button>)}
    </div>
    <div className="rankings">
      {modes.map(mode => <section key={mode} className={'ranking ' + (mode === turn.mode ? 'active ' : '') + (mode === tab ? 'mobile-active' : '')}>
        <header><div><h3>{labels[mode]}</h3><span>{metrics[mode]}</span></div>
          {mode === turn.mode && <span className="tag">Modo escolhido</span>}</header>
        {retrieval.states[mode] === 'unavailable' && <p className="feedback">Busca indisponível.</p>}
        {retrieval.states[mode] === 'ok' && retrieval.rankings[mode].length === 0 && <p className="feedback">Nenhum trecho encontrado.</p>}
        {retrieval.rankings[mode].map(hit => <article key={hit.id} className={turn.citations.includes(hit.id) ? 'cited-hit' : ''}>
          <div className="rank-head"><b>{hit.rank}º</b><button className="text-link" title={sourceName(hit)} onClick={() => openSource(hit)}>{hit.section || hit.source}</button>
          <code>{hit.score.toLocaleString('pt-BR', {maximumFractionDigits: 6})}</code></div>
          <p>{hit.text}</p><code title={hit.id}>{hit.id.slice(0, 8)}</code>
          <div className="badges">
            {sent.has(hit.id) && <span className="tag">Enviado ao modelo</span>}
            {turn.citations.includes(hit.id) && <span className="tag cited">Citado</span>}
          </div>
        </article>)}
      </section>)}
    </div>
  </Modal>;
}

function App() {
  const [page, setPage] = useState(location.hash === '#base' ? 'base' : 'chat');
  const [chats, setChats] = useState<Chat[]>([]);
  const [chatId, setChatId] = useState<string>(() => crypto.randomUUID());
  const [turns, setTurns] = useState<Turn[]>([]);
  const [mode, setMode] = useState<Mode>('hybrid');
  const [chatModel, setChatModel] = useState('');
  const [filters, setFilters] = useState<SearchFilters>({});
  const [topKInput, setTopKInput] = useState(String(DEFAULT_TOP_K));
  const topK = Number(topKInput);
  const topKValid = Number.isInteger(topK) && topK >= 1 && topK <= MAX_TOP_K;
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [loadingChat, setLoadingChat] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Chat | 'all' | null>(null);
  const [deletingChat, setDeletingChat] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [rankings, setRankings] = useState<Turn | null>(null);
  const [source, setSource] = useState<{hit: Hit; version?: string | null} | null>(null);
  const end = useRef<HTMLDivElement>(null);

  const refresh = () => api<Chat[]>('/chats').then(setChats).catch(err => setError(err.message));
  useEffect(() => { void refresh(); }, []);
  useEffect(() => {
    const syncPage = () => setPage(location.hash === '#base' ? 'base' : 'chat');
    window.addEventListener('hashchange', syncPage);
    return () => window.removeEventListener('hashchange', syncPage);
  }, []);
  useEffect(() => { end.current?.scrollIntoView({block: 'end'}); }, [turns, pending]);

  function go(next: 'base' | 'chat') { location.hash = next; setPage(next); }
  function resetConversation() {
    setChatId(crypto.randomUUID()); setTurns([]); setDraft(''); setError('');
  }
  function newChat() {
    resetConversation(); go('chat');
  }
  async function load(id: string) {
    setLoadingChat(true);
    try {
      const result = await api<Chat & {turns: Turn[]}>('/chats/' + id);
      setChatId(id); setTurns(result.turns); setDraft(''); setError(''); go('chat');
    } catch (err) { setError((err as Error).message); }
    finally { setLoadingChat(false); }
  }
  async function removeConversation() {
    if (!deleteTarget || deletingChat) return;
    setDeletingChat(true); setDeleteError('');
    try {
      if (deleteTarget === 'all') {
        await api('/chats', {method: 'DELETE'});
        setChats([]);
        resetConversation();
      } else {
        await api('/chats/' + encodeURIComponent(deleteTarget.id), {method: 'DELETE'});
        setChats(items => items.filter(item => item.id !== deleteTarget.id));
        if (deleteTarget.id === chatId) resetConversation();
      }
      setDeleteTarget(null);
    } catch (err) { setDeleteError((err as Error).message); }
    finally { setDeletingChat(false); }
  }
  async function ask(question: string, searchMode: Mode, rankingLimit: number, searchFilters?: SearchFilters) {
    if (pending || loadingChat || !question.trim()) return;
    setPending(question.trim()); setError(''); setDraft('');
    try {
      const turn = await api<Turn>('/chats/' + chatId + '/turns', {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({question, mode: searchMode, top_k: rankingLimit, filters: searchFilters, model: chatModel || undefined}),
      });
      setTurns(history => [...history, turn]);
      void refresh();
    } catch (err) { setError((err as Error).message); setDraft(question); }
    finally { setPending(''); }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (topKValid) void ask(draft, mode, topK, filters);
  }

  return <div className="app">
    <aside className="sidebar">
      <a className="brand" href="#chat"><i/><span><strong>Elevate</strong><small>Tech Leads Club</small></span></a>
      <nav aria-label="Laboratório">
        <button className="primary" onClick={newChat} disabled={!!pending || loadingChat}><Plus size={17}/> Nova conversa</button>
        <button className="nav-button" onClick={() => go('chat')} aria-current={page === 'chat' ? 'page' : undefined}><MessageSquare size={17}/> Chat</button>
        <button className="nav-button" onClick={() => go('base')} aria-current={page === 'base' ? 'page' : undefined}><Database size={17}/> Base de conhecimento</button>
      </nav>
      {chats.length > 0 && <div className="history">
        <div className="history-heading">
          <h2>Conversas</h2>
          <button type="button" className="history-clear" disabled={!!pending || loadingChat}
            onClick={() => { setDeleteError(''); setDeleteTarget('all'); }}>Limpar histórico</button>
        </div>
        {chats.map(item =>
        <div key={item.id} className="history-row">
          <button className="history-title" title={item.title} disabled={!!pending || loadingChat}
            aria-current={item.id === chatId ? 'true' : undefined} onClick={() => void load(item.id)}>
            {item.title}</button>
          <button type="button" className="history-delete" title="Apagar conversa" aria-label={'Apagar conversa: ' + item.title}
            disabled={!!pending || loadingChat} onClick={() => { setDeleteError(''); setDeleteTarget(item); }}>
            <Trash2 size={15} aria-hidden/>
          </button>
        </div>)}</div>}
    </aside>
    <main>
      <header className="topbar"><span><i/>Laboratório RAG</span><strong>{page === 'chat' ? 'Chat' : 'Base de conhecimento'}</strong></header>
      {page === 'base' ? <KnowledgeBase/> : <div className="chat">
        <div className="thread">
          {turns.length === 0 && !pending && <section className="welcome">
            <div className="welcome-icon"><BookOpen size={26}/></div>
            <h1>Converse com<br/>seus documentos.</h1>
            <p>Escolha como buscar na base e compare os rankings de cada resposta.</p>
            <button className="secondary" onClick={() => go('base')}><Database size={15}/> Abrir base de conhecimento</button>
          </section>}
          {turns.map(turn => <section key={turn.id} className="exchange">
            <div className="question">{turn.question}</div>
            <div className="response">
              <div className="response-title"><span className="response-mark"/><strong>Elevate</strong><span className="tag">{labels[turn.mode]} · Top‑K {turn.top_k ?? DEFAULT_TOP_K}</span></div>
              {turn.model && <p className="response-model" title="Modelo informado pelo OpenRouter">{turn.model}</p>}
              {turn.error ? <p className="feedback" role="alert">{turn.error} <button className="text-link" disabled={!!pending} onClick={() => void ask(turn.question, turn.mode, turn.top_k ?? DEFAULT_TOP_K, turn.filters)}>Tentar novamente</button></p>
                : <div className="answer"><Markdown remarkPlugins={[remarkGfm]} components={{
                    table: ({children}) => <div className="answer-table"><table>{children}</table></div>,
                  }}>{turn.answer}</Markdown></div>}
              <div className="response-actions">
                {turn.retrieval?.context.filter(hit => turn.citations.includes(hit.id)).map(hit => <button className="secondary source" key={hit.id} onClick={() => setSource({hit, version: turn.retrieval?.version})}><BookOpen size={15}/>{sourceName(hit)}</button>)}
                {turn.retrieval && <button className="secondary" onClick={() => setRankings(turn)}><ChartNoAxesColumnIncreasing size={16}/> Ver rankings</button>}
              </div>
            </div>
          </section>)}
          {pending && <section className="exchange"><div className="question">{pending}</div><p className="loading" role="status">Consultando a base e preparando a resposta…</p></section>}
          <div ref={end}/>
        </div>
        <form className="composer" onSubmit={submit}>
          {error && <p className="feedback" role="alert">{error}</p>}
          <textarea rows={2} required maxLength={2000} aria-label="Sua pergunta" placeholder="Pergunte sobre seus documentos…"
            value={draft} onChange={event => setDraft(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }}/>
          <details className="chat-filters"><summary>Filtros da base{filtersLabel(filters) && ' · ' + filtersLabel(filters)}</summary>
            <SearchFilterFields value={filters} onChange={setFilters}/>
            {filtersLabel(filters) && <button type="button" className="text-link" onClick={() => setFilters({})}>Limpar filtros</button>}
          </details>
          <div className="composer-controls">
            <div className="mode" role="group" aria-label="Modo de busca">{modes.map(value => <button key={value} type="button"
              onClick={() => setMode(value)} className={value === mode ? 'selected' : ''} aria-pressed={value === mode}>{labels[value]}</button>)}</div>
            <ChatModelPicker value={chatModel} onChange={setChatModel}/>
            <div className="composer-send">
              <label className="top-k">
                Top‑K
                <input type="number" min={1} max={MAX_TOP_K} required inputMode="numeric" value={topKInput}
                  title="Quantidade máxima de resultados por ranking"
                  onChange={event => setTopKInput(event.target.value)}/>
              </label>
              <button className="send" type="submit" aria-label="Enviar pergunta" disabled={!!pending || loadingChat || !draft.trim() || !topKValid}><ArrowUp size={19}/></button>
            </div>
          </div>
        </form>
      </div>}
    </main>
    {deleteTarget && <Modal title={deleteTarget === 'all' ? 'Limpar histórico' : 'Apagar conversa'}
      close={() => { if (!deletingChat) setDeleteTarget(null); }}>
      {deleteTarget === 'all'
        ? <p>Apagar permanentemente todas as conversas e suas mensagens?</p>
        : <p>Apagar permanentemente a conversa <strong>{deleteTarget.title}</strong> e todas as suas mensagens?</p>}
      {deleteError && <p className="feedback" role="alert">{deleteError}</p>}
      <div className="dialog-actions">
        <button type="button" className="secondary" disabled={deletingChat} onClick={() => setDeleteTarget(null)}>Cancelar</button>
        <button type="button" className="danger-button" disabled={deletingChat} onClick={() => void removeConversation()}>
          {deletingChat ? 'Apagando…' : deleteTarget === 'all' ? 'Apagar todas as conversas' : 'Apagar conversa'}
        </button>
      </div>
    </Modal>}
    {rankings && !source && <Rankings turn={rankings} close={() => setRankings(null)} openSource={hit => setSource({hit, version: rankings.retrieval?.version})}/>}
    {source && <Modal title="Trecho da fonte" close={() => setSource(null)}>
      <h3>{sourceName(source.hit)}</h3><code>{source.hit.id}</code><p className="verbatim">{source.hit.text}</p>
      {source.hit.metadata && Object.keys(source.hit.metadata).length > 0 && <MetadataDetails metadata={source.hit.metadata}/>}
      {source.version && source.hit.document_id && source.hit.has_original
        ? <OriginalDownload collection={source.version} documentId={source.hit.document_id}/>
        : <p className="source-note">O arquivo original desta versão não foi guardado.</p>}
    </Modal>}
  </div>;
}

createRoot(document.getElementById('root')!).render(<App/>);
