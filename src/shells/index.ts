import type { ComponentType } from 'react';
import type { GenreShellProps, ShellPreset } from '../engine/types';
import { CasefileShell } from './CasefileShell';
import { ManuscriptShell } from './ManuscriptShell';
import { TerminalShell } from './TerminalShell';

export { CasefileShell, ManuscriptShell, TerminalShell };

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
  }
}
