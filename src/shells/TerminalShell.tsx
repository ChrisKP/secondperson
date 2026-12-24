import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import {
  Activity,
  ChevronRight,
  FolderOpen,
  Home,
  Menu,
  Package,
  Radio,
  RotateCcw,
  Settings,
  Terminal,
  X,
} from 'lucide-react';
import { AudioControl } from '../components/AudioControl';
import { DiceRollToast } from '../components/DiceRollToast';
import { ProviderQuickSwitcher } from '../components/ProviderQuickSwitcher';
import type { GenreShellProps, RiskLevel, StatDefinition } from '../engine/types';

function riskStyle(risk: RiskLevel): string {
  switch (risk) {
    case 'low':
      return 'border-emerald-500/40 text-emerald-300';
    case 'medium':
      return 'border-amber-400/50 text-amber-300';
    case 'high':
      return 'border-red-500/60 text-red-300';
  }
}

function isStatCritical(stat: StatDefinition, value: number): boolean {
  if (stat.criticalThreshold === undefined) return false;
  return stat.displayMode === 'inverted-bar'
    ? value >= stat.criticalThreshold
    : value <= stat.criticalThreshold;
}

function SegmentedBar({
  value,
  min,
  max,
  critical,
  inverted,
}: {
  value: number;
  min: number;
  max: number;
  critical: boolean;
  inverted: boolean;
}) {
  const segments = 16;
  const pct = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
  const filled = Math.round(pct * segments);
  const midWarning = inverted ? pct >= 0.45 : pct < 0.5;

  return (
    <div className="flex gap-[3px]">
      {Array.from({ length: segments }).map((_, idx) => {
        const active = idx < filled;
        const barColor = !active
          ? 'bg-emerald-950/70'
          : critical
            ? 'bg-red-400 shadow-[0_0_6px_rgba(248,113,113,0.65)]'
            : midWarning
              ? 'bg-amber-400 shadow-[0_0_5px_rgba(251,191,36,0.45)]'
              : 'bg-emerald-400 shadow-[0_0_5px_rgba(52,211,153,0.45)]';
        return (
          <span key={idx} className={`h-2.5 flex-1 rounded-[1px] transition-colors ${barColor}`} />
        );
      })}
    </div>
  );
}

