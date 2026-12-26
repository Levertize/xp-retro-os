import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { retroAudio } from '@/core/audio/retroAudio';

interface WikiSearchResult {
  pageid: number;
  title: string;
  snippet: string;
  wordcount: number;
}

export interface SearchRetroViewProps {
  initialQuery: string;
  onSearch: (query: string) => void;
  onNavigateUrl: (url: string) => void;
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#039;/g, "'");
}

const SUGGESTED_QUERIES = ['K-ON!', 'Windows XP', 'Ho-kago Tea Time', 'TypeScript', 'Winamp'];

export function SearchRetroView({
  initialQuery,
  onSearch,
  onNavigateUrl,
}: SearchRetroViewProps) {
  const [inputValue, setInputValue] = useState(initialQuery);
  const [results, setResults] = useState<WikiSearchResult[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [totalHits, setTotalHits] = useState<number>(0);

  useEffect(() => {
    setInputValue(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const q = initialQuery.trim();
    if (!q) {
      setResults([]);
      setTotalHits(0);
      setStatus('idle');
      return;
    }

    let cancelled = false;
    setStatus('loading');

    const endpoint = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      q,
    )}&srlimit=10&format=json&origin=*`;

    fetch(endpoint)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<{
          query?: {
            searchinfo?: { totalhits?: number };
            search?: WikiSearchResult[];
          };
        }>;
      })
      .then((data) => {
        if (cancelled) return;
        setResults(data.query?.search ?? []);
        setTotalHits(data.query?.searchinfo?.totalhits ?? 0);
        setStatus('ready');
      })
      .catch(() => {
        if (cancelled) return;
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [initialQuery]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    retroAudio.playClick();
    onSearch(trimmed);
  };

  const activeQuery = initialQuery.trim();

  return (
    <div className="min-h-full bg-white text-[#191B24]">
      {/* Classic 2004 Search Header */}
      <div className="border-b border-[#C4D3E8] bg-[#F5F8FD] px-5 py-4">
        <div className="mx-auto flex max-w-[780px] flex-wrap items-center gap-3">
          <div
            className="text-[22px] font-bold tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            <span className="text-[#1752C4]">XP</span>
            <span className="text-[#CC181E]">Search</span>
            <span className="ml-1 text-[11px] font-normal text-[#5B6070]">2004</span>
          </div>

          <form onSubmit={handleSubmit} className="flex min-w-[240px] flex-1 items-center gap-1.5">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Search live web articles, anime, tech, or enter a URL in Address Bar..."
              aria-label="Search query"
              className="xp-input min-w-0 flex-1 text-[13px]"
            />
            <button type="submit" className="xp-button xp-button--primary px-4 font-bold">
              Search
            </button>
          </form>
        </div>

        {/* Quick External Engine Jump Links */}
        {activeQuery && (
          <div className="mx-auto mt-2.5 flex max-w-[780px] flex-wrap items-center gap-2 text-[11px]">
            <span className="text-[#5B6070]">Also search on:</span>
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(activeQuery)}`}
              target="_blank"
              rel="noreferrer"
              className="border border-[#B5C7DE] bg-white px-2 py-0.5 text-[#003399] no-underline hover:bg-[#DCEAFD]"
            >
              Google (New Tab)
            </a>
            <a
              href={`https://www.youtube.com/results?search_query=${encodeURIComponent(activeQuery)}`}
              target="_blank"
              rel="noreferrer"
              className="border border-[#B5C7DE] bg-white px-2 py-0.5 text-[#BA1A1A] no-underline hover:bg-[#FCE8E6]"
            >
              YouTube (New Tab)
            </a>
            <a
              href={`https://www.bing.com/search?q=${encodeURIComponent(activeQuery)}`}
              target="_blank"
              rel="noreferrer"
              className="border border-[#B5C7DE] bg-white px-2 py-0.5 text-[#003399] no-underline hover:bg-[#DCEAFD]"
            >
              Bing (New Tab)
            </a>
          </div>
        )}
      </div>

      {/* Results Area */}
      <div className="mx-auto max-w-[780px] p-5 text-[13px]">
        {!activeQuery ? (
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="text-[11px] font-bold tracking-wide text-[#003399] uppercase">
                Quick Dial
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { label: 'Portfolio Home', sub: 'portfolio.local', url: 'http://portfolio.local/home' },
                  { label: 'YouTube Retro', sub: 'Watch & Paste YT', url: 'http://youtube.local/' },
                  { label: 'Wikipedia', sub: 'Windows XP Article', url: 'https://en.wikipedia.org/wiki/Windows_XP' },
                  { label: 'Internet Archive', sub: 'archive.org', url: 'https://archive.org/' },
                ].map((card) => (
                  <button
                    key={card.url}
                    type="button"
                    onClick={() => {
                      retroAudio.playClick();
                      onNavigateUrl(card.url);
                    }}
                    className="flex cursor-pointer flex-col items-start border border-[#B5C7DE] bg-[#F7FAFE] px-3 py-2 text-left hover:border-[#003399] hover:bg-[#E5F0FF]"
                  >
                    <span className="text-[12px] font-bold text-[#003399]">{card.label}</span>
                    <span className="text-[10px] text-[#5B6070]">{card.sub}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="m-0 text-[#434655]">
                Search live Wikipedia articles directly inside Internet Explorer, or pick a topic:
              </p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED_QUERIES.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => {
                      retroAudio.playClick();
                      onSearch(topic);
                    }}
                    className="xp-button px-3 py-1 text-[12px]"
                  >
                    {topic}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : status === 'loading' ? (
          <p className="m-0 text-[#434655]">Searching live web index for &ldquo;{activeQuery}&rdquo;...</p>
        ) : status === 'error' ? (
          <div className="border border-[#D4D0C8] bg-[#FFFDF5] p-3 text-[12px]">
            <p className="m-0 font-bold text-[#BA1A1A]">Unable to reach live search API right now.</p>
            <p className="mt-1 mb-0 text-[#434655]">
              Use the Google, Bing, or YouTube links above to search in a new browser tab.
            </p>
          </div>
        ) : results.length === 0 ? (
          <p className="m-0 text-[#434655]">
            No embedded articles matched &ldquo;{activeQuery}&rdquo;. Try opening Google or YouTube above.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="border-b border-[#E2E8F0] pb-1.5 text-[11px] text-[#5B6070]">
              Showing top {results.length} of {totalHits.toLocaleString()} live results for{' '}
              <strong className="text-[#191B24]">{activeQuery}</strong> (click any result to read inside IE6)
            </div>

            {results.map((item) => {
              const wikiUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(
                item.title.replace(/ /g, '_'),
              )}`;
              return (
                <article key={item.pageid} className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => onNavigateUrl(wikiUrl)}
                    className="cursor-pointer border-0 bg-transparent p-0 text-left text-[15px] font-bold text-[#0000CC] underline hover:text-[#551A8B]"
                  >
                    {item.title} - Wikipedia
                  </button>
                  <div className="text-[11px] text-[#008000]">{wikiUrl}</div>
                  <p className="m-0 text-[12px] leading-[18px] text-[#333333]">
                    {stripHtmlTags(item.snippet)}...
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default SearchRetroView;
