import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import {
  Activity,
  Crosshair,
  FolderOpen,
  Home,
  Lock,
  Menu,
  Radio,
  RotateCcw,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';
import { AudioControl } from '../components/AudioControl';
import { DiceRollToast } from '../components/DiceRollToast';
import { ProviderQuickSwitcher } from '../components/ProviderQuickSwitcher';
import type { GenreShellProps, RiskLevel, StatDefinition } from '../engine/types';

function riskBadge(risk: RiskLevel): { label: string; className: string } {
  switch (risk) {
    case 'low':
      return {
        label: 'LOW RISK',
        className: 'border-emerald-500/40 bg-emerald-950/35 text-emerald-300',
      };
    case 'medium':
      return {
        label: 'MODERATE',
        className: 'border-amber-500/45 bg-amber-950/35 text-amber-300',
      };
    case 'high':
      return {
        label: 'HIGH RISK',
        className: 'border-red-500/60 bg-red-950/45 text-red-300',
      };
  }
}

function isStatCritical(stat: StatDefinition, value: number): boolean {
  if (stat.criticalThreshold === undefined) return false;
  return stat.displayMode === 'inverted-bar'
    ? value >= stat.criticalThreshold
    : value <= stat.criticalThreshold;
}

function TacticalGauge({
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
    <div className="flex gap-[2px]">
      {Array.from({ length: segments }).map((_, idx) => {
        const active = idx < filled;
        const barColor = !active
          ? 'bg-zinc-800/80'
          : critical
            ? 'bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.65)]'
            : midWarning
              ? 'bg-amber-400 shadow-[0_0_5px_rgba(251,191,36,0.35)]'
              : 'bg-emerald-400/90';
        return (
          <span
            key={idx}
            className={`h-2.5 flex-1 rounded-[1px] transition-colors ${barColor}`}
          />
        );
      })}
    </div>
  );
}

const BEARINGS = ['000°', '090°', '180°', '270°', '360°'];

export function TacticalShell({
  genre,
  gameState,
  isLoading,
  error,
  lastRoll,
  providerStore,
  onSwitchPreset,
  onSubmitAction,
  onRetry,
  onCancel,
  onDismissError,
  onOpenSettings,
  onOpenSaves,
  onReturnTitle,
  onNewCampaign,
}: GenreShellProps) {
  const [customInput, setCustomInput] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  const latestTurn = gameState.history[gameState.history.length - 1];
  const isRunEnded = Boolean(gameState.isGameOver || latestTurn?.choices?.length === 0);
  const statMap = new Map(genre.initialStats.map((s) => [s.key, s]));

  const isGeneralQuarters = genre.initialStats.some((stat) => {
    const val = gameState.stats[stat.key] ?? stat.initial;
    return isStatCritical(stat, val);
  });

  const accentStyle = {
    '--genre-accent': genre.accentColor ?? '#ef4444',
  } as CSSProperties;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [gameState.history.length, isLoading, error]);

  useEffect(() => {
    if (!isLoading) {
      setElapsedSeconds(0);
      return;
    }
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isLoading]);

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
      className="tactical-bg font-tactical-body relative flex h-dvh flex-col overflow-hidden overscroll-y-none text-[#e5e7eb] selection:bg-red-500/30 selection:text-white"
    >
      {/* Top NATO Classification Strip */}
      <div className="relative z-40 flex h-7 shrink-0 items-center justify-between border-b border-[rgba(239,68,68,0.22)] bg-[#06070a] px-3 sm:px-5">
        <span className="font-tactical-display text-[11px] font-semibold uppercase tracking-[0.22em] text-red-400/90">
          NATO SECRET // EYES ONLY // NOFORN
        </span>
        <span
          className={`font-tactical-display inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] ${
            isGeneralQuarters
              ? 'gq-badge-pulse border-red-500 bg-red-950/75 text-red-200'
              : 'border-red-500/30 bg-red-950/25 text-red-300/90'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isGeneralQuarters ? 'bg-red-400' : 'bg-red-500/80'
            }`}
          />
          {isGeneralQuarters ? 'BATTLE STATIONS TORPEDO' : 'RIGGED FOR ULTRA-QUIET'}
        </span>
      </div>

      {/* Tactical C2 Header */}
      <header className="relative z-40 shrink-0 border-b border-[rgba(239,68,68,0.22)] bg-[#0a0c10]/95 backdrop-blur-sm">
        <div className="flex h-12 items-center justify-between gap-2 px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="rounded-[2px] border border-[rgba(239,68,68,0.28)] p-1 text-zinc-300 hover:bg-red-950/35 hover:text-white lg:hidden"
              aria-label="Toggle tactical sidebar"
            >
              {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <Crosshair
              className="h-4 w-4 shrink-0"
              style={{ color: 'var(--genre-accent)' }}
            />
            <span className="font-tactical-display truncate text-lg font-bold uppercase tracking-[0.14em] text-zinc-100 sm:text-xl">
              {genre.title}
            </span>
            <span className="font-mono-crt hidden text-[11px] text-zinc-500 sm:inline">
              // TURN {String(gameState.turn).padStart(2, '0')}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <ProviderQuickSwitcher
              store={providerStore}
              onSelectPreset={onSwitchPreset}
              onOpenSettings={onOpenSettings}
              variant="tactical"
            />
            <AudioControl shell={genre.shellPreset} variant="tactical" />
            <button
              type="button"
              onClick={onOpenSaves}
              className="font-tactical-display inline-flex items-center gap-1.5 rounded-[2px] border border-[rgba(239,68,68,0.25)] px-2 py-1 text-xs font-medium uppercase tracking-[0.12em] text-zinc-300 transition hover:border-red-400/60 hover:bg-red-950/30 hover:text-white"
            >
              <FolderOpen className="h-3.5 w-3.5 text-zinc-400" />
              <span className="hidden sm:inline">Logs</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="font-tactical-display inline-flex items-center gap-1.5 rounded-[2px] border border-[rgba(239,68,68,0.25)] px-2 py-1 text-xs font-medium uppercase tracking-[0.12em] text-zinc-300 transition hover:border-red-400/60 hover:bg-red-950/30 hover:text-white"
              title="Configure Providers"
            >
              <Settings className="h-3.5 w-3.5 text-zinc-400" />
              <span className="hidden sm:inline">Config</span>
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="rounded-[2px] border border-[rgba(239,68,68,0.25)] p-1.5 text-zinc-400 transition hover:border-red-400/60 hover:bg-red-950/30 hover:text-white"
              title="Return to Title"
              aria-label="Return to Title"
            >
              <Home className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Passive Sonar Waterfall & Bearing Grid Strip */}
        <div
          className="relative overflow-hidden border-t border-[rgba(239,68,68,0.16)] bg-[#06080b]"
          aria-hidden="true"
        >
          <div className="sonar-waterfall-strip relative h-6 w-full">
            <svg
              className="absolute inset-0 h-full w-full opacity-55"
              preserveAspectRatio="none"
              viewBox="0 0 1000 24"
            >
              <line x1="0" y1="23" x2="1000" y2="23" stroke="rgba(239,68,68,0.35)" strokeWidth="1" />
              {[0, 125, 250, 375, 500, 625, 750, 875, 1000].map((x) => (
                <line
                  key={x}
                  x1={x}
                  y1={x % 250 === 0 ? 13 : 17}
                  x2={x}
                  y2="23"
                  stroke="rgba(248,113,113,0.45)"
                  strokeWidth="1"
                />
              ))}
              {/* Subtle transient contact blip near bearing 295° (~819px) */}
              <circle cx="819" cy="11" r="2.2" fill="var(--genre-accent)" opacity="0.9" />
              <line x1="819" y1="0" x2="819" y2="23" stroke="var(--genre-accent)" strokeWidth="0.7" opacity="0.35" strokeDasharray="2 2" />
            </svg>
            <div className="font-mono-crt relative flex h-full items-center justify-between px-3 text-[9px] tracking-[0.14em] text-red-300/60 sm:px-5">
              {BEARINGS.map((deg) => (
                <span key={deg}>{deg}</span>
              ))}
            </div>
          </div>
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

        {/* Tactical Telemetry Sidebar */}
        <aside
          className={`scroll-tactical fixed inset-y-0 left-0 z-40 flex h-full w-72 shrink-0 flex-col overflow-y-auto overscroll-y-contain border-r border-[rgba(239,68,68,0.22)] bg-[#090b0f]/98 p-4 transition-transform lg:static lg:z-auto lg:translate-x-0 lg:bg-[#090b0f]/75 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="mb-4 flex items-center justify-between border-b border-[rgba(239,68,68,0.2)] pb-2.5">
            <span className="font-tactical-display flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-red-400">
              <Activity className="h-3.5 w-3.5" />
              Tactical Telemetry
            </span>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white lg:hidden"
              aria-label="Close tactical sidebar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Dynamic Stats */}
          <div className="space-y-4">
            {genre.initialStats.map((stat) => {
              const val = gameState.stats[stat.key] ?? stat.initial;
              const inverted = stat.displayMode === 'inverted-bar';
              const critical = isStatCritical(stat, val);

              if (stat.displayMode === 'currency' || stat.displayMode === 'counter') {
                return (
                  <div
                    key={stat.key}
                    className="rounded-[2px] border border-[rgba(239,68,68,0.2)] bg-[#0d1016] px-3 py-2.5"
                  >
                    <div className="font-tactical-display text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
                      {stat.label}
                    </div>
                    <div
                      className={`font-mono-crt mt-1 text-lg font-bold tabular-nums ${
                        critical ? 'text-red-400' : 'text-zinc-100'
                      }`}
                    >
                      {stat.displayMode === 'currency'
                        ? `$${val}`
                        : `${val}${stat.unit ?? ''}`}
                    </div>
                  </div>
                );
              }

              return (
                <div key={stat.key} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-tactical-display text-xs font-semibold uppercase tracking-[0.16em] text-zinc-300">
                      {stat.label}
                      {inverted ? ' ↑' : ''}
                    </span>
                    <span
                      className={`font-mono-crt text-xs font-bold tabular-nums ${
                        critical ? 'text-red-400' : 'text-zinc-100'
                      }`}
                    >
                      {val}
                      {stat.unit ?? ''}
                    </span>
                  </div>
                  <TacticalGauge
                    value={val}
                    min={stat.min}
                    max={stat.max}
                    critical={critical}
                    inverted={inverted}
                  />
                </div>
              );
            })}
          </div>

          {/* Inventory */}
          <div className="mt-7">
            <h3 className="font-tactical-display mb-2.5 flex items-center gap-1.5 border-b border-[rgba(239,68,68,0.18)] pb-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-red-400/90">
              <Lock className="h-3.5 w-3.5" />
              Classified Assets / Gear
            </h3>
            {gameState.inventory.length === 0 ? (
              <p className="font-mono-crt text-[11px] text-zinc-500">
                NONE LOGGED
              </p>
            ) : (
              <ul className="space-y-1.5">
                {gameState.inventory.map((item) => (
                  <li
                    key={item}
                    className="rounded-[2px] border border-zinc-800/90 bg-[#0d1016] px-2.5 py-1.5 text-xs text-zinc-200"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Active Flags */}
          <div className="mt-7">
            <h3 className="font-tactical-display mb-2.5 flex items-center gap-1.5 border-b border-[rgba(239,68,68,0.18)] pb-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-red-400/90">
              <Radio className="h-3.5 w-3.5" />
              Active Intel / Flags
            </h3>
            {Object.keys(gameState.flags).length === 0 ? (
              <p className="font-mono-crt text-[11px] text-zinc-500">
                NO ACTIVE INTEL
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(gameState.flags).map(([key, val]) => (
                  <span
                    key={key}
                    className="font-mono-crt rounded-[2px] border border-[rgba(239,68,68,0.22)] bg-[#0d1016] px-2 py-0.5 text-[10px] text-zinc-300"
                  >
                    {key}: <span className="text-red-300">{String(val)}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Main Briefing Area */}
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <div
            ref={scrollRef}
            className="scroll-tactical min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 py-6 sm:px-8"
          >
            <div className="mx-auto max-w-3xl space-y-6">
              {gameState.history.map((entry) => {
                const statChanges = entry.stateDelta?.stats
                  ? Object.entries(entry.stateDelta.stats).filter(([, v]) => v !== 0)
                  : [];

                return (
                  <article
                    key={`${entry.turn}-${entry.timestamp}`}
                    className="space-y-3.5 rounded-[2px] border border-[rgba(239,68,68,0.18)] bg-[#0c0f14]/88 p-5 shadow-lg"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/90 pb-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="font-tactical-display rounded-[2px] border border-red-500/35 bg-red-950/35 px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.18em]"
                          style={{ color: 'var(--genre-accent)' }}
                        >
                          WATCH LOG // TURN {String(entry.turn).padStart(2, '0')}
                        </span>
                        <span className="font-mono-crt text-[11px] text-zinc-400">
                          {entry.actionSource === 'opening'
                            ? 'PATROL BRIEFING'
                            : entry.actionText}
                        </span>
                      </div>
                      {entry.diceRoll && (
                        <DiceRollToast
                          roll={entry.diceRoll}
                          variant="tactical"
                          compact
                        />
                      )}
                    </div>

                    <div className="space-y-3.5 text-[15px] leading-[1.72] text-[#e5e7eb]">
                      {entry.narrative.split(/\n\s*\n/).map((para, i) => (
                        <p key={i}>{para}</p>
                      ))}
                    </div>

                    {(statChanges.length > 0 ||
                      (entry.stateDelta?.addItems?.length ?? 0) > 0) && (
                      <div className="flex flex-wrap gap-2 border-t border-zinc-800/80 pt-3">
                        {statChanges.map(([key, val]) => {
                          const statDef = statMap.get(key);
                          const inverted = statDef?.displayMode === 'inverted-bar';
                          const good = inverted ? val < 0 : val > 0;
                          return (
                            <span
                              key={key}
                              className={`font-mono-crt rounded-[2px] border px-2 py-0.5 text-[10px] uppercase tracking-wider ${
                                good
                                  ? 'border-emerald-500/40 bg-emerald-950/25 text-emerald-300'
                                  : 'border-red-500/45 bg-red-950/30 text-red-300'
                              }`}
                            >
                              {statDef?.label ?? key} {val > 0 ? `+${val}` : val}
                            </span>
                          );
                        })}
                        {entry.stateDelta?.addItems?.map((item) => (
                          <span
                            key={item}
                            className="font-mono-crt rounded-[2px] border border-red-500/40 bg-red-950/25 px-2 py-0.5 text-[10px] uppercase tracking-wider text-red-200"
                          >
                            + {item}
                          </span>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}

              {/* Loading State */}
              {isLoading && (
                <div className="space-y-3 rounded-[2px] border border-[rgba(239,68,68,0.3)] bg-[#0c0f14]/90 p-4">
                  {lastRoll && <DiceRollToast roll={lastRoll} variant="tactical" />}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-zinc-200">
                      <Radio
                        className="h-3.5 w-3.5 animate-pulse"
                        style={{ color: 'var(--genre-accent)' }}
                      />
                      <span className="font-tactical-display uppercase tracking-[0.16em]">
                        Awaiting Acoustic Plot / Fleet Relay
                      </span>
                      <span className="font-mono-crt text-[11px] text-zinc-400">
                        {String(elapsedSeconds).padStart(2, '0')}s
                      </span>
                    </div>
                    {onCancel && (
                      <button
                        type="button"
                        onClick={onCancel}
                        className="font-tactical-display rounded-[2px] border border-zinc-700 bg-zinc-900 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-300 transition hover:border-red-400/60 hover:text-white"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Inline Error Banner */}
              {error && (
                <div className="rounded-[2px] border border-red-500/60 bg-red-950/45 p-4 text-xs text-red-100">
                  <div className="font-tactical-display mb-1.5 flex items-center gap-1.5 text-sm font-bold uppercase tracking-[0.16em] text-red-300">
                    <ShieldAlert className="h-4 w-4" />
                    Comms Link Fault
                  </div>
                  <p className="mb-3 leading-relaxed text-red-100/90">{error}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={onRetry}
                      className="font-tactical-display inline-flex items-center gap-1.5 rounded-[2px] border border-red-400/70 bg-red-500/20 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-red-100 hover:bg-red-500/30"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Retry
                    </button>
                    {onDismissError && (
                      <button
                        type="button"
                        onClick={onDismissError}
                        className="font-tactical-display rounded-[2px] border border-zinc-600 bg-zinc-900/70 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-zinc-300 hover:bg-zinc-800 hover:text-white"
                      >
                        Dismiss
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Game-Over Banner */}
              {isRunEnded && (
                <div className="rounded-[2px] border border-red-500/70 bg-red-950/40 p-6 text-center">
                  <p className="font-tactical-display text-lg font-bold uppercase tracking-[0.2em] text-red-300">
                    PATROL TERMINATED // AFTER-ACTION SUMMARY
                  </p>
                  {gameState.gameOverReason && (
                    <p className="mt-2 text-sm text-zinc-200">
                      {gameState.gameOverReason}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={onNewCampaign}
                    className="font-tactical-display mt-4 rounded-[2px] border border-red-400/80 bg-red-500/20 px-5 py-2 text-xs font-bold uppercase tracking-[0.18em] text-white transition hover:bg-red-500/35"
                  >
                    Start New Patrol
                  </button>
                </div>
              )}

            </div>
          </div>

          {/* Tactical Order Entry Footer */}
          <footer className="shrink-0 border-t border-[rgba(239,68,68,0.22)] bg-[#090b0f]/95 px-4 py-4 sm:px-8">
            <div className="mx-auto max-w-3xl space-y-3">
              {!isRunEnded && latestTurn?.choices && latestTurn.choices.length > 0 && (
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {latestTurn.choices.map((choice, idx) => {
                    const riskMeta = riskBadge(choice.risk);
                    const ordCode = `CONN-${String(idx + 1).padStart(2, '0')}`;
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        disabled={isLoading || isRunEnded}
                        onClick={() => onSubmitAction(choice.label, choice.risk, 'choice')}
                        className="group flex flex-col justify-between gap-2 rounded-[2px] border border-[rgba(239,68,68,0.24)] bg-[#0d1016] px-3 py-2.5 text-left transition hover:border-red-400 hover:bg-red-950/30 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="font-mono-crt text-[10px] font-bold tracking-wider"
                            style={{ color: 'var(--genre-accent)' }}
                          >
                            {ordCode}
                          </span>
                          <span
                            className={`font-tactical-display rounded-[2px] border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${riskMeta.className}`}
                          >
                            {riskMeta.label}
                          </span>
                        </div>
                        <span className="text-xs leading-snug text-zinc-200 group-hover:text-white">
                          {choice.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <form onSubmit={handleCustomSubmit} className="flex items-center gap-2">
                <div className="flex flex-1 items-center rounded-[2px] border border-[rgba(239,68,68,0.3)] bg-[#06070a] px-3 py-2 focus-within:border-red-400 focus-within:shadow-[0_0_0_1px_rgba(239,68,68,0.25)]">
                  <input
                    type="text"
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    disabled={isLoading || isRunEnded}
                    placeholder={
                      isRunEnded
                        ? 'PATROL TERMINATED — START A NEW PATROL ABOVE'
                        : 'CONN // ISSUE ORDER TO WATCH TEAM...'
                    }
                    className="font-mono-crt w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none sm:text-[13px]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading || isRunEnded || !customInput.trim()}
                  className="font-tactical-display shrink-0 rounded-[2px] border border-red-500/65 bg-red-950/45 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-red-100 transition hover:bg-red-500/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Transmit
                </button>
              </form>
            </div>
          </footer>
        </main>
      </div>

      {/* Bottom NATO Classification Strip */}
      <footer className="relative z-20 flex h-6 shrink-0 items-center justify-center border-t border-[rgba(239,68,68,0.22)] bg-[#06070a] px-4">
        <span className="font-tactical-display text-[10px] font-semibold uppercase tracking-[0.26em] text-red-400/75">
          NATO SECRET // EYES ONLY // NOFORN
        </span>
      </footer>
    </div>
  );
}