export function TerminalShell({
  genre,
  gameState,
  isLoading,
  error,
  lastRoll,
  providerStore,
  onSwitchPreset,
  onSubmitAction,
  onRetry,
  onOpenSettings,
  onOpenSaves,
  onReturnTitle,
  onNewCampaign,
}: GenreShellProps) {
  const [customInput, setCustomInput] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const latestTurn = gameState.history[gameState.history.length - 1];
  const isRunEnded = Boolean(gameState.isGameOver || latestTurn?.choices?.length === 0);
  const statMap = new Map(genre.initialStats.map((s) => [s.key, s]));

  const accentStyle = {
    '--genre-accent': genre.accentColor ?? '#fbbf24',
  } as CSSProperties;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [gameState.history.length, isLoading, error]);

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = customInput.trim();
    if (!text || isLoading || isRunEnded) return;
    setCustomInput('');
    onSubmitAction(text, undefined, 'custom');
  };

  return (
    <div
      style={accentStyle}
      className="font-mono-crt crt-screen-subtle relative flex h-dvh flex-col overflow-hidden overscroll-y-none bg-[#050b08] text-emerald-200 selection:bg-emerald-500/30 selection:text-emerald-100"
    >
      {/* CRT overlays */}
      <div className="crt-scanlines fixed inset-0 z-30 opacity-45" />
      <div className="crt-vignette fixed inset-0 z-30" />

      {/* Top telemetry header */}
      <header className="relative z-40 flex h-12 shrink-0 items-center justify-between border-b border-emerald-500/25 bg-[#07110c]/95 px-3 sm:px-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="rounded border border-emerald-500/30 p-1 text-emerald-300 hover:bg-emerald-500/10 lg:hidden"
            aria-label="Toggle telemetry sidebar"
          >
            {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4" style={{ color: 'var(--genre-accent)' }} />
            <span className="crt-glow text-xs font-bold tracking-[0.2em] text-emerald-300 uppercase sm:text-sm">
              {genre.title}
            </span>
            <span className="hidden text-[11px] text-emerald-500/80 sm:inline">
              // TURN {String(gameState.turn).padStart(2, '0')}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <ProviderQuickSwitcher
            store={providerStore}
            onSelectPreset={onSwitchPreset}
            onOpenSettings={onOpenSettings}
            variant="terminal"
          />
          <AudioControl shell={genre.shellPreset} variant="terminal" />
          <button
            type="button"
            onClick={onOpenSaves}
            className="inline-flex items-center gap-1.5 rounded border border-emerald-500/30 px-2 py-1 text-[11px] uppercase tracking-wider text-emerald-300 hover:bg-emerald-500/10"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Logs</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 rounded border border-emerald-500/30 px-2 py-1 text-[11px] uppercase tracking-wider text-emerald-300 hover:bg-emerald-500/10"
          >
            <Settings className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Config</span>
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="inline-flex items-center gap-1.5 rounded border border-emerald-500/25 px-2 py-1 text-[11px] uppercase tracking-wider text-emerald-400/80 hover:bg-emerald-500/10"
            title="Return to Title"
          >
            <Home className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
        {/* Mobile drawer backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/70 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Telemetry sidebar */}
        <aside
          className={`${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          } scroll-terminal fixed inset-y-12 left-0 z-40 h-full w-72 shrink-0 overflow-y-auto overscroll-y-contain border-r border-emerald-500/25 bg-[#060f0b]/95 p-4 transition-transform lg:static lg:z-auto lg:translate-x-0`}
        >
          <div className="mb-5">
            <div
              className="mb-3 flex items-center gap-2 text-[10px] font-semibold tracking-[0.22em] uppercase"
              style={{ color: 'var(--genre-accent)' }}
            >
              <Activity className="h-3.5 w-3.5" />
              Telemetry
            </div>
            <div className="space-y-4">
              {genre.initialStats.map((stat) => {
                const val = gameState.stats[stat.key] ?? stat.initial;
                const critical = isStatCritical(stat, val);
                const inverted = stat.displayMode === 'inverted-bar';
                const isBar = stat.displayMode === 'bar' || inverted;
                const formatted =
                  stat.displayMode === 'currency'
                    ? `$${val}`
                    : `${val}${stat.unit ?? ''}`;

                return (
                  <div key={stat.key} className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="tracking-wider text-emerald-300/90 uppercase">
                        {stat.label}
                        {inverted ? ' ↑' : ''}
                      </span>
                      <span
                        className={`font-bold tabular-nums ${
                          critical ? 'text-red-400' : 'text-emerald-300'
                        }`}
                      >
                        {formatted}
                      </span>
                    </div>
                    {isBar ? (
                      <SegmentedBar
                        value={val}
                        min={stat.min}
                        max={stat.max}
                        critical={critical}
                        inverted={inverted}
                      />
                    ) : (
                      <div className="border-b border-dashed border-emerald-500/25 pb-1 text-[10px] tracking-widest text-emerald-500/80 uppercase">
                        {stat.displayMode === 'currency' ? 'CREDIT READOUT' : `RANGE ${stat.min}..${stat.max}`}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="my-5 border-t border-emerald-500/20" />

          <div className="mb-5">
            <div
              className="mb-2.5 flex items-center gap-2 text-[10px] font-semibold tracking-[0.22em] uppercase"
              style={{ color: 'var(--genre-accent)' }}
            >
              <Package className="h-3.5 w-3.5" />
              Inventory ({gameState.inventory.length})
            </div>
            {gameState.inventory.length === 0 ? (
              <p className="text-xs text-emerald-600">EMPTY MANIFEST</p>
            ) : (
              <ul className="space-y-1.5">
                {gameState.inventory.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 rounded border border-emerald-500/20 bg-emerald-950/25 px-2.5 py-1.5 text-[11px] text-emerald-200/90"
                  >
                    <span className="mt-0.5 text-emerald-500">▸</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {Object.keys(gameState.flags).length > 0 && (
            <>
              <div className="my-5 border-t border-emerald-500/20" />
              <div className="mb-5">
                <div className="mb-2.5 text-[10px] font-semibold tracking-[0.22em] text-emerald-500 uppercase">
                  System Flags
                </div>
                <div className="space-y-1 text-[11px]">
                  {Object.entries(gameState.flags).map(([k, v]) => (
                    <div
                      key={k}
                      className="flex items-center justify-between gap-2 border-b border-emerald-500/10 py-1"
                    >
                      <span className="truncate text-emerald-400/80">{k}</span>
                      <span
                        className="shrink-0"
                        style={{ color: 'var(--genre-accent)' }}
                      >
                        {String(v).toUpperCase()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {gameState.storySummary && (
            <>
              <div className="my-5 border-t border-emerald-500/20" />
              <div>
                <div className="mb-2 text-[10px] font-semibold tracking-[0.22em] text-emerald-500 uppercase">
                  Story Ledger
                </div>
                <p className="text-[11px] leading-relaxed whitespace-pre-wrap text-emerald-300/75">
                  {gameState.storySummary}
                </p>
              </div>
            </>
          )}
        </aside>

        {/* Terminal log + command deck */}
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <div
            ref={scrollRef}
            className="scroll-terminal min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 py-5 sm:px-8"
          >
            <div className="mx-auto max-w-3xl space-y-6">
              {gameState.history.map((entry) => {
                const statChanges = entry.stateDelta?.stats
                  ? Object.entries(entry.stateDelta.stats).filter(([, v]) => v !== 0)
                  : [];
                return (
                  <article
                    key={`${entry.turn}-${entry.timestamp}`}
                    className="space-y-3 border-l-2 border-emerald-500/25 pl-4"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span style={{ color: 'var(--genre-accent)' }}>
                        [{String(entry.turn).padStart(2, '0')}]
                      </span>
                      <span className="text-emerald-400/80 uppercase tracking-wider">
                        {entry.actionSource === 'opening'
                          ? 'SESSION_INIT'
                          : `CMD: ${entry.actionText}`}
                      </span>
                      {entry.diceRoll && (
                        <DiceRollToast roll={entry.diceRoll} variant="crt" compact />
                      )}
                    </div>

                    <div className="space-y-3 text-[13.5px] leading-[1.7] text-emerald-100/90 sm:text-sm">
                      {entry.narrative.split(/\n\s*\n/).map((para, i) => (
                        <p key={i}>{para}</p>
                      ))}
                    </div>

                    {(statChanges.length > 0 ||
                      (entry.stateDelta?.addItems?.length ?? 0) > 0) && (
                      <div className="flex flex-wrap gap-2 pt-1 text-[10px] tracking-wider uppercase">
                        {statChanges.map(([key, val]) => {
                          const inverted = statMap.get(key)?.displayMode === 'inverted-bar';
                          const good = inverted ? val < 0 : val > 0;
                          return (
                            <span
                              key={key}
                              className={`rounded border px-1.5 py-0.5 ${
                                good
                                  ? 'border-emerald-500/40 text-emerald-300'
                                  : 'border-red-500/40 text-red-300'
                              }`}
                            >
                              {key} {val > 0 ? `+${val}` : val}
                            </span>
                          );
                        })}
                        {entry.stateDelta?.addItems?.map((item) => (
                          <span
                            key={item}
                            className="rounded border px-1.5 py-0.5"
                            style={{
                              borderColor: 'var(--genre-accent)',
                              color: 'var(--genre-accent)',
                            }}
                          >
                            + {item}
                          </span>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}

              {isLoading && (
                <div className="space-y-2 border-l-2 border-amber-400/50 pl-4 py-2">
                  {lastRoll && <DiceRollToast roll={lastRoll} variant="crt" />}
                  <div
                    className="flex items-center gap-2 text-xs"
                    style={{ color: 'var(--genre-accent)' }}
                  >
                    <Terminal className="h-3.5 w-3.5 animate-pulse" />
                    <span>TRANSMITTING TELEMETRY...</span>
                    <span
                      className="crt-cursor inline-block h-3.5 w-2"
                      style={{ backgroundColor: 'var(--genre-accent)' }}
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="rounded border border-red-500/60 bg-red-950/40 p-3 text-xs text-red-200">
                  <div className="mb-2 font-bold uppercase tracking-wider text-red-300">
                    Uplink Error
                  </div>
                  <p className="mb-3 leading-relaxed">{error}</p>
                  <button
                    type="button"
                    onClick={onRetry}
                    className="inline-flex items-center gap-1.5 rounded border border-red-400/60 px-3 py-1 text-[11px] uppercase tracking-wider text-red-200 hover:bg-red-500/20"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Retry Last Command
                  </button>
                </div>
              )}

              {isRunEnded && (
                <div className="rounded border border-red-500/70 bg-red-950/50 p-4 text-center">
                  <p className="crt-amber-glow text-sm font-bold uppercase tracking-[0.2em] text-red-300">
                    RUN ENDED{gameState.gameOverReason ? ` — ${gameState.gameOverReason}` : ''}
                  </p>
                  <button
                    type="button"
                    onClick={onNewCampaign}
                    className="mt-3 rounded border border-emerald-400/60 bg-emerald-950/60 px-4 py-1.5 text-xs uppercase tracking-wider text-emerald-200 hover:bg-emerald-500/20"
                  >
                    Start New Run
                  </button>
                </div>
              )}

            </div>
          </div>

          {/* Command deck */}
          <footer className="shrink-0 border-t border-emerald-500/25 bg-[#060f0b]/95 px-4 py-4 sm:px-8">
            <div className="mx-auto max-w-3xl space-y-3">
              {!isRunEnded && latestTurn?.choices && latestTurn.choices.length > 0 && (
                <div className="grid gap-2 sm:grid-cols-3">
                  {latestTurn.choices.map((choice) => (
                    <button
                      key={choice.id}
                      type="button"
                      disabled={isLoading || isRunEnded}
                      onClick={() => onSubmitAction(choice.label, choice.risk, 'choice')}
                      className="group flex flex-col justify-between gap-2 rounded border border-emerald-500/30 bg-[#08150f] px-3 py-2.5 text-left transition hover:border-emerald-400 hover:bg-emerald-950/50 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-[11px] font-bold"
                          style={{ color: 'var(--genre-accent)' }}
                        >
                          [{choice.id.toUpperCase()}]
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[9px] uppercase tracking-wider ${riskStyle(
                            choice.risk
                          )}`}
                        >
                          {choice.risk}
                        </span>
                      </div>
                      <span className="text-xs leading-snug text-emerald-100/90 group-hover:text-emerald-50">
                        {choice.label}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <form onSubmit={handleCustomSubmit} className="flex items-center gap-2">
                <div className="flex flex-1 items-center rounded border border-emerald-500/40 bg-[#040907] px-3 py-2 focus-within:border-emerald-300 focus-within:shadow-[0_0_10px_rgba(52,211,153,0.2)]">
                  <ChevronRight
                    className="mr-1.5 h-4 w-4 shrink-0"
                    style={{ color: 'var(--genre-accent)' }}
                  />
                  <input
                    type="text"
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    disabled={isLoading || isRunEnded}
                    placeholder={
                      isRunEnded
                        ? 'run ended — start a new run above'
                        : 'enter custom command...'
                    }
                    className="w-full bg-transparent text-xs text-emerald-100 placeholder:text-emerald-700 focus:outline-none sm:text-sm"
                  />
                  {!customInput && !isLoading && !isRunEnded && (
                    <span className="crt-cursor ml-1 inline-block h-4 w-2 shrink-0 bg-emerald-400/80" />
                  )}
                </div>
                <button
                  type="submit"
                  disabled={isLoading || isRunEnded || !customInput.trim()}
                  className="shrink-0 rounded border border-emerald-400/60 bg-emerald-950/60 px-4 py-2 text-xs font-bold uppercase tracking-widest text-emerald-200 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Exec
                </button>
              </form>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
