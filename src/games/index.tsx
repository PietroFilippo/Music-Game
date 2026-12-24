import { lazy, type ComponentType } from 'react';
import type { ModuleFiveId } from './module-five/questions';
import type { ModuleFourId } from './module-four/questions';
import type { ModuleSixId } from './module-six/questions';
import type { GameId } from '../types';
import type { ModuleOneId } from './module-one/questions';
import type { ModuleTwoId } from './module-two/questions';
import type { ModuleThreeId } from './module-three/questions';

interface GameProps { onExit: () => void }

function moduleOneGame(id: ModuleOneId) {
  return lazy(() => import('./module-one/ModuleOneGame').then(m => ({
    default: (props: GameProps) => <m.ModuleOneGame {...props} id={id} />,
  })));
}

function moduleTwoGame(id: ModuleTwoId) {
  return lazy(() => import('./module-two/ModuleTwoGame').then(m => ({
    default: (props: GameProps) => <m.ModuleTwoGame {...props} id={id} />,
  })));
}

function moduleThreeGame(id: ModuleThreeId) {
  return lazy(() => import('./module-three/ModuleThreeGame').then(m => ({
    default: (props: GameProps) => <m.ModuleThreeGame {...props} id={id} />,
  })));
}

export const GAMES: Record<GameId, ComponentType<GameProps>> = {
  'som-partitura': moduleOneGame('som-partitura'),
  'notacao-alfabetica': moduleOneGame('notacao-alfabetica'),
  'cordas-afinacao': moduleOneGame('cordas-afinacao'),
  'pauta-i': moduleOneGame('pauta-i'),
  'clave-sol': moduleOneGame('clave-sol'),
  'nome-notas': moduleOneGame('nome-notas'),
  'nome-figuras': moduleOneGame('nome-figuras'),
  'pulso-compasso': moduleOneGame('pulso-compasso'),
  'primeiras-melodias': moduleOneGame('primeiras-melodias'),
  'notas-braco': moduleTwoGame('notas-braco'),
  'sustenidos-bemois': moduleTwoGame('sustenidos-bemois'),
  oitavas: moduleTwoGame('oitavas'),
  intervalos: moduleTwoGame('intervalos'),
  escalas: moduleTwoGame('escalas'),
  'leitura-braco': moduleTwoGame('leitura-braco'),
  triades: moduleThreeGame('triades'),
  'inversoes-triades': moduleThreeGame('inversoes-triades'),
  'arpejos-triades': moduleThreeGame('arpejos-triades'),
  'triades-progressoes': moduleThreeGame('triades-progressoes'),
  'tetrades': moduleFourGame('tetrades'),
  'tetrades-formacoes': moduleFourGame('tetrades-formacoes'),
  'arpejos-tetrades': moduleFourGame('arpejos-tetrades'),
  'tetrades-aplicacao': moduleFourGame('tetrades-aplicacao'),
  'notas-graves': moduleFiveGame('notas-graves'),
  'primeira-posicao': moduleFiveGame('primeira-posicao'),
  'notas-agudas': moduleFiveGame('notas-agudas'),
  pausas: moduleFiveGame('pausas'),
  colcheias: moduleFiveGame('colcheias'),
  'ponto-ligadura': moduleFiveGame('ponto-ligadura'),
  'formulas-compasso': moduleFiveGame('formulas-compasso'),
  armaduras: moduleFiveGame('armaduras'),
  'acidentes-compasso': moduleFiveGame('acidentes-compasso'),
  'quinta-posicao': moduleFiveGame('quinta-posicao'),
  semicolcheias: moduleSixGame('semicolcheias'),
  'colcheia-pontuada': moduleSixGame('colcheia-pontuada'),
  articulacoes: moduleSixGame('articulacoes'),
  tercinas: moduleSixGame('tercinas'),
  swing: moduleSixGame('swing'),
  'ligados-bends': moduleSixGame('ligados-bends'),
  'cifras-ritmo': moduleSixGame('cifras-ritmo'),
  repeticoes: moduleSixGame('repeticoes'),
  'partitura-inteira': moduleSixGame('partitura-inteira'),
};

function moduleFourGame(id: ModuleFourId) {
  return lazy(() => import('./module-four/ModuleFourGame').then(m => ({
    default: (props: GameProps) => <m.ModuleFourGame {...props} id={id} />,
  })));
}

function moduleFiveGame(id: ModuleFiveId) {
  return lazy(() => import('./module-five/ModuleFiveGame').then(m => ({
    default: (props: GameProps) => <m.ModuleFiveGame {...props} id={id} />,
  })));
}

function moduleSixGame(id: ModuleSixId) {
  return lazy(() => import('./module-six/ModuleSixGame').then(m => ({
    default: (props: GameProps) => <m.ModuleSixGame {...props} id={id} />,
  })));
}
