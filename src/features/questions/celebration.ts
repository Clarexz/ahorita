import { create } from 'zustand';

type CelebrationState = {
  /** Sube cada vez que se pide una celebración. */
  nonce: number;
  celebrate: () => void;
  /** Pregunta que está a la vista: ahí la cortina reemplaza a la celebración. */
  onScreen: string | null;
  /** Aparta la pregunta mientras su pantalla tiene el foco; devuelve cómo soltarla. */
  claim: (questionId: string) => () => void;
};

/** Pide la celebración de "día completo"; la dibuja `QuestionsEvents` en la raíz de la app. */
export const useCelebrationStore = create<CelebrationState>((set) => ({
  nonce: 0,
  celebrate: () => set((s) => ({ nonce: s.nonce + 1 })),
  onScreen: null,
  claim: (questionId) => {
    set({ onScreen: questionId });
    return () => set((s) => (s.onScreen === questionId ? { onScreen: null } : s));
  },
}));
