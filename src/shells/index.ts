import type { ComponentType } from 'react';
import type { GenreShellProps, ShellPreset } from '../engine/types';
import { CasefileShell } from './CasefileShell';
import { ManuscriptShell } from './ManuscriptShell';
import { TacticalShell } from './TacticalShell';
import { TerminalShell } from './TerminalShell';

export { CasefileShell, ManuscriptShell, TacticalShell, TerminalShell };

export function getShellForPreset(
  preset: ShellPreset
): ComponentType<GenreShellProps> {
  switch (preset) {
    case 'terminal':
      return TerminalShell;
    case 'casefile':
      return CasefileShell;
    case 'manuscript':
      return ManuscriptShell;
    case 'tactical':
      return TacticalShell;
  }
}
