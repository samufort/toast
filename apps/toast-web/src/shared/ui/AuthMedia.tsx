import { useEffect, useState } from 'react';

import { fetchObjectUrl } from '../api/api';

/**
 * Resolves an authenticated API path to an object URL and revokes it on
 * unmount. Media tags can't send a Bearer header, so every preview goes
 * through fetch → Blob → URL.createObjectURL.
 */
function useObjectUrl(path: string): { url: string | null; error: string | null } {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let current: string | null = null;
    setUrl(null);
    setError(null);
    fetchObjectUrl(path)
      .then((u) => {
        if (!active) {
          URL.revokeObjectURL(u);
          return;
        }
        current = u;
        setUrl(u);
      })
      .catch((e) => active && setError((e as Error).message));
    return () => {
      active = false;
      if (current) URL.revokeObjectURL(current);
    };
  }, [path]);

  return { url, error };
}

export function AuthImage({
  path,
  alt,
  className,
  onClick,
}: {
  path: string;
  alt: string;
  className?: string;
  onClick?: () => void;
}) {
  const { url, error } = useObjectUrl(path);
  if (error) return <span className="muted">Image indisponible</span>;
  if (!url) return <span className={`media-placeholder ${className ?? ''}`} aria-busy />;
  return <img src={url} alt={alt} className={className} onClick={onClick} />;
}

export function AuthAudio({ path }: { path: string }) {
  const { url, error } = useObjectUrl(path);
  if (error) return <span className="muted">Audio indisponible</span>;
  if (!url) return <span className="media-placeholder media-placeholder--audio" aria-busy />;
  // eslint-disable-next-line jsx-a11y/media-has-caption
  return <audio src={url} controls preload="metadata" className="note-audio" />;
}

export function AuthVideo({ path }: { path: string }) {
  const { url, error } = useObjectUrl(path);
  if (error) return <span className="muted">Vidéo indisponible</span>;
  if (!url) return <span className="media-placeholder" aria-busy />;
  // eslint-disable-next-line jsx-a11y/media-has-caption
  return <video src={url} controls preload="metadata" className="note-video" />;
}
