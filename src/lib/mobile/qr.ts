/**
 * Extrai a TAG do conteúdo lido no QR: o link impresso
 * (https://app.andcheck.com.br/qr/AND-2026-0001) ou a própria TAG.
 */
export function parseScaffoldTagFromQr(raw: string) {
  const value = raw.trim();
  if (!value || value.length > 300) return null;

  let candidate = value;
  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      const match = /\/qr\/([^/?#]+)/.exec(url.pathname);
      if (!match) return null;
      candidate = decodeURIComponent(match[1]);
    } catch {
      return null;
    }
  }

  return /^[A-Za-z0-9._-]{1,80}$/.test(candidate) ? candidate : null;
}
