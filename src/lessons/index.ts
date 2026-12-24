import { createElement, lazy, type ComponentType } from 'react';
import type { ModuleOneId } from '../games/module-one/questions';
import type { ModuleTwoId } from '../games/module-two/questions';
import type { ModuleThreeId } from '../games/module-three/questions';
import type { ModuleFourId } from '../games/module-four/questions';
import type { ModuleFiveId } from '../games/module-five/questions';
import type { ModuleSixId } from '../games/module-six/questions';
import type { GameId } from '../types';

export interface LessonProps {
  onExit: () => void;
  onPractice: () => void;
}

// Importing the menu should not download VexFlow or lesson content.
export const LESSONS: Record<GameId, ComponentType<LessonProps>> = {
  'som-partitura': moduleOneLesson('som-partitura'),
  'notacao-alfabetica': moduleOneLesson('notacao-alfabetica'),
  'cordas-afinacao': moduleOneLesson('cordas-afinacao'),
  'pauta-i': moduleOneLesson('pauta-i'),
  'clave-sol': moduleOneLesson('clave-sol'),
  'nome-notas': moduleOneLesson('nome-notas'),
  'nome-figuras': moduleOneLesson('nome-figuras'),
  'pulso-compasso': moduleOneLesson('pulso-compasso'),
  'primeiras-melodias': moduleOneLesson('primeiras-melodias'),
  'notas-braco': moduleTwoLesson('notas-braco'),
  'sustenidos-bemois': moduleTwoLesson('sustenidos-bemois'),
  oitavas: moduleTwoLesson('oitavas'),
  intervalos: moduleTwoLesson('intervalos'),
  escalas: moduleTwoLesson('escalas'),
  'leitura-braco': moduleTwoLesson('leitura-braco'),
  triades: moduleThreeLesson('triades'),
  'inversoes-triades': moduleThreeLesson('inversoes-triades'),
  'arpejos-triades': moduleThreeLesson('arpejos-triades'),
  'triades-progressoes': moduleThreeLesson('triades-progressoes'),
  'tetrades': moduleFourLesson('tetrades'),
  'tetrades-formacoes': moduleFourLesson('tetrades-formacoes'),
  'arpejos-tetrades': moduleFourLesson('arpejos-tetrades'),
  'tetrades-aplicacao': moduleFourLesson('tetrades-aplicacao'),
  'notas-graves': moduleFiveLesson('notas-graves'),
  'primeira-posicao': moduleFiveLesson('primeira-posicao'),
  'notas-agudas': moduleFiveLesson('notas-agudas'),
  pausas: moduleFiveLesson('pausas'),
  colcheias: moduleFiveLesson('colcheias'),
  'ponto-ligadura': moduleFiveLesson('ponto-ligadura'),
  'formulas-compasso': moduleFiveLesson('formulas-compasso'),
  armaduras: moduleFiveLesson('armaduras'),
  'acidentes-compasso': moduleFiveLesson('acidentes-compasso'),
  'quinta-posicao': moduleFiveLesson('quinta-posicao'),
  semicolcheias: moduleSixLesson('semicolcheias'),
  'colcheia-pontuada': moduleSixLesson('colcheia-pontuada'),
  articulacoes: moduleSixLesson('articulacoes'),
  tercinas: moduleSixLesson('tercinas'),
  swing: moduleSixLesson('swing'),
  'ligados-bends': moduleSixLesson('ligados-bends'),
  'cifras-ritmo': moduleSixLesson('cifras-ritmo'),
  repeticoes: moduleSixLesson('repeticoes'),
  'partitura-inteira': moduleSixLesson('partitura-inteira'),
};

function moduleOneLesson(id: ModuleOneId) {
  return lazy(() => import('./module-one').then(m => ({
    default: (props: LessonProps) => createElement(m.ModuleOneLesson, { ...props, id }),
  })));
}

function moduleTwoLesson(id: ModuleTwoId) {
  return lazy(() => import('./module-two').then(m => ({
    default: (props: LessonProps) => createElement(m.ModuleTwoLesson, { ...props, id }),
  })));
}

function moduleThreeLesson(id: ModuleThreeId) {
  return lazy(() => import('./module-three').then(m => ({
    default: (props: LessonProps) => createElement(m.ModuleThreeLesson, { ...props, id }),
  })));
}

function moduleFourLesson(id: ModuleFourId) {
  return lazy(() => import('./module-four').then(m => ({
    default: (props: LessonProps) => createElement(m.ModuleFourLesson, { ...props, id }),
  })));
}

function moduleFiveLesson(id: ModuleFiveId) {
  return lazy(() => import('./module-five').then(m => ({
    default: (props: LessonProps) => createElement(m.ModuleFiveLesson, { ...props, id }),
  })));
}

function moduleSixLesson(id: ModuleSixId) {
  return lazy(() => import('./module-six').then(m => ({
    default: (props: LessonProps) => createElement(m.ModuleSixLesson, { ...props, id }),
  })));
}
