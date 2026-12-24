import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  deleteCustomGenre,
  listCustomGenres,
  saveCustomGenre,
} from '../engine/storage';
import type {
  CustomGenreConfig,
  GenreDefinition,
  GenrePreviewTheme,
  ShellPreset,
} from '../engine/types';
import { getShellForPreset } from '../shells';
import { blackWakeGenre } from './black-wake';
import { deadLetterGenre } from './dead-letter';
import { orbitalDecayGenre } from './orbital-decay';
import { thinVeilGenre } from './thin-veil';

export const BUILTIN_GENRES: GenreDefinition[] = [
  orbitalDecayGenre,
  deadLetterGenre,
  thinVeilGenre,
  blackWakeGenre,
];

function buildPreviewTheme(
  preset: ShellPreset,
  accentColor: string | undefined,
  sampleStats: CustomGenreConfig['initialStats']
): GenrePreviewTheme {
  const sampleLine = sampleStats
    .slice(0, 3)
    .map((s) =>
      s.displayMode === 'currency'
        ? `${s.label.toUpperCase()} $${s.initial}`
        : `${s.label.toUpperCase()} ${s.initial}${s.unit ?? ''}`
    )
    .join(' // ');

  if (preset === 'terminal') {
    return {
      bg: '#06110c',
      fg: '#b8f5cf',
      accent: accentColor ?? '#fbbf24',
      border: 'rgba(52, 211, 153, 0.4)',
      muted: '#5aa67b',
      fontClass: 'font-mono-crt',
      badge: 'CUSTOM TERMINAL',
      sampleLine: `> ${sampleLine || 'TELEMETRY READY'}`,
    };
  }
  if (preset === 'casefile') {
    return {
      bg: '#f2e9d4',
      fg: '#241c15',
      accent: accentColor ?? '#8b261d',
      border: 'rgba(139, 108, 66, 0.5)',
      muted: '#6c563d',
      fontClass: 'font-noir-display',
      badge: 'CUSTOM DOSSIER',
      sampleLine: sampleLine || 'OPEN CASE FILE',
    };
  }
  if (preset === 'tactical') {
    return {
      bg: '#08090c',
      fg: '#e5e7eb',
      accent: accentColor ?? '#ef4444',
      border: 'rgba(239, 68, 68, 0.35)',
      muted: '#9ca3af',
      fontClass: 'font-tactical-display',
      badge: 'CUSTOM TACTICAL C2',
      sampleLine: sampleLine || 'RIGGED FOR RED',
    };
  }
  return {
    bg: '#f6f2ea',
    fg: '#1f1a17',
    accent: accentColor ?? '#6b2a2a',
    border: 'rgba(130, 114, 99, 0.45)',
    muted: '#6f6154',
    fontClass: 'font-veil-display',
    badge: 'CUSTOM FOLIO',
    sampleLine: sampleLine || 'Folio I',
  };
}

export function hydrateGenreDefinition(config: CustomGenreConfig): GenreDefinition {
  return {
    ...config,
    subtitle: config.subtitle?.trim() || 'Custom Genre',
    isCustom: true,
    initialFlags: config.initialFlags ?? {},
    previewTheme: buildPreviewTheme(
      config.shellPreset,
      config.accentColor,
      config.initialStats
    ),
    Shell: getShellForPreset(config.shellPreset),
  };
}

export function useGenres() {
  const [customConfigs, setCustomConfigs] = useState<CustomGenreConfig[]>([]);
  const [genresLoaded, setGenresLoaded] = useState(false);

  const reloadCustomGenres = useCallback(async () => {
    const list = await listCustomGenres();
    setCustomConfigs(list);
    setGenresLoaded(true);
  }, []);

  useEffect(() => {
    void reloadCustomGenres();
  }, [reloadCustomGenres]);

  const customGenres = useMemo(
    () => customConfigs.map(hydrateGenreDefinition),
    [customConfigs]
  );

  const genres = useMemo(
    () => [...BUILTIN_GENRES, ...customGenres],
    [customGenres]
  );

  const genreMap = useMemo(
    () => new Map(genres.map((g) => [g.id, g])),
    [genres]
  );

  const addOrUpdateCustomGenre = useCallback(
    async (config: CustomGenreConfig) => {
      const saved = await saveCustomGenre(config);
      await reloadCustomGenres();
      return hydrateGenreDefinition(saved);
    },
    [reloadCustomGenres]
  );

  const removeCustomGenre = useCallback(
    async (id: string) => {
      await deleteCustomGenre(id);
      await reloadCustomGenres();
    },
    [reloadCustomGenres]
  );

  const getGenreById = useCallback(
    (id: string) => genreMap.get(id),
    [genreMap]
  );

  return {
    genres,
    builtinGenres: BUILTIN_GENRES,
    customGenres,
    genresLoaded,
    getGenreById,
    addOrUpdateCustomGenre,
    removeCustomGenre,
    reloadCustomGenres,
  };
}
