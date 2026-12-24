import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Volume2, VolumeX } from 'lucide-react';
import {
  getAudioPrefs,
  playSfx,
  setAudioPrefs,
  subscribeAudioPrefs,
  toggleMute,
  type AudioPrefs,
} from '../engine/sound';
import type { ShellPreset } from '../engine/types';

export type AudioControlVariant = 'terminal' | 'casefile' | 'manuscript' | 'tactical';

interface AudioControlProps {
  shell: ShellPreset;
  variant: AudioControlVariant;
}

const VARIANT_STYLES: Record<
  AudioControlVariant,
  {
    wrapper: string;
    iconBtn: string;
    caretBtn: string;
    popover: string;
    label: string;
    value: string;
    accent: string;
    divider: string;
    testBtn: string;
  }
> = {
  terminal: {
    wrapper: 'border-emerald-500/30 bg-emerald-950/35 text-emerald-300 rounded',
    iconBtn: 'hover:bg-emerald-500/15',
    caretBtn: 'border-l border-emerald-500/25 hover:bg-emerald-500/15',
    popover: 'border-emerald-500/40 bg-[#07130d] text-emerald-100 shadow-[0_12px_32px_rgba(0,0,0,0.75)]',
    label: 'text-emerald-300/90',
    value: 'text-emerald-400',
    accent: 'accent-emerald-400',
    divider: 'border-emerald-500/25',
    testBtn: 'border-emerald-500/35 bg-emerald-950/50 text-emerald-200 hover:bg-emerald-500/20',
  },
  casefile: {
    wrapper: 'border-[#6e563e] bg-[#2e231a] text-[#e2d3b5] rounded',
    iconBtn: 'hover:bg-[#3e3023]',
    caretBtn: 'border-l border-[#6e563e] hover:bg-[#3e3023]',
    popover: 'border-[#6e563e] bg-[#231b15] text-[#f0e5cc] shadow-2xl',
    label: 'text-[#e8d9bb]',
    value: 'text-[#d4a85a]',
    accent: 'accent-[#d4a85a]',
    divider: 'border-[#5b4634]',
    testBtn: 'border-[#7c6145] bg-[#36291e] text-[#f0e2c2] hover:bg-[#463526]',
  },
  manuscript: {
    wrapper: 'border-[#cfc3b0] bg-[#fbf8f2] text-[#4e4238] rounded',
    iconBtn: 'hover:bg-[#efe8db]',
    caretBtn: 'border-l border-[#dfd5c5] hover:bg-[#efe8db]',
    popover: 'border-[#cfc3b0] bg-[#fbf8f2] text-[#221b17] shadow-xl',
    label: 'text-[#352c25]',
    value: 'text-[#6b2a2a]',
    accent: 'accent-[#6b2a2a]',
    divider: 'border-[#dfd5c5]',
    testBtn: 'border-[#c5b6a0] bg-[#f2ece1] text-[#352c25] hover:bg-[#e7dece]',
  },
  tactical: {
    wrapper: 'border-[rgba(239,68,68,0.28)] bg-[#0e1015] text-zinc-200 rounded-[2px]',
    iconBtn: 'hover:bg-red-950/35 hover:text-white',
    caretBtn: 'border-l border-[rgba(239,68,68,0.22)] hover:bg-red-950/35 hover:text-white',
    popover: 'border-red-500/35 bg-[#0b0d12] text-zinc-100 shadow-[0_14px_34px_rgba(0,0,0,0.8)]',
    label: 'text-zinc-300',
    value: 'text-red-300',
    accent: 'accent-red-500',
    divider: 'border-red-500/25',
    testBtn: 'border-red-500/40 bg-red-950/35 text-red-100 hover:bg-red-500/25',
  },
};

export function AudioControl({ shell, variant }: AudioControlProps) {
  const [prefs, setPrefs] = useState<AudioPrefs>(() => getAudioPrefs());
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => subscribeAudioPrefs(setPrefs), []);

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
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const styles = VARIANT_STYLES[variant];
  const isMuted = prefs.muted;

  return (
    <div ref={containerRef} className="relative">
      <div className={`inline-flex items-center overflow-hidden border ${styles.wrapper}`}>
        <button
          type="button"
          onClick={() => toggleMute()}
          className={`inline-flex items-center justify-center p-1.5 transition ${styles.iconBtn}`}
          title={isMuted ? 'Unmute audio' : 'Mute audio'}
          aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
          aria-pressed={isMuted}
        >
          {isMuted ? (
            <VolumeX className="h-3.5 w-3.5 opacity-75" />
          ) : (
            <Volume2 className="h-3.5 w-3.5" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={`inline-flex items-center justify-center px-1 py-1.5 transition ${styles.caretBtn}`}
          title="Audio levels"
          aria-label="Open audio volume controls"
          aria-expanded={open}
        >
          <ChevronDown
            className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {open && (
        <div
          className={`font-ui absolute right-0 top-full z-50 mt-2 w-56 rounded-lg border p-3 ${styles.popover}`}
          role="dialog"
          aria-label="Audio settings"
        >
          <div className="space-y-3">
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <label htmlFor="audio-ambient-slider" className={`font-medium ${styles.label}`}>
                  Ambient
                </label>
                <span className={`font-mono text-[10px] tabular-nums ${styles.value}`}>
                  {Math.round(prefs.ambientVolume * 100)}%
                </span>
              </div>
              <input
                id="audio-ambient-slider"
                type="range"
                min={0}
                max={100}
                value={Math.round(prefs.ambientVolume * 100)}
                onChange={(e) =>
                  setAudioPrefs({
                    ambientVolume: Number(e.target.value) / 100,
                  })
                }
                className={`h-1.5 w-full cursor-pointer ${styles.accent}`}
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <label htmlFor="audio-sfx-slider" className={`font-medium ${styles.label}`}>
                  SFX
                </label>
                <span className={`font-mono text-[10px] tabular-nums ${styles.value}`}>
                  {Math.round(prefs.sfxVolume * 100)}%
                </span>
              </div>
              <input
                id="audio-sfx-slider"
                type="range"
                min={0}
                max={100}
                value={Math.round(prefs.sfxVolume * 100)}
                onChange={(e) =>
                  setAudioPrefs({
                    sfxVolume: Number(e.target.value) / 100,
                  })
                }
                className={`h-1.5 w-full cursor-pointer ${styles.accent}`}
              />
            </div>
          </div>

          <div className={`mt-3 border-t pt-2.5 ${styles.divider}`}>
            <button
              type="button"
              onClick={() => {
                if (prefs.muted) {
                  setAudioPrefs({ muted: false });
                }
                playSfx(shell, 'select');
              }}
              className={`w-full rounded border px-2.5 py-1.5 text-[11px] font-medium transition ${styles.testBtn}`}
            >
              Test SFX
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
