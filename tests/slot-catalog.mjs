import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createGoldslotCatalog, SlotApiError} from '../goldslot.mjs';
import {createSlotHandler} from '../slot-api.mjs';

const key = 'catalog-test-key';
const providers = [{provider_id: 1, provider_name: 'Pragmatic Play', status: 1}, {provider_id: 2, provider_name: 'PG Soft', status: 1}, {provider_id: 3, provider_name: 'Maintenance', status: 2}];
const game = (code, overrides = {}) => ({provider_id: 1, game_code: code, game_name: code, game_image: 'https://images.vendor.test/' + code + '.jpg', category: 'Slots', launch_enable: true, ...overrides});
const games = [game('dogs', {game_name: 'The Dog House'}), game('bonanza', {game_name: 'Sweet Bonanza'}), game('fortune', {provider_id: 2}), game('live', {category: 'Live'}), game('disabled', {launch_enable: false}), game('offline', {provider_id: 3}), game('missing-provider', {provider_id: 4}), game('dogs')];
function source({gameRows = games, providerRows = providers, fail = () => false} = {}) {
  const calls = [];
  return {calls, fetcher: async (url, options) => {
    calls.push({url, options});
    if (fail()) return new Response('denied ' + key, {status: 401});
    const pathname = new URL(url).pathname;
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.Authorization, 'Bearer ' + key);
    assert.equal(options.redirect, 'error');
    assert.equal(options.cache, 'no-store');
    if (pathname === '/v4/game/providers') {
      assert.deepEqual(JSON.parse(options.body), {lang: 1});
      return Response.json({code: 0, data: providerRows});
    }
    assert.equal(pathname, '/v4/game/all');
    assert.equal(options.body, undefined);
    return Response.json({code: 0, data: gameRows});
  }};
}
const request = (query = '') => new Request('http://localhost/api/slots' + query);

test('без ключа запросов к поставщику нет', async () => {
  const catalog = createGoldslotCatalog({key: '', fetcher: () => assert.fail('Unexpected external request')});
  const response = await createSlotHandler(catalog)(request());
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.configured, false);
  assert.deepEqual(body.games, []);
  assert.equal(body.total, 0);
});

test('официальные методы, доступные слоты, удаление дублей, картинки', async () => {
  const provider = source();
  const body = await (await createSlotHandler(createGoldslotCatalog({key, fetcher: provider.fetcher}))(request())).json();
  assert.equal(provider.calls.length, 2);
  assert.equal(body.total, 3);
  assert.deepEqual(body.games.map(g => g.id), ['1:dogs', '1:bonanza', '2:fortune']);
  assert.equal(body.games[0].title, 'The Dog House');
  assert.equal(body.games[0].provider, 'Pragmatic Play');
  assert.equal(body.games[0].image, 'https://images.vendor.test/dogs.jpg');
  assert.deepEqual(body.providers.map(p => p.count).sort(), [1, 2]);
  assert.equal(JSON.stringify(body).includes(key), false);
});

test('поиск, провайдер и страницы применяются к одному кэшу', async () => {
  const provider = source();
  const handler = createSlotHandler(createGoldslotCatalog({key, fetcher: provider.fetcher}));
  let body = await (await handler(request('?query=HOUSE&limit=1'))).json();
  assert.equal(body.total, 1);
  assert.equal(body.games[0].code, 'dogs');
  body = await (await handler(request('?provider=2'))).json();
  assert.equal(body.total, 1);
  assert.equal(body.games[0].providerId, 2);
  body = await (await handler(request('?page=2&limit=1'))).json();
  assert.equal(body.games[0].code, 'bonanza');
  assert.equal(body.hasMore, true);
  body = await (await handler(request('?page=3&limit=1'))).json();
  assert.equal(body.hasMore, false);
  body = await (await handler(request('?page=9&limit=1'))).json();
  assert.deepEqual(body.games, []);
  assert.equal(provider.calls.length, 2);
});

