import { useRef, useState, type ChangeEvent } from 'react';
import {
  Brain,
  ChevronDown,
  ChevronRight,
  Download,
  Loader2,
  Play,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { getEligibleSummaryCount } from '../engine/prompt';
import {
  exportAllCampaignsToJson,
  exportCampaignToJson,
  parseImportedSaves,
  triggerJsonDownload,
} from '../engine/storage';
import type { GameState, GenreDefinition } from '../engine/types';

interface SaveManagerProps {
  isOpen: boolean;
  campaigns: GameState[];
  genres: GenreDefinition[];
  activeCampaign: GameState | null;
  isSummarizing: boolean;
  onCompressMemoryNow: () => Promise<void>;
  onLoad: (campaign: GameState) => void;
  onDelete: (id: string) => void;
  onImport: (imported: GameState[]) => Promise<void>;
  onClose: () => void;
}

export function SaveManager({
  isOpen,
  campaigns,
  genres,
  activeCampaign,
  isSummarizing,
  onCompressMemoryNow,
  onLoad,
  onDelete,
  onImport,
  onClose,
}: SaveManagerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [memoryOpen, setMemoryOpen] = useState(true);
  const [feedback, setFeedback] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  if (!isOpen) return null;

  const genreMap = new Map(genres.map((g) => [g.id, g]));
  const eligibleCount = activeCampaign
    ? getEligibleSummaryCount(activeCampaign)
    : 0;

  const handleExportAll = () => {
    if (campaigns.length === 0) return;
    const json = exportAllCampaignsToJson(campaigns);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerJsonDownload(`second-person-saves-${stamp}.json`, json);
    setFeedback({ kind: 'ok', text: `Exported ${campaigns.length} save(s).` });
  };

  const handleExportOne = (campaign: GameState) => {
    const json = exportCampaignToJson(campaign);
    const safeSlug = campaign.genreId.replace(/[^a-z0-9-]/gi, '');
    triggerJsonDownload(`second-person-${safeSlug}-t${campaign.turn}.json`, json);
    setFeedback({ kind: 'ok', text: `Exported "${campaign.title}".` });
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const imported = parseImportedSaves(text);
      await onImport(imported);
      setFeedback({
        kind: 'ok',
        text: `Imported ${imported.length} campaign(s) into IndexedDB.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to import save file.',
      });
    }
  };

  return (
    <div
      className="font-ui fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Save Manager"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-zinc-800 bg-[#141619] text-zinc-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-white">Campaign Saves</h2>
            <p className="text-xs text-zinc-400">
              Persisted in IndexedDB · JSON backup supported
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label="Close save manager"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Export / Import actions */}
        <div className="flex items-center gap-2 border-b border-zinc-800/80 px-5 py-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/80 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700"
          >
            <Upload className="h-3.5 w-3.5" />
            Import Save
          </button>
          <button
            type="button"
            disabled={campaigns.length === 0}
            onClick={handleExportAll}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/80 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Export All
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {/* Collapsible Story Memory Inspector */}
        {activeCampaign && (
          <div className="border-b border-zinc-800/80 px-5 py-3">
            <button
              type="button"
              onClick={() => setMemoryOpen((v) => !v)}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <div className="flex items-center gap-2">
                <Brain className="h-4 w-4 text-emerald-400" />
                <div>
                  <span className="text-xs font-semibold text-zinc-100">
                    Story Memory
                  </span>
                  <span className="ml-2 text-[11px] text-zinc-400">
                    Compressed through Turn {activeCampaign.summarizedUpToTurn} of{' '}
                    {activeCampaign.turn}
                  </span>
                </div>
              </div>
              {memoryOpen ? (
                <ChevronDown className="h-4 w-4 text-zinc-500" />
              ) : (
                <ChevronRight className="h-4 w-4 text-zinc-500" />
              )}
            </button>

            {memoryOpen && (
              <div className="mt-3 space-y-2.5">
                <div className="max-h-48 overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-950/80 p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-zinc-300">
                  {activeCampaign.storySummary.trim()
                    ? activeCampaign.storySummary
                    : 'No turns compressed yet. Auto-compression runs every 4 eligible turns while keeping the latest 6 verbatim.'}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-500">
                    {isSummarizing
                      ? 'Compressing older turns...'
                      : eligibleCount > 0
                        ? `${eligibleCount} older turn(s) eligible`
                        : 'Window within 6 recent turns'}
                  </span>
                  <button
                    type="button"
                    disabled={isSummarizing || eligibleCount <= 0}
                    onClick={() => void onCompressMemoryNow()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200 transition hover:bg-emerald-900/50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {isSummarizing && (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    )}
                    Compress Memory Now
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {feedback && (
          <div
            className={`mx-5 mt-3 rounded-lg border px-3 py-2 text-xs ${
              feedback.kind === 'ok'
                ? 'border-emerald-500/35 bg-emerald-950/30 text-emerald-200'
                : 'border-red-500/35 bg-red-950/30 text-red-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Saved campaign list */}
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {campaigns.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-800 py-12 text-center text-xs text-zinc-500">
              No saved campaigns yet. Start any genre to auto-save every turn.
            </div>
          ) : (
            campaigns.map((camp) => {
              const genre = genreMap.get(camp.genreId);
              const isActive = camp.id === activeCampaign?.id;
              const dateStr = new Date(camp.updatedAt).toLocaleString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div
                  key={camp.id}
                  className={`rounded-xl border p-3.5 transition ${
                    isActive
                      ? 'border-emerald-500/50 bg-emerald-950/20'
                      : 'border-zinc-800 bg-zinc-900/70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">
                        {camp.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-zinc-400">
                        {genre?.title ?? camp.genreId} · Turn {camp.turn} · {dateStr}
                      </p>
                    </div>
                    {isActive && (
                      <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                        Active
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onLoad(camp);
                        onClose();
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      Load
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportOne(camp)}
                      className="inline-flex items-center justify-center rounded-lg border border-zinc-700 p-1.5 text-zinc-300 hover:bg-zinc-800"
                      title="Export Save as JSON"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(camp.id)}
                      className="inline-flex items-center justify-center rounded-lg border border-zinc-700 p-1.5 text-zinc-400 hover:border-red-500/50 hover:bg-red-950/40 hover:text-red-300"
                      title="Delete Save"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
