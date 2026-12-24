import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Settings } from 'lucide-react';
import {
  PROVIDER_PRESETS,
  getActiveProviderSettings,
  getProviderLabel,
  isPresetReadyForQuickSwitch,
} from '../engine/provider';
import type { ProviderPresetId, ProviderStore } from '../engine/types';

export type QuickSwitcherVariant = 'title' | 'terminal' | 'casefile' | 'manuscript' | 'tactical';

interface ProviderQuickSwitcherProps {
  store: ProviderStore;
  onSelectPreset: (presetId: ProviderPresetId) => void;
  onOpenSettings: () => void;
  variant: QuickSwitcherVariant;
}

const VARIANT_STYLES: Record<
  QuickSwitcherVariant,
  {
    trigger: string;
    menu: string;
    item: string;
    itemActive: string;
    subtext: string;
    divider: string;
    configureBtn: string;
    mockDot: string;
    liveDot: string;
    check: string;
    chevron: string;
  }
> = {
  title: {
    trigger:
      'inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/90 px-3 py-1.5 text-xs text-zinc-200 transition hover:border-zinc-600 hover:text-white',
    menu: 'border-zinc-800 bg-[#141619] text-zinc-100 shadow-2xl',
    item: 'text-zinc-200 hover:bg-zinc-800/80',
    itemActive: 'bg-emerald-500/10 text-emerald-200',
    subtext: 'text-zinc-400',
    divider: 'border-zinc-800',
    configureBtn: 'text-zinc-300 hover:bg-zinc-800 hover:text-white',
    mockDot: 'bg-amber-400',
    liveDot: 'bg-emerald-400',
    check: 'text-emerald-400',
    chevron: 'text-zinc-500',
  },
  terminal: {
    trigger:
      'inline-flex items-center gap-1.5 rounded border border-emerald-500/30 bg-emerald-950/40 px-2 py-1 text-[10px] tracking-wider text-emerald-300 transition hover:border-emerald-400/60 hover:bg-emerald-900/40',
    menu: 'border-emerald-500/40 bg-[#07130d] text-emerald-100 shadow-[0_12px_32px_rgba(0,0,0,0.75)]',
    item: 'text-emerald-200 hover:bg-emerald-500/15',
    itemActive: 'bg-emerald-500/20 text-emerald-100',
    subtext: 'text-emerald-400/75',
    divider: 'border-emerald-500/25',
    configureBtn: 'text-emerald-300 hover:bg-emerald-500/15 hover:text-emerald-100',
    mockDot: 'bg-amber-400',
    liveDot: 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.75)]',
    check: 'text-emerald-300',
    chevron: 'text-emerald-400/70',
  },
  casefile: {
    trigger:
      'inline-flex items-center gap-1.5 rounded border border-[#735c42] bg-[#30241b] px-2.5 py-1 text-[10px] uppercase tracking-wider text-[#e9d9b8] transition hover:border-[#a0835a] hover:bg-[#3c2d21]',
    menu: 'border-[#6e563e] bg-[#231b15] text-[#f0e5cc] shadow-2xl',
    item: 'text-[#e8d9bb] hover:bg-[#3a2d21]',
    itemActive: 'bg-[#493726] text-[#fdf4df]',
    subtext: 'text-[#b9a37d]',
    divider: 'border-[#5b4634]',
    configureBtn: 'text-[#d9c49a] hover:bg-[#3a2d21] hover:text-[#fdf4df]',
    mockDot: 'bg-[#d4a85a]',
    liveDot: 'bg-emerald-400',
    check: 'text-[#d4a85a]',
    chevron: 'text-[#b9a37d]',
  },
  manuscript: {
    trigger:
      'inline-flex items-center gap-1.5 rounded border border-[#cfc3b0] bg-[#fbf8f2] px-2.5 py-1 text-[11px] text-[#3d332b] transition hover:border-[#a89882] hover:bg-white',
    menu: 'border-[#cfc3b0] bg-[#fbf8f2] text-[#221b17] shadow-xl',
    item: 'text-[#352c25] hover:bg-[#efe8db]',
    itemActive: 'bg-[#e7dece] text-[#1c1612]',
    subtext: 'text-[#75675a]',
    divider: 'border-[#dfd5c5]',
    configureBtn: 'text-[#4e4238] hover:bg-[#efe8db] hover:text-[#1c1612]',
    mockDot: 'bg-amber-600',
    liveDot: 'bg-emerald-600',
    check: 'text-[#6b2a2a]',
    chevron: 'text-[#847566]',
  },
  tactical: {
    trigger:
      'inline-flex items-center gap-1.5 rounded-[2px] border border-red-500/30 bg-[#0e1015] px-2.5 py-1 text-[10px] font-mono-crt uppercase tracking-wider text-zinc-200 transition hover:border-red-400/65 hover:bg-red-950/35 hover:text-white',
    menu: 'border-red-500/35 bg-[#0b0d12] text-zinc-100 shadow-[0_14px_34px_rgba(0,0,0,0.8)]',
    item: 'text-zinc-200 hover:bg-red-500/15',
    itemActive: 'bg-red-500/20 text-white',
    subtext: 'text-zinc-400',
    divider: 'border-red-500/25',
    configureBtn: 'text-red-300 hover:bg-red-500/15 hover:text-white',
    mockDot: 'bg-amber-400',
    liveDot: 'bg-red-400 shadow-[0_0_6px_rgba(239,68,68,0.75)]',
    check: 'text-red-400',
    chevron: 'text-zinc-500',
  },
};

