import { useEffect, useRef, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { CITY_PRESETS, type CityPreset } from '../../shared/cities';

interface Props {
  value: string;
  date: string;
  time: string;
  onSelect: (place: CityPreset) => void;
  onTextChange?: (val: string) => void;
  placeholder?: string;
  compact?: boolean;
}

export function LocationSearchField({
  value,
  date,
  time,
  onSelect,
  onTextChange,
  placeholder = 'Search any city, town, or village worldwide...',
  compact = false,
}: Props) {
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<CityPreset[]>(CITY_PRESETS.slice(0, 8));
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults(CITY_PRESETS.slice(0, 8));
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/geocode?q=${encodeURIComponent(trimmed)}&date=${encodeURIComponent(date)}&time=${encodeURIComponent(time)}`,
        );
        if (res.ok) {
          const data = (await res.json()) as { results?: CityPreset[] };
          if (Array.isArray(data.results) && data.results.length > 0) {
            setResults(data.results);
            return;
          }
        }
      } catch {
        // Fallback to local presets
      } finally {
        setLoading(false);
      }

      const lower = trimmed.toLowerCase();
      setResults(
        CITY_PRESETS.filter(
          (c) =>
            c.name.toLowerCase().includes(lower) ||
            c.country.toLowerCase().includes(lower),
        ),
      );
    }, 260);

    return () => clearTimeout(timer);
  }, [query, open, date, time]);

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#67E8F9]" />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            const nextVal = e.target.value;
            setQuery(nextVal);
            onTextChange?.(nextVal);
            setOpen(true);
          }}
          placeholder={placeholder}
          aria-label="Search birth location"
          className={`w-full rounded-lg border border-white/20 bg-black/90 pr-3 pl-8 text-white placeholder:text-slate-500 focus:border-[#22D3EE] focus:outline-none ${
            compact ? 'min-h-[38px] text-xs' : 'min-h-[42px] text-sm'
          }`}
        />
      </div>

      {open && (
        <div className="celestial-glass-gold absolute z-50 mt-1.5 max-h-60 w-full overflow-y-auto rounded-xl p-1.5 shadow-2xl">
          {loading && (
            <p className="px-3 py-2 text-[11px] text-[#A8B0C2]">
              Searching global locations...
            </p>
          )}
          {!loading && results.length === 0 && (
            <p className="px-3 py-2 text-[11px] text-[#A8B0C2]">
              No matching city found. Enter Latitude, Longitude &amp; UTC Offset manually below.
            </p>
          )}
          {results.map((item, idx) => (
            <button
              key={`${item.name}-${item.latitude}-${item.longitude}-${idx}`}
              type="button"
              onClick={() => {
                setQuery(
                  item.admin1
                    ? `${item.name}, ${item.admin1}`
                    : `${item.name}, ${item.country}`,
                );
                setOpen(false);
                onSelect(item);
              }}
              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-cyan-400/15"
            >
              <span className="flex items-center gap-1.5 text-white">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#67E8F9]" />
                <span>
                  <strong>{item.name}</strong>
                  {item.admin1 ? `, ${item.admin1}` : ''}
                  {item.country ? `, ${item.country}` : ''}
                </span>
              </span>
              <span className="font-data shrink-0 text-[10px] text-[#A8B0C2]">
                UTC{item.timezoneOffsetHours >= 0 ? '+' : ''}
                {item.timezoneOffsetHours}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
