import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import {
  FileText,
  FolderOpen,
  Home,
  Paperclip,
  Pin,
  RotateCcw,
  Settings,
  X,
} from 'lucide-react';
import { AudioControl } from '../components/AudioControl';
import { DiceRollToast } from '../components/DiceRollToast';
import { ProviderQuickSwitcher } from '../components/ProviderQuickSwitcher';
import type { GenreShellProps, RiskLevel, StatDefinition } from '../engine/types';

function riskTagClass(risk: RiskLevel): string {
  switch (risk) {
    case 'low':
      return 'border-[#3e5e46]/45 bg-[#e6efe8] text-[#2a4731]';
    case 'medium':
      return 'border-[#8a611c]/50 bg-[#f6ebd0] text-[#6d4b12]';
    case 'high':
      return 'border-[#8b261d]/60 bg-[#f6dfdb] text-[#7c1f16]';
  }
}

function isStatCritical(stat: StatDefinition, value: number): boolean {
  if (stat.criticalThreshold === undefined) return false;
  return stat.displayMode === 'inverted-bar'
    ? value >= stat.criticalThreshold
    : value <= stat.criticalThreshold;
}

export function CasefileShell({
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
  const [drawerOpen, setDrawerOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const scrollRef = useRef<HTMLDivElement>(null);

  const latestTurn = gameState.history[gameState.history.length - 1];
  const isRunEnded = Boolean(gameState.isGameOver || latestTurn?.choices?.length === 0);
  const statMap = new Map(genre.initialStats.map((s) => [s.key, s]));

  const accentStyle = {
    '--genre-accent': genre.accentColor ?? '#8b261d',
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
      className="noir-desk font-noir-body relative flex h-dvh flex-col overflow-hidden overscroll-y-none text-[#241c15]"
    >
      {/* Manila dossier top header */}
      <header className="relative z-40 flex h-14 shrink-0 items-center justify-between border-b border-[#5b4634]/60 bg-[#231b15]/95 px-4 text-[#f0e5cc] shadow-md sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex flex-col leading-none">
            <span className="font-noir-display text-lg tracking-wider text-[#f3e7cb]">
              {genre.title}
            </span>
            <span className="mt-0.5 text-[10px] uppercase tracking-[0.2em] text-[#b9a37d]">
              Case File · Entry {gameState.turn}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ProviderQuickSwitcher
            store={providerStore}
            onSelectPreset={onSwitchPreset}
            onOpenSettings={onOpenSettings}
            variant="casefile"
          />
          <AudioControl shell={genre.shellPreset} variant="casefile" />
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded border border-[#967950] bg-[#36291e] px-2.5 py-1 text-[11px] uppercase tracking-wider text-[#f0e2c2] hover:bg-[#463526]"
          >
            <Pin className="h-3.5 w-3.5 text-[#d4a85a]" />
            <span className="hidden sm:inline">Evidence</span>
            <span
              className="rounded px-1.5 text-[10px] text-[#fdf6e8]"
              style={{ backgroundColor: 'var(--genre-accent)' }}
            >
              {gameState.inventory.length}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenSaves}
            className="inline-flex items-center gap-1 rounded border border-[#6e563e] px-2 py-1 text-[11px] uppercase tracking-wider text-[#e2d3b5] hover:bg-[#3a2d21]"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Files</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1 rounded border border-[#6e563e] px-2 py-1 text-[11px] uppercase tracking-wider text-[#e2d3b5] hover:bg-[#3a2d21]"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="inline-flex items-center gap-1 rounded border border-[#6e563e] px-2 py-1 text-[11px] uppercase tracking-wider text-[#c9b48c] hover:bg-[#3a2d21]"
            title="Return to Title"
          >
            <Home className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      <div className="relative mx-auto flex min-h-0 w-full max-w-6xl flex-1 gap-5 overflow-hidden px-3 py-4 sm:px-6 sm:py-5">
        {/* Main typewriter manuscript sheet */}
        <main className="noir-paper flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-sm border border-[#b7a178] shadow-[0_14px_40px_rgba(0,0,0,0.45)]">
          {/* Index card stat strip */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-dashed border-[#a68f68] bg-[#e9dcc0]/70 px-5 py-3.5 sm:px-7">
            <div className="flex flex-wrap items-center gap-5 sm:gap-7">
              {genre.initialStats.map((stat) => {
                const val = gameState.stats[stat.key] ?? stat.initial;
                const inverted = stat.displayMode === 'inverted-bar';
                const critical = isStatCritical(stat, val);
                const pct =
                  stat.max > stat.min
                    ? Math.max(0, Math.min(100, ((val - stat.min) / (stat.max - stat.min)) * 100))
                    : 0;

                if (stat.displayMode === 'currency' || stat.displayMode === 'counter') {
                  return (
                    <div
                      key={stat.key}
                      className="min-w-[84px] border-l border-dashed border-[#b7a178] pl-5 first:border-l-0 first:pl-0"
                    >
                      <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#5e4a35]">
                        {stat.label}
                      </div>
                      <div
                        className="mt-0.5 font-noir-display text-lg leading-none tabular-nums"
                        style={{ color: critical ? 'var(--genre-accent)' : '#241c15' }}
                      >
                        {stat.displayMode === 'currency'
                          ? `$${val}`
                          : `${val}${stat.unit ?? ''}`}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={stat.key} className="min-w-[116px]">
                    <div className="flex items-baseline justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#5e4a35]">
                      <span>{inverted ? `${stat.label} ↑` : stat.label}</span>
                      <span
                        className="text-sm font-bold tabular-nums"
                        style={{
                          color: critical
                            ? 'var(--genre-accent)'
                            : inverted && pct >= 45
                              ? '#8f5d14'
                              : '#241c15',
                        }}
                      >
                        {val}
                        {inverted ? `/${stat.max}` : stat.unit ?? ''}
                      </span>
                    </div>
                    <div
                      className={`mt-1 h-1.5 w-full overflow-hidden rounded-full ${
                        inverted ? 'bg-[#ded3be]' : 'bg-[#cbb894]'
                      }`}
                    >
                      <div
                        className="h-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: critical
                            ? 'var(--genre-accent)'
                            : inverted
                              ? pct >= 45
                                ? '#b06d1d'
                                : '#9b7a3c'
                              : '#364d3b',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <span
              className="noir-stamp hidden px-2.5 py-0.5 font-noir-display text-[10px] sm:inline-block"
              style={{
                borderColor: 'var(--genre-accent)',
                color: 'var(--genre-accent)',
              }}
            >
              {isRunEnded ? 'Run Ended' : 'Open File'}
            </span>
          </div>

          {/* Case narrative entries */}
          <div
            ref={scrollRef}
            className="scroll-casefile min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-y-contain px-5 py-6 sm:px-9"
          >
            {gameState.history.map((entry) => {
              const statChanges = entry.stateDelta?.stats
                ? Object.entries(entry.stateDelta.stats).filter(([, v]) => v !== 0)
                : [];
              return (
                <article
                  key={`${entry.turn}-${entry.timestamp}`}
                  className="space-y-3 border-b border-[#d4c3a3] pb-6 last:border-b-0"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1 rounded bg-[#2d231a] px-2 py-0.5 text-[10px] uppercase tracking-wider text-[#f1e5ca]">
                      <FileText className="h-3 w-3" />
                      {entry.turn === 0 ? 'Initial Statement' : `Entry ${entry.turn}`}
                    </span>
                    {entry.actionSource !== 'opening' && (
                      <span className="text-xs italic text-[#5c4833]">
                        &ldquo;{entry.actionText}&rdquo;
                      </span>
                    )}
                    {entry.diceRoll && (
                      <DiceRollToast roll={entry.diceRoll} variant="noir" compact />
                    )}
                  </div>

                  <div className="space-y-3 text-[15px] leading-[1.78] text-[#221a13]">
                    {entry.narrative.split(/\n\s*\n/).map((para, i) => (
                      <p key={i}>{para}</p>
                    ))}
                  </div>

                  {(statChanges.length > 0 ||
                    (entry.stateDelta?.addItems?.length ?? 0) > 0) && (
                    <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
                      {statChanges.map(([k, v]) => {
                        const inverted = statMap.get(k)?.displayMode === 'inverted-bar';
                        const good = inverted ? v < 0 : v > 0;
                        return (
                          <span
                            key={k}
                            className={`rounded border px-2 py-0.5 uppercase tracking-wide ${
                              good
                                ? 'border-[#2f5238]/40 bg-[#e4eee6] text-[#23412b]'
                                : 'border-[#8b261d]/40 bg-[#f6e3df] text-[#7c1f16]'
                            }`}
                          >
                            {k} {v > 0 ? `+${v}` : v}
                          </span>
                        );
                      })}
                      {entry.stateDelta?.addItems?.map((item) => (
                        <span
                          key={item}
                          className="inline-flex items-center gap-1 rounded border border-[#7c5d2c]/45 bg-[#f7ecd2] px-2 py-0.5 text-[#5b4118]"
                        >
                          <Paperclip className="h-3 w-3" />
                          {item}
                        </span>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}

            {isLoading && (
              <div className="space-y-2 rounded border border-dashed border-[#9d855f] bg-[#efe3ca] p-4">
                {lastRoll && <DiceRollToast roll={lastRoll} variant="noir" />}
                <p className="text-xs italic text-[#5c4833]">
                  Typing up the next page of the file...
                </p>
              </div>
            )}

            {error && (
              <div className="rounded border-2 border-[#8b261d]/60 bg-[#f7e5e2] p-4 text-xs text-[#691c15]">
                <p className="font-noir-display text-sm uppercase tracking-wider">
                  Statement Interrupted
                </p>
                <p className="mt-1.5 leading-relaxed">{error}</p>
                <button
                  type="button"
                  onClick={onRetry}
                  className="mt-3 inline-flex items-center gap-1.5 rounded border border-[#8b261d] bg-[#8b261d] px-3 py-1 text-[11px] uppercase tracking-wider text-[#fdf6e8] hover:bg-[#6e1c15]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Retry Entry
                </button>
              </div>
            )}

            {isRunEnded && (
              <div
                className="rounded border-2 bg-[#f5e1dd] p-5 text-center"
                style={{ borderColor: 'var(--genre-accent)' }}
              >
                <p
                  className="noir-stamp inline-block px-3 py-1 font-noir-display text-sm"
                  style={{
                    borderColor: 'var(--genre-accent)',
                    color: 'var(--genre-accent)',
                  }}
                >
                  Run Ended
                </p>
                {gameState.gameOverReason && (
                  <p className="mt-2 text-sm text-[#4a2621]">{gameState.gameOverReason}</p>
                )}
                <button
                  type="button"
                  onClick={onNewCampaign}
                  className="mt-3 rounded border border-[#2d231a] bg-[#2d231a] px-4 py-1.5 text-xs uppercase tracking-wider text-[#f3e7cb] hover:bg-[#413226]"
                >
                  Start New Run
                </button>
              </div>
            )}

          </div>

          {/* Choice slips & typewriter action input */}
          <div className="shrink-0 border-t-2 border-[#b7a178] bg-[#e9dcc0]/80 px-5 py-5 sm:px-9">
            {!isRunEnded && latestTurn?.choices && latestTurn.choices.length > 0 && (
              <div className="mb-4 space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#6a543c]">
                  Next Lead
                </p>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {latestTurn.choices.map((choice) => (
                    <button
                      key={choice.id}
                      type="button"
                      disabled={isLoading || isRunEnded}
                      onClick={() => onSubmitAction(choice.label, choice.risk, 'choice')}
                      className="noir-index-card flex flex-col justify-between gap-2 rounded-sm border border-[#a9926b] px-3.5 py-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#2d231a] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-noir-display text-xs text-[#6c5439]">
                          Lead {choice.id.toUpperCase()}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[9px] uppercase tracking-wider ${riskTagClass(
                            choice.risk
                          )}`}
                        >
                          {choice.risk}
                        </span>
                      </div>
                      <span className="text-xs leading-snug text-[#231b14]">
                        {choice.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleCustomSubmit} className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                disabled={isLoading || isRunEnded}
                placeholder={
                  isRunEnded
                    ? 'Run ended — start a new run above.'
                    : 'Write your own move in the case notes...'
                }
                className="flex-1 rounded-sm border border-[#8e7650] bg-[#fcf8ee] px-3.5 py-2.5 text-sm text-[#231b14] placeholder:text-[#8c7a60] focus:border-[#2d231a] focus:outline-none focus:ring-1 focus:ring-[#2d231a] disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={isLoading || isRunEnded || !customInput.trim()}
                className="shrink-0 rounded-sm border border-[#2d231a] bg-[#2d231a] px-5 py-2.5 font-noir-display text-xs uppercase tracking-[0.18em] text-[#f3e7cb] transition hover:bg-[#443426] disabled:cursor-not-allowed disabled:opacity-45"
              >
                File Move
              </button>
            </form>
          </div>
        </main>

        {/* Pinned Case Notes & Evidence Drawer */}
        {drawerOpen && (
          <>
            <div
              className="fixed inset-0 z-30 bg-black/60 lg:hidden"
              onClick={() => setDrawerOpen(false)}
            />
            <aside className="noir-index-card scroll-casefile fixed inset-y-14 right-0 z-40 h-[calc(100dvh-3.5rem)] w-80 max-w-[85vw] shrink-0 overflow-y-auto overscroll-y-contain rounded-sm border border-[#a9926b] p-4 shadow-[0_12px_30px_rgba(0,0,0,0.4)] lg:static lg:z-auto lg:h-full lg:w-72">
            <div className="mb-3 flex items-center justify-between border-b border-[#b7a178] pb-2">
              <div className="flex items-center gap-2">
                <Pin className="h-4 w-4" style={{ color: 'var(--genre-accent)' }} />
                <h2 className="font-noir-display text-sm tracking-wide text-[#241c15]">
                  Case Notes & Evidence
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="text-[#6a543c] hover:text-[#241c15] lg:hidden"
                aria-label="Close evidence drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-5">
              <h3 className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#6a543c]">
                Physical Evidence
              </h3>
              {gameState.inventory.length === 0 ? (
                <p className="text-xs italic text-[#7c6951]">No items logged yet.</p>
              ) : (
                <ul className="space-y-2">
                  {gameState.inventory.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 rounded-sm border border-[#cbb894] bg-[#fffaf0] px-2.5 py-2 text-xs text-[#2b2118] shadow-xs"
                    >
                      <Paperclip className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7d5e31]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {Object.keys(gameState.flags).length > 0 && (
              <div className="mb-5">
                <h3 className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#6a543c]">
                  Pinned Leads & Flags
                </h3>
                <div className="space-y-1.5 text-xs">
                  {Object.entries(gameState.flags).map(([k, v]) => (
                    <div
                      key={k}
                      className="flex items-center justify-between gap-2 border-b border-dotted border-[#c0aa84] py-1"
                    >
                      <span className="truncate text-[#5c4833]">
                        {k.replace(/_/g, ' ')}
                      </span>
                      <span className="shrink-0 font-bold text-[#2b2118]">
                        {typeof v === 'boolean' ? (v ? 'YES' : 'NO') : v}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {gameState.storySummary && (
              <div>
                <h3 className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#6a543c]">
                  Story Ledger
                </h3>
                <p className="text-xs leading-relaxed whitespace-pre-wrap text-[#3a2d20]">
                  {gameState.storySummary}
                </p>
              </div>
            )}
            </aside>
          </>
        )}
      </div>
    </div>
  );
}