export function ProviderQuickSwitcher({
  store,
  onSelectPreset,
  onOpenSettings,
  variant,
}: ProviderQuickSwitcherProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const activeSettings = getActiveProviderSettings(store);
  const activeLabel = getProviderLabel(activeSettings);
  const isMock = activeSettings.preset === 'mock';
  const styles = VARIANT_STYLES[variant];

  const readyPresets = PROVIDER_PRESETS.filter((preset) =>
    isPresetReadyForQuickSwitch(
      preset.id,
      store.profiles[preset.id],
      store.activePreset
    )
  );

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={styles.trigger}
        title={`Active provider: ${activeLabel}`}
      >
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
            isMock ? styles.mockDot : styles.liveDot
          }`}
        />
        <span className="max-w-[140px] truncate sm:max-w-[190px]">
          {variant === 'terminal' ? activeLabel.toUpperCase() : activeLabel}
        </span>
        <ChevronDown
          className={`h-3 w-3 shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          } ${styles.chevron}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className={`font-ui absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-xl border ${styles.menu}`}
        >
          <div className="max-h-72 overflow-y-auto p-1.5">
            {readyPresets.map((preset) => {
              const profile = store.profiles[preset.id];
              const isActive = store.activePreset === preset.id;
              const subtitle =
                preset.id === 'mock'
                  ? 'Offline stub'
                  : profile?.model?.trim() || preset.defaultModel || 'No model set';

              return (
                <button
                  key={preset.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isActive}
                  onClick={() => {
                    onSelectPreset(preset.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                    isActive ? styles.itemActive : styles.item
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium">
                      {preset.shortLabel}
                    </div>
                    <div
                      className={`truncate font-mono text-[10px] ${styles.subtext}`}
                    >
                      {subtitle}
                    </div>
                  </div>
                  {isActive && (
                    <Check className={`h-3.5 w-3.5 shrink-0 ${styles.check}`} />
                  )}
                </button>
              );
            })}
          </div>

          <div className={`border-t p-1.5 ${styles.divider}`}>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onOpenSettings();
              }}
              className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${styles.configureBtn}`}
            >
              <Settings className="h-3.5 w-3.5 shrink-0 opacity-80" />
              <span>Configure Providers...</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