test('неверные фильтры не вызывают поставщика', async () => {
  const handler = createSlotHandler(createGoldslotCatalog({key, fetcher: () => assert.fail('Unexpected external request')}));
  for (const query of ['?page=-1', '?page=1.5', '?page=1000000', '?limit=97', '?limit=0', '?provider=abc', '?provider=-1', '?query=' + 'a'.repeat(101)]) assert.equal((await handler(request(query))).status, 400, query);
});

test('параллельные посетители используют одну загрузку', async () => {
  const provider = source();
  const catalog = createGoldslotCatalog({key, fetcher: provider.fetcher});
  const results = await Promise.all(Array.from({length: 30}, () => catalog.get()));
  assert.equal(provider.calls.length, 2);
  assert.ok(results.every(r => r.games.length === 3));
});

test('при сбое сохраняется предыдущий каталог и действует пауза повторных запросов', async () => {
  let time = 1000, failing = false;
  const provider = source({fail: () => failing});
  const catalog = createGoldslotCatalog({key, fetcher: provider.fetcher, clock: () => time});
  const first = await catalog.get();
  time += 300001;
  failing = true;
  let body = await catalog.get();
  assert.equal(body.stale, true);
  assert.equal(body.updatedAt, first.updatedAt);
  assert.equal(body.games.length, 3);
  await catalog.get();
  assert.equal(provider.calls.length, 4);
  time += 30001;
  failing = false;
  body = await catalog.get();
  assert.equal(body.stale, false);
  assert.notEqual(body.updatedAt, first.updatedAt);
});

test('пустой ответ является корректным каталогом', async () => {
  const provider = source({gameRows: [], providerRows: []});
  const body = await (await createSlotHandler(createGoldslotCatalog({key, fetcher: provider.fetcher}))(request())).json();
  assert.equal(body.configured, true);
  assert.equal(body.total, 0);
  assert.deepEqual(body.providers, []);
});

test('ошибки авторизации не раскрывают ключ и не вызывают частые повторы', async () => {
  const provider = source({fail: () => true});
  const handler = createSlotHandler(createGoldslotCatalog({key, fetcher: provider.fetcher}));
  for (let i = 0; i < 2; i++) {
    const response = await handler(request());
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const text = await response.text();
    assert.equal(text.includes(key), false);
    assert.equal(JSON.parse(text).reason, 'authentication');
  }
  assert.equal(provider.calls.length, 2);
});

test('неверный JSON, код ошибки и слишком большой ответ обрабатываются', async () => {
  for (const response of [new Response('<html>failure</html>'), Response.json({code: 1004, message: key}), Response.json({code: 0, data: null}), new Response('too big', {headers: {'content-length': '999999999'}})]) {
    const handler = createSlotHandler(createGoldslotCatalog({key, fetcher: async () => response.clone()}));
    const result = await handler(request());
    assert.equal(result.status, 503);
    assert.equal((await result.text()).includes(key), false);
  }
});

test('адрес API и изображения проверяются', async () => {
  const provider = source({gameRows: [game('bad', {game_image: 'javascript:alert(1)'}), game('wide', {game_image: 'http://images.vendor.test/wide.jpg'}), game('narrow', {game_image_narrow: 'https://images.vendor.test/narrow.jpg'})]});
  const result = await createGoldslotCatalog({key, fetcher: provider.fetcher}).get();
  assert.deepEqual(result.games.map(g => g.image), ['', 'https://images.vendor.test/wide.jpg', 'https://images.vendor.test/narrow.jpg']);
  for (const baseUrl of ['http://external.test', 'https://user:password@external.test', 'https://external.test/?key=private', 'not-a-url']) await assert.rejects(createGoldslotCatalog({key, baseUrl, fetcher: () => assert.fail('Unexpected external request')}).get(), error => error instanceof SlotApiError && error.reason === 'configuration');
});

test('сетевой запрос завершается по таймауту', async () => {
  const catalog = createGoldslotCatalog({key, timeoutMs: 10, fetcher: async (url, options) => new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, 1000);
    options.signal.addEventListener('abort', () => {clearTimeout(timer); reject(options.signal.reason);}, {once: true});
  })});
  await assert.rejects(catalog.get(), error => error.reason === 'timeout');
});
