import { useRef } from 'react';
import {
  CalendarCheck,
  MessageSquare,
  BookOpen,
  PenLine,
  BarChart3,
  Sun,
  Moon,
  Download,
  Upload,
  RotateCcw,
  Newspaper,
} from 'lucide-react';
import type { TabId } from '../types';
import type { SyncMode } from '../api';
import { formatDisplayDate } from '../utils/dates';

interface HeaderProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  streak: number;
  isDark: boolean;
  onToggleTheme: () => void;
  syncMode: SyncMode;
  onExport: () => void;
  onImport: (file: File) => void;
  onReset: () => void;
}

const TABS: Array<{ id: TabId; label: string; icon: typeof CalendarCheck }> = [
  { id: 'today', label: 'Today', icon: CalendarCheck },
  { id: 'english', label: 'English', icon: MessageSquare },
  { id: 'interview', label: 'Interview', icon: BookOpen },
  { id: 'feed', label: 'Feed', icon: Newspaper },
  { id: 'journal', label: 'Journal', icon: PenLine },
  { id: 'progress', label: 'Progress', icon: BarChart3 },
];

export function Header({
  activeTab,
  onSelectTab,
  streak,
  isDark,
  onToggleTheme,
  syncMode,
  onExport,
  onImport,
  onReset,
}: HeaderProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const streakPad = String(streak).padStart(2, '0');

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex items-center justify-between gap-2 py-2.5 sm:py-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <span className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--card)]">
              <span className="ndot ndot-live" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="sm:hidden inline-flex items-center" aria-hidden="true">
                  <span className="ndot ndot-live" />
                </span>
                <h1 className="font-dot text-lg sm:text-xl font-bold leading-none tracking-wider whitespace-nowrap">
                  DEVSTRIDE
                </h1>
              </div>
              <p className="font-mono-label text-[var(--muted)] mt-1 truncate hidden sm:block">
                {formatDisplayDate()} // {syncMode === 'server' ? 'API LIVE' : 'LOCAL'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <div
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-2.5 sm:px-3 py-1 font-mono text-[11px] font-medium tabular uppercase tracking-wider"
              aria-label={`Current streak: ${streak} days`}
            >
              <span className="ndot" aria-hidden="true" />
              <span>{streakPad}D</span>
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              className="btn-ghost p-2"
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDark ? 'Light mode' : 'Dark mode'}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onExport}
              className="btn-ghost p-2 hidden sm:inline-flex"
              aria-label="Export backup JSON"
              title="Export JSON backup"
            >
              <Download className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="btn-ghost p-2 hidden sm:inline-flex"
              aria-label="Import backup JSON"
              title="Import JSON backup"
            >
              <Upload className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onReset}
              className="btn-ghost p-2 text-[var(--primary)]"
              aria-label="Reset workspace data"
              title="Reset data"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImport(file);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        <nav
          role="tablist"
          aria-label="Workspace sections"
          className="flex gap-1 overflow-x-auto no-scrollbar -mb-px"
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const selected = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                id={`tab-${id}`}
                aria-selected={selected}
                aria-controls={`panel-${id}`}
                tabIndex={selected ? 0 : -1}
                className="tab-btn"
                onClick={() => onSelectTab(id)}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
