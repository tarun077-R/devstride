import { useRef } from 'react';
import {
  Code2,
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
  Flame,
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

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--card)]/95 backdrop-blur">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex items-center justify-between gap-3 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-fg)]">
              <Code2 className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="text-base font-semibold tracking-tight leading-tight truncate">
                DevStride
              </h1>
              <p className="text-xs text-[var(--muted)] truncate">
                {formatDisplayDate()} · {syncMode === 'server' ? 'API Synced' : 'Local Mode'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="badge badge-warning tabular gap-1" aria-label={`Current streak: ${streak} days`}>
              <Flame className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{streak}d</span>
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
              className="btn-ghost p-2 text-[var(--error)]"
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
          className="flex gap-1 overflow-x-auto -mb-px"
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
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
