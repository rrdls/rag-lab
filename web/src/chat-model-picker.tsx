import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, type ChatModelCatalog } from './lab';
import { Modal } from './modal';

export function ChatModelPicker({ value, onChange }: {value: string; onChange: (id: string) => void}) {
  const [catalog, setCatalog] = useState<ChatModelCatalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const selected = value || catalog?.default;
  const model = catalog?.models.find(item => item.id === selected);
  const term = search.trim().toLocaleLowerCase();
  const options = catalog?.models.filter(item => `${item.name} ${item.id}`.toLocaleLowerCase().includes(term)) ?? [];

  async function refresh() {
    setLoading(true);
    try { setCatalog(await api<ChatModelCatalog>('/chat-models')); }
    catch { setCatalog(previous => previous && {...previous, current: false}); }
    finally { setLoading(false); }
  }

  useEffect(() => { void refresh(); }, []);

  function show() {
    setSearch('');
    setOpen(true);
    if (!loading) void refresh();
  }

  return <div className="chat-model">
    <span>Modelo</span>
    <button type="button" className="secondary chat-model-trigger" aria-haspopup="dialog"
      aria-label={`Modelo OpenRouter: ${model?.name ?? selected ?? 'Padrão'}`} title={selected} onClick={show}>
      <span>{model?.name ?? selected ?? 'Padrão'}</span><ChevronDown size={15} aria-hidden/>
    </button>
    {open && createPortal(<Modal title="Modelo do OpenRouter" close={() => setOpen(false)}>
      <input className="field-control" type="search" aria-label="Buscar modelo" placeholder="Buscar por nome ou ID" autoFocus
        value={search} onChange={event => setSearch(event.target.value)}/>
      <div className="chat-model-options">
        {options.map(item => <button key={item.id} type="button" className="secondary" aria-pressed={item.id === selected}
          onClick={() => { onChange(item.id === catalog?.default ? '' : item.id); setOpen(false); }}>
          <span><strong>{item.name}{item.id === catalog?.default && ' · Padrão'}</strong><code>{item.id}</code></span>
          {item.id === selected && <Check size={18} aria-hidden/>}
        </button>)}
      </div>
      {loading && !catalog && <p className="loading" role="status">Carregando modelos…</p>}
      {!loading && catalog && !options.length && <p className="notice" role="status">Nenhum modelo encontrado.</p>}
      {!loading && !catalog?.current && <p className="feedback" role="status">Catálogo do OpenRouter indisponível.{' '}
        <button type="button" className="text-link" onClick={() => void refresh()}>Tentar novamente</button>
      </p>}
    </Modal>, document.body)}
  </div>;
}
