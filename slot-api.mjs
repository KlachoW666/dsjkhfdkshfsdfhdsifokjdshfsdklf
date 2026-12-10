import {SlotApiError} from './goldslot.mjs';

const headers = {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'};
const json = (body, status = 200) => Response.json(body, {status, headers});

export function createSlotHandler(catalog) {
  return async function GET(request) {
    const params = new URL(request.url).searchParams;
    const query = (params.get('query') || '').trim();
    const provider = params.get('provider') || '';
    const page = params.get('page') || '1';
    const limit = params.get('limit') || '48';
    if (query.length > 100 || (provider && !/^[1-9]\d{0,14}$/.test(provider)) || !/^[1-9]\d{0,5}$/.test(page) || !/^[1-9]\d?$/.test(limit) || Number(limit) > 96) return json({error: 'Некорректные параметры каталога.'}, 400);
    try {
      const data = await catalog.get();
      const needle = query.toLocaleLowerCase();
      const games = data.games.filter(game => (!provider || game.providerId === Number(provider)) && (!needle || (game.title + ' ' + game.provider + ' ' + game.code).toLocaleLowerCase().includes(needle)));
      const start = (Number(page) - 1) * Number(limit);
      return json({configured: data.configured, games: games.slice(start, start + Number(limit)), providers: data.providers, total: games.length, page: Number(page), limit: Number(limit), hasMore: start + Number(limit) < games.length, updatedAt: data.updatedAt, stale: data.stale});
    } catch (error) {
      return json({configured: catalog.configured, error: 'Не удалось загрузить игры. Попробуйте ещё раз.', reason: error instanceof SlotApiError ? error.reason : 'internal'}, 503);
    }
  };
}
