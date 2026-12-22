import { lazy, type ComponentType } from 'react';
import type { ModuleFiveId } from './module-five/questions';
import type { ModuleFourId } from './module-four/questions';
import type { GameId } from '../types';
import type { ModuleOneId } from './module-one/questions';
import type { ModuleTwoId } from './module-two/questions';
import type { ModuleThreeId } from './module-three/questions';

interface GameProps { onExit: () => void }

function moduleGame(id: ModuleOneId) {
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
  'pauta-i': lazy(() => import('./pauta-i/PautaI').then(m => ({ default: m.PautaI }))),
  'pauta-ii': lazy(() => import('./pauta-ii/PautaII').then(m => ({ default: m.PautaII }))),
  claves: lazy(() => import('./claves/Claves').then(m => ({ default: m.Claves }))),
  'clave-sol': lazy(() => import('./clave-sol/ClaveSol').then(m => ({ default: m.ClaveSol }))),
  'nome-notas': moduleGame('nome-notas'),
  'notacao-alfabetica': moduleGame('notacao-alfabetica'),
  'nome-figuras': moduleGame('nome-figuras'),
  'notas-descendentes': moduleGame('notas-descendentes'),
  'propriedades-som': moduleGame('propriedades-som'),
  'notas-teclado': moduleGame('notas-teclado'),
  'cordas-afinacao': moduleTwoGame('cordas-afinacao'),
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
