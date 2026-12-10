'use client';
import {useEffect, useState} from 'react';
import {useSite} from './site-context';

export default function SlotCatalog({host, route}) {
  const site = useSite();
  const en = site.locale === 'en';
  const compact = route === '/';
  const limit = compact ? 12 : route === '/casino' ? 24 : 48;
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({query: '', provider: '', page: 1});
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setFilters(previous => previous.query === search.trim() ? previous : {...previous, query: search.trim(), page: 1}), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), 20000);
    setLoading(true);
    setError(false);
    const params = new URLSearchParams({...filters, limit});
    fetch('/api/slots?' + params, {cache: 'no-store', signal: controller.signal, headers: {'ngrok-skip-browser-warning': 'true'}})
      .then(async response => {
        const result = await response.json();
        if (!active) return;
        if (result.configured) host.dataset.slotsEnabled = 'true';
        if (!response.ok) throw Error();
        setData(result);
      })
      .catch(() => {if (active) setError(true);})
      .finally(() => {if (active) setLoading(false);});
    return () => {active = false; clearTimeout(timer); controller.abort();};
  }, [filters, limit, attempt, host]);

  useEffect(() => () => {delete host.dataset.slotsEnabled;}, [host]);

  if (!error && !data?.configured) return null;
  const t = en ? {
    title: 'Slots', all: 'All slots', search: 'Search games', providers: 'Provider', any: 'All providers', total: 'games', empty: 'No games found', reset: 'Reset filters', unavailable: 'Unable to load games', retry: 'Try again', loading: 'Loading games…', previous: 'Previous', next: 'Next', page: 'Page', stale: 'Showing the saved catalog'
  } : {
    title: 'Слоты', all: 'Все слоты', search: 'Искать игру', providers: 'Провайдер', any: 'Все провайдеры', total: 'игр', empty: 'Игры не найдены', reset: 'Сбросить фильтры', unavailable: 'Не удалось загрузить игры', retry: 'Повторить', loading: 'Загрузка игр…', previous: 'Назад', next: 'Далее', page: 'Страница', stale: 'Показан сохранённый каталог'
  };
  const gameCountLabel = en ? (data?.total === 1 ? 'game' : 'games') : ({one: 'игра', few: 'игры'}[new Intl.PluralRules('ru').select(data?.total || 0)] || 'игр');
  return <section className="provider-catalog" aria-label={t.title} data-no-translate onClick={event => event.stopPropagation()} onInput={event => event.stopPropagation()}>
    <header className="provider-catalog-heading"><div><h2>{t.title}</h2>{data?.configured && <span>{data.total.toLocaleString(en ? 'en-GB' : 'ru-RU')} {gameCountLabel}</span>}</div>{route !== '/casino/slots' && <a href="/casino/slots" onClick={event => {event.preventDefault(); site.navigate('/casino/slots');}}>{t.all}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></a>}</header>
    {!compact && <div className="provider-catalog-filters"><label className="provider-catalog-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/></svg><input type="search" value={search} onChange={event => setSearch(event.target.value)} maxLength={100} placeholder={t.search} aria-label={t.search}/></label><label className="provider-catalog-select"><span>{t.providers}</span><select value={filters.provider} aria-label={t.providers} onChange={event => setFilters(previous => ({...previous, provider: event.target.value, page: 1}))}><option value="">{t.any}</option>{data?.providers?.map(provider => <option key={provider.id} value={provider.id}>{provider.name} ({provider.count})</option>)}</select></label></div>}
    <div className="provider-catalog-status" aria-live="polite">{loading ? t.loading : data?.stale ? t.stale : ''}</div>
    {error ? <div className="provider-catalog-empty" role="alert"><p>{t.unavailable}</p><button type="button" disabled={loading} onClick={() => setAttempt(value => value + 1)}>{t.retry}</button></div> : <>
      <div className={'provider-catalog-grid' + (loading ? ' is-loading' : '')} aria-busy={loading}>
        {data?.games.map(game => <article key={game.id} className="provider-game" data-game-id={game.id}>
          <div className="provider-game-cover"><img src={game.image || '/assets/slot-cover.svg'} alt={game.title} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={event => {event.currentTarget.onerror = null; if (!event.currentTarget.src.endsWith('/assets/slot-cover.svg')) event.currentTarget.src = '/assets/slot-cover.svg';}}/></div>
          <h3 title={game.title}>{game.title}</h3><p>{game.provider}</p>
        </article>)}
      </div>
      {!data?.games.length && <div className="provider-catalog-empty"><p>{t.empty}</p>{(filters.query || filters.provider) && <button type="button" onClick={() => {setSearch(''); setFilters({query: '', provider: '', page: 1});}}>{t.reset}</button>}</div>}
      {!compact && data?.total > limit && <nav className="provider-catalog-pagination" aria-label={t.page}><button type="button" disabled={loading || filters.page === 1} onClick={() => setFilters(previous => ({...previous, page: previous.page - 1}))}>{t.previous}</button><span>{t.page} {data.page} / {Math.ceil(data.total / limit)}</span><button type="button" disabled={loading || !data.hasMore} onClick={() => setFilters(previous => ({...previous, page: previous.page + 1}))}>{t.next}</button></nav>}
    </>}
  </section>;
}
