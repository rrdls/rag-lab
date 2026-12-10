import { Download } from 'lucide-react';

export function OriginalDownload({ collection, documentId }: { collection: string; documentId: string }) {
  const url = '/api/base/' + encodeURIComponent(collection) + '/documents/' + encodeURIComponent(documentId) + '/original';
  return <a className="secondary download-original" href={url} download>
    <Download size={16} aria-hidden/> Baixar original
  </a>;
}
