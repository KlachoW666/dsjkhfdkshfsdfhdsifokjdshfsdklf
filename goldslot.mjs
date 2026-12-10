const DEFAULT_URL = 'https://agent.goldslotpalase.com';
const CACHE_MS = 5 * 60 * 1000;
const STALE_MS = 24 * 60 * 60 * 1000;
const RETRY_MS = 30 * 1000;
const MAX_BODY = 32 * 1024 * 1024;

export class SlotApiError extends Error {
  constructor(reason) {
    super('Каталог игр временно недоступен.');
    this.reason = reason;
  }
}

function apiUrl(value) {
  try {
    const url = new URL(value || DEFAULT_URL);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) || url.username || url.password || url.search || url.hash) throw Error();
    return url.href.replace(/\/+$/, '');
  } catch {
    throw new SlotApiError('configuration');
  }
}

function imageUrl(value) {
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return '';
    if (url.protocol === 'http:') url.protocol = 'https:';
    return url.href;
  } catch {
    return '';
  }
}

async function readJson(response) {
  if (Number(response.headers.get('content-length')) > MAX_BODY) throw new SlotApiError('response');
  const reader = response.body?.getReader();
  if (!reader) throw new SlotApiError('response');
  const chunks = [];
  let bytes = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY) throw new SlotApiError('response');
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch (error) {
    reader.cancel().catch(() => {});
    if (error instanceof SlotApiError) throw error;
    throw new SlotApiError('response');
  } finally {
    reader.releaseLock();
  }
}

function normalize(providers, games) {
  const known = new Map();
  for (const row of providers) {
    const id = row?.provider_id;
    if (!Number.isSafeInteger(id) || id < 1 || row.status !== 1) continue;
    known.set(id, {id, name: String(row.locale_name || row.provider_name || id).slice(0, 200), count: 0});
  }
  const unique = new Map();
  for (const row of games) {
    const provider = known.get(row?.provider_id);
    if (!provider || row.category !== 'Slots' || row.launch_enable !== true || typeof row.game_code !== 'string' || !row.game_code.trim() || row.game_code.length > 200) continue;
    const id = provider.id + ':' + row.game_code;
    if (unique.has(id)) continue;
    unique.set(id, {
      id,
      providerId: provider.id,
      provider: provider.name,
      code: row.game_code,
      title: String(row.locale_name || row.game_name || row.game_code).slice(0, 200),
      image: imageUrl(row.game_image_narrow || row.game_image),
      category: 'Slots'
    });
    provider.count++;
  }
  return {games: [...unique.values()], providers: [...known.values()].filter(p => p.count).sort((a, b) => a.name.localeCompare(b.name))};
}

export function createGoldslotCatalog({key = process.env.GOLDSLOT_API_KEY || '', baseUrl = process.env.GOLDSLOT_API_URL || DEFAULT_URL, fetcher = fetch, clock = Date.now, timeoutMs = 10000} = {}) {
  const token = key.trim();
  let snapshot = null;
  let pending = null;
  let retryAt = 0;
  let lastError = null;

  async function request(endpoint, body) {
    if (/[\r\n]/.test(token)) throw new SlotApiError('configuration');
    let response;
    try {
      response = await fetcher(apiUrl(baseUrl) + endpoint, {
        method: 'POST',
        headers: {Authorization: 'Bearer ' + token, Accept: 'application/json', 'Content-Type': 'application/json'},
        body: body === undefined ? undefined : JSON.stringify(body),
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(timeoutMs)
      });
      if (!response.ok) throw new SlotApiError([401, 403].includes(response.status) ? 'authentication' : 'upstream');
      const payload = await readJson(response);
      if (payload?.code !== 0) throw new SlotApiError('provider');
      if (!Array.isArray(payload.data)) throw new SlotApiError('response');
      return payload.data;
    } catch (error) {
      if (error instanceof SlotApiError) throw error;
      throw new SlotApiError(error?.name === 'TimeoutError' || error?.name === 'AbortError' ? 'timeout' : 'connection');
    } finally {
      if (response?.body && !response.bodyUsed) response.body.cancel().catch(() => {});
    }
  }

  async function load() {
    const [providers, games] = await Promise.all([request('/v4/game/providers', {lang: 1}), request('/v4/game/all')]);
    const data = normalize(providers, games);
    snapshot = {...data, timestamp: clock()};
    retryAt = 0;
    lastError = null;
    return snapshot;
  }

  return {
    configured: Boolean(token),
    async get() {
      if (!token) return {configured: false, games: [], providers: [], updatedAt: null, stale: false};
      const current = clock();
      if (!snapshot || current - snapshot.timestamp >= CACHE_MS) {
        if (current >= retryAt) {
          if (!pending) pending = load().catch(error => {
            retryAt = clock() + RETRY_MS;
            lastError = error;
            throw error;
          }).finally(() => { pending = null; });
          try {
            await pending;
          } catch (error) {
            if (!snapshot || clock() - snapshot.timestamp >= STALE_MS) throw error;
          }
        } else if (!snapshot || current - snapshot.timestamp >= STALE_MS) {
          throw lastError;
        }
      }
      return {configured: true, games: snapshot.games, providers: snapshot.providers, updatedAt: new Date(snapshot.timestamp).toISOString(), stale: clock() - snapshot.timestamp >= CACHE_MS};
    }
  };
}
