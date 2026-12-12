// The Pages build is a static client. Other browser builds use the bot or Vite as a same-origin proxy.
export const isPages = import.meta.env.MODE === 'pages';
const addressKey = 'du-pages-address';

function validAddress(host: string, port: number) {
  return /^[a-zA-Z0-9.-]+$/.test(host) && Number.isInteger(port) && port > 0 && port <= 65535;
}

export function pagesOrigin(host: string, port: number) {
  const local = host === 'localhost' || host === '127.0.0.1';
  return `${local ? 'http' : 'https'}://${host}:${port}`;
}

function readAddress() {
  if (isPages) {
    try {
      const { host, port }: { host?: unknown; port?: unknown } = JSON.parse(localStorage.getItem(addressKey) ?? '{}');
      if (typeof host === 'string' && typeof port === 'number' && validAddress(host, port)) return { host, port };
    } catch {
      // A malformed or unavailable preference should not prevent opening the dashboard.
    }
  }
  return { host: 'localhost', port: 3000 };
}

export const initialAddress = readAddress();

export function rememberAddress(host: string, port: number) {
  try {
    localStorage.setItem(addressKey, JSON.stringify({ host, port }));
  } catch {
    // The current connection can still use the selected host.
  }
}
