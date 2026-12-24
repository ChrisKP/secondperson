import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { BookOpen, FolderOpen, Home, RotateCcw, Settings } from 'lucide-react';
import { AudioControl } from '../components/AudioControl';
import { DiceRollToast } from '../components/DiceRollToast';
import { ProviderQuickSwitcher } from '../components/ProviderQuickSwitcher';
import type { GenreShellProps, RiskLevel, StatDefinition } from '../engine/types';

function toRoman(num: number): string {
  if (num === 0) return 'Prologue';
  const map: Array<[number, string]> = [
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = num;
  let res = '';
  for (const [val, sym] of map) {
    while (n >= val) {
      res += sym;
      n -= val;
    }
  }
  return res;
}

function riskLabel(risk: RiskLevel): string {
  switch (risk) {
    case 'low':
      return 'Measured';
    case 'medium':
      return 'Uncertain';
    case 'high':
      return 'Foolhardy';
  }
}

function isStatCritical(stat: StatDefinition, value: number): boolean {
  if (stat.criticalThreshold === undefined) return false;
  return stat.displayMode === 'inverted-bar'
    ? value >= stat.criticalThreshold
    : value <= stat.criticalThreshold;
}

const WHISPERED_MID = [
  'count the steps again',
  'the wall was closer yesterday',
  'do not trust the margin ink',
  'who else turned this page?',
];

const WHISPERED_LOW = [
  'you have read this before you arrived',
  'the compass points inward now',
  'something breathes between paragraphs',
  'look away from the east corner',
  'it remembers your handwriting',
];

export function ManuscriptShell({
  genre,
  gameState,
  isLoading,
  error,
  lastRoll,
  providerLabel,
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
  const scrollRef = useRef<HTMLElement>(null);

  const latestTurn = gameState.history[gameState.history.length - 1];
  const isRunEnded = Boolean(gameState.isGameOver || latestTurn?.choices?.length === 0);
  const statMap = new Map(genre.initialStats.map((s) => [s.key, s]));

  // Bind progressive CSS distortion to whichever stat has triggersGlitch: true
  const glitchStat = genre.initialStats.find((s) => s.triggersGlitch);
  let glitchPct = 100;
  if (glitchStat) {
    const val = gameState.stats[glitchStat.key] ?? glitchStat.initial;
    const span = Math.max(1, glitchStat.max - glitchStat.min);
    glitchPct = Math.max(0, Math.min(100, ((val - glitchStat.min) / span) * 100));
  }

  const lucidityClass =
    glitchStat && glitchPct < 30
      ? 'veil-lucidity-low'
      : glitchStat && glitchPct < 60
        ? 'veil-lucidity-mid'
        : '';

  const showMarginalia = Boolean(glitchStat && glitchPct < 60);
  const marginaliaPool = glitchPct < 30 ? WHISPERED_LOW : WHISPERED_MID;

  const accentStyle = {
    '--genre-accent': genre.accentColor ?? '#6b2a2a',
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
      className={`veil-paper font-veil-serif relative flex h-dvh flex-col overflow-hidden overscroll-y-none ${lucidityClass}`}
    >
      {/* Progressive vignette overlay controlled by CSS classes */}
      <div className="veil-vignette fixed inset-0 z-20" />

      {/* Restrained folio top bar */}
      <header className="relative z-30 shrink-0 border-b border-[#d6ccbc]/90 bg-[#f6f2ea]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-baseline gap-3">
            <h1 className="veil-header-drift font-veil-display text-xl tracking-[0.06em] text-[#221b17]">
              {genre.title}
            </h1>
            <span className="hidden text-xs italic text-[#7a6d60] sm:inline">
              Folio {toRoman(gameState.turn)}
            </span>
          </div>

          <div className="flex items-center gap-5">
            {/* Inline literary stat indicators */}
            <div className="hidden items-center gap-5 md:flex">
              {genre.initialStats.map((stat) => {
                const val = gameState.stats[stat.key] ?? stat.initial;
                const critical = isStatCritical(stat, val);
                const formatted =
                  stat.displayMode === 'currency'
                    ? `$${val}`
                    : `${val}${stat.unit ?? ''}`;
                return (
                  <div key={stat.key} className="flex items-baseline gap-1.5 text-xs">
                    <span className="uppercase tracking-[0.14em] text-[#7a6c5e]">
                      {stat.label}
                      {stat.displayMode === 'inverted-bar' ? ' ↑' : ''}
                    </span>
                    <span
                      className="font-semibold tabular-nums"
                      style={{ color: critical ? 'var(--genre-accent)' : '#221b17' }}
                    >
                      {formatted}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 border-l border-[#d6ccbc] pl-4">
              <ProviderQuickSwitcher
                store={providerStore}
                onSelectPreset={onSwitchPreset}
                onOpenSettings={onOpenSettings}
                variant="manuscript"
              />
              <AudioControl shell={genre.shellPreset} variant="manuscript" />
              <button
                type="button"
                onClick={onOpenSaves}
                className="rounded px-2 py-1 text-[#5c4f43] transition hover:bg-[#e8e0d2] hover:text-[#1f1916]"
                title="Saved Folios"
              >
                <FolderOpen className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="rounded px-2 py-1 text-[#5c4f43] transition hover:bg-[#e8e0d2] hover:text-[#1f1916]"
                title={`Settings (${providerLabel})`}
              >
                <Settings className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="rounded px-2 py-1 text-[#5c4f43] transition hover:bg-[#e8e0d2] hover:text-[#1f1916]"
                title="Return to Title"
              >
                <Home className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Mobile stat strip */}
        <div className="flex items-center justify-center gap-6 border-t border-[#e2d9c9] py-2 md:hidden">
          {genre.initialStats.map((stat) => {
            const val = gameState.stats[stat.key] ?? stat.initial;
            const critical = isStatCritical(stat, val);
            const formatted =
              stat.displayMode === 'currency'
                ? `$${val}`
                : `${val}${stat.unit ?? ''}`;
            return (
              <div key={stat.key} className="text-[11px]">
                <span className="uppercase tracking-widest text-[#7a6c5e]">
                  {stat.label}{' '}
                </span>
                <span
                  className="font-semibold tabular-nums"
                  style={{ color: critical ? 'var(--genre-accent)' : '#221b17' }}
                >
                  {formatted}
                </span>
              </div>
            );
          })}
        </div>
      </header>

      {/* Main generous literary reading layout */}
      <div className="relative z-10 mx-auto flex min-h-0 w-full max-w-5xl flex-1 overflow-hidden px-5 sm:px-8 lg:gap-10">
        {/* Manuscript column */}
        <main
          ref={scrollRef}
          className="scroll-manuscript min-h-0 flex-1 overflow-y-auto overscroll-y-contain py-8 sm:py-10"
        >
          <div className="mx-auto w-full max-w-2xl space-y-12">
          {showMarginalia && (
            <div
              className="text-center text-[11px] uppercase tracking-[0.22em]"
              style={{ color: 'var(--genre-accent)' }}
            >
              {glitchPct < 30
                ? 'Perception Severe — The margins no longer keep still'
                : 'Perception Unsettled — Small discrepancies persist'}
            </div>
          )}

          {gameState.history.map((entry, idx) => {
            const statChanges = entry.stateDelta?.stats
              ? Object.entries(entry.stateDelta.stats).filter(([, v]) => v !== 0)
              : [];
            const marginWhisper = showMarginalia
              ? marginaliaPool[idx % marginaliaPool.length]
              : null;

            return (
              <article
                key={`${entry.turn}-${entry.timestamp}`}
                className="relative space-y-5"
              >
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfd5c5] pb-2">
                  <div className="flex items-baseline gap-3">
                    <span className="veil-header-drift font-veil-display text-sm uppercase tracking-[0.18em] text-[#6d5f52]">
                      {toRoman(entry.turn)}
                    </span>
                    {entry.actionSource !== 'opening' && (
                      <span className="text-sm italic text-[#6d5f52]">
                        {entry.actionText}
                      </span>
                    )}
                  </div>
                  {entry.diceRoll && (
                    <DiceRollToast roll={entry.diceRoll} variant="veil" compact />
                  )}
                </header>

                <div className="space-y-4 text-[18.5px] leading-[1.82] text-[#1f1a17]">
                  {entry.narrative.split(/\n\s*\n/).map((para, i) => (
                    <p key={i} className={i === 0 ? 'veil-dropcap' : ''}>
                      {para}
                    </p>
                  ))}
                </div>

                {(statChanges.length > 0 ||
                  (entry.stateDelta?.addItems?.length ?? 0) > 0) && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs italic text-[#6d5d4e]">
                    {statChanges.map(([k, v]) => {
                      const inverted = statMap.get(k)?.displayMode === 'inverted-bar';
                      const good = inverted ? v < 0 : v > 0;
                      return (
                        <span
                          key={k}
                          className={good ? 'text-[#2c4a38]' : 'text-[#762b2b]'}
                        >
                          {k} {v > 0 ? `+${v}` : v}
                        </span>
                      );
                    })}
                    {entry.stateDelta?.addItems?.map((item) => (
                      <span key={item} className="text-[#4c3e2e]">
                        — acquired {item}
                      </span>
                    ))}
                  </div>
                )}

                {marginWhisper && (
                  <p className="veil-marginalia pt-1 text-right text-xs text-[#6f3939]/75 lg:hidden">
                    {marginWhisper}
                  </p>
                )}
              </article>
            );
          })}

          {isLoading && (
            <div className="space-y-3 border-t border-[#dfd5c5] pt-6 text-center">
              {lastRoll && <DiceRollToast roll={lastRoll} variant="veil" />}
              <p className="text-sm italic text-[#6f6154]">
                The ink gathers across the page...
              </p>
            </div>
          )}

          {error && (
            <div className="rounded border border-[#7b2828]/40 bg-[#f3e3e1] p-5 text-sm text-[#5f1f1f]">
              <p className="font-veil-display text-base">The entry faltered</p>
              <p className="mt-1 leading-relaxed">{error}</p>
              <button
                type="button"
                onClick={onRetry}
                className="mt-3 inline-flex items-center gap-1.5 border-b border-[#5f1f1f] pb-0.5 text-xs uppercase tracking-[0.16em]"
              >
                <RotateCcw className="h-3 w-3" />
                Try Again
              </button>
            </div>
          )}

          {isRunEnded && (
            <div
              className="border-y py-8 text-center"
              style={{ borderColor: 'var(--genre-accent)' }}
            >
              <p
                className="font-veil-display text-2xl tracking-wide"
                style={{ color: 'var(--genre-accent)' }}
              >
                Run Ended
              </p>
              {gameState.gameOverReason && (
                <p className="mt-2 text-sm italic text-[#5e4d41]">
                  {gameState.gameOverReason}
                </p>
              )}
              <button
                type="button"
                onClick={onNewCampaign}
                className="mt-5 border border-[#2c241e] px-5 py-2 text-xs uppercase tracking-[0.2em] text-[#221b17] transition hover:bg-[#221b17] hover:text-[#f6f2ea]"
              >
                Start New Run
              </button>
            </div>
          )}

          {/* Choices & quiet literary input */}
          {!isRunEnded && (
            <section className="space-y-6 border-t border-[#d8cebd] pt-8">
              {latestTurn?.choices && latestTurn.choices.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-[11px] uppercase tracking-[0.22em] text-[#7a6b5d]">
                    What you do next
                  </p>
                  <div className="divide-y divide-[#e0d7c7] border-y border-[#e0d7c7]">
                    {latestTurn.choices.map((choice) => (
                      <button
                        key={choice.id}
                        type="button"
                        disabled={isLoading || isRunEnded}
                        onClick={() =>
                          onSubmitAction(choice.label, choice.risk, 'choice')
                        }
                        className="group flex w-full items-baseline justify-between gap-4 py-3.5 text-left transition hover:bg-[#ebe3d5]/60 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <div className="flex items-baseline gap-3">
                          <span className="font-veil-display text-sm uppercase text-[#827263]">
                            {choice.id}.
                          </span>
                          <span className="text-[17px] text-[#221b17] group-hover:underline group-hover:decoration-[#9b8b78] group-hover:underline-offset-4">
                            {choice.label}
                          </span>
                        </div>
                        <span className="shrink-0 text-[11px] italic text-[#7a6b5d]">
                          {riskLabel(choice.risk)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <form onSubmit={handleCustomSubmit} className="flex items-end gap-3 pt-2">
                <div className="flex-1 border-b border-[#b9ad99] pb-1.5 focus-within:border-[#221b17]">
                  <input
                    type="text"
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    disabled={isLoading || isRunEnded}
                    placeholder="Or write your own action in the margin..."
                    className="w-full bg-transparent text-[16px] italic text-[#1f1916] placeholder:text-[#8f8172] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading || isRunEnded || !customInput.trim()}
                  className="shrink-0 border-b border-transparent pb-1.5 text-xs uppercase tracking-[0.2em] text-[#2c231e] transition hover:border-[#2c231e] disabled:opacity-35"
                >
                  Inscribe
                </button>
              </form>
            </section>
          )}

          </div>
        </main>

        {/* Quiet marginalia & possessions rail */}
        <aside className="scroll-manuscript hidden h-full w-[220px] shrink-0 space-y-8 overflow-y-auto overscroll-y-contain border-l border-[#dfd5c5] py-10 pl-6 lg:block">
          <div>
            <div className="mb-3 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.22em] text-[#7a6c5e]">
              <BookOpen className="h-3.5 w-3.5" />
              Possessions
            </div>
            {gameState.inventory.length === 0 ? (
              <p className="text-xs italic text-[#8b7e71]">Nothing carried.</p>
            ) : (
              <ul className="space-y-2 text-[13.5px] leading-snug text-[#342b25]">
                {gameState.inventory.map((item) => (
                  <li key={item} className="border-b border-dotted border-[#d9cebc] pb-1.5">
                    {item}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {gameState.storySummary && (
            <div>
              <h3 className="mb-2 text-[10px] uppercase tracking-[0.22em] text-[#7a6c5e]">
                Story Ledger
              </h3>
              <p className="text-xs leading-relaxed whitespace-pre-wrap text-[#4b3f36]">
                {gameState.storySummary}
              </p>
            </div>
          )}

          {/* Whispered marginalia appears progressively when glitch stat < 60% and < 30% */}
          {showMarginalia && (
            <div className="space-y-4 pt-6">
              {marginaliaPool.slice(0, glitchPct < 30 ? 4 : 2).map((line, i) => (
                <p
                  key={line}
                  className="veil-marginalia text-xs leading-relaxed text-[#6b3a3a]/75"
                  style={{
                    transform: `rotate(${i % 2 === 0 ? -1.4 : 1.1}deg)`,
                  }}
                >
                  &ldquo;{line}&rdquo;
                </p>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
