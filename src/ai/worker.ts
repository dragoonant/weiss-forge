import { chooseAiAction } from './decider';
import type { Difficulty, GameState, Seat } from '../engine/types';

export interface AiWorkerRequest {
  id: number;
  state: GameState;
  seat: Seat;
  difficulty: Difficulty;
}

self.onmessage = (ev: MessageEvent<AiWorkerRequest>) => {
  const { id, state, seat, difficulty } = ev.data;
  try {
    const action = chooseAiAction(state, seat, difficulty);
    self.postMessage({ id, action });
  } catch (err) {
    self.postMessage({ id, action: null, error: String(err) });
  }
};
