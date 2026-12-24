import type { AppearancePreference, ThemeId } from './theme/themes';

export const GAME_IDS = [
  'som-partitura', 'notacao-alfabetica', 'cordas-afinacao', 'pauta-i', 'clave-sol', 'nome-notas',
  'nome-figuras', 'pulso-compasso', 'primeiras-melodias', 'notas-braco', 'sustenidos-bemois',
  'oitavas', 'intervalos', 'escalas', 'leitura-braco',
  'triades', 'inversoes-triades', 'arpejos-triades', 'triades-progressoes',
  'tetrades', 'tetrades-formacoes', 'arpejos-tetrades', 'tetrades-aplicacao',
  'notas-graves', 'primeira-posicao', 'notas-agudas', 'pausas', 'colcheias', 'ponto-ligadura', 'formulas-compasso',
  'armaduras', 'acidentes-compasso', 'quinta-posicao',
  'semicolcheias', 'colcheia-pontuada', 'articulacoes', 'tercinas', 'swing',
  'ligados-bends', 'cifras-ritmo', 'repeticoes', 'partitura-inteira',
] as const;
export type GameId = typeof GAME_IDS[number];

export const LANGUAGES = ['pt', 'en'] as const;
export type Language = typeof LANGUAGES[number];
export const NOTATIONS = ['letter', 'solfege', 'both'] as const;
export type Notation = typeof NOTATIONS[number];
export const ADVANCE_MODES = ['auto', 'manual'] as const;
export type AdvanceMode = typeof ADVANCE_MODES[number];
export const DIFFICULTIES = ['none', 'easy', 'medium', 'hard'] as const;
export type Difficulty = typeof DIFFICULTIES[number];

export interface PlayRecord {
  percent: number;
  date: string;
  difficulty: Difficulty;
}

export interface ScoreRecord {
  gameId: GameId;
  best: number;
  last: number;
  plays: number;
  history: PlayRecord[];
}

export interface Settings {
  language: Language;
  notation: Notation;
  advanceMode: AdvanceMode;
  autoAdvanceDelayMs: number;
  difficulty: Difficulty;
  sound: boolean;
  /** System follows the device's light or dark mode. */
  appearance: AppearancePreference;
  theme: ThemeId;
  /** The two colours the Custom theme is derived from, #rrggbb. */
  customTheme: { canvas: string; accent: string };
}
