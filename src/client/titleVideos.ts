export interface TitleVideoSpec {
  id: string;
  label: string;
  leftCardId: string;
  rightCardId: string;
  src: string;
}

export const TITLE_VIDEOS: TitleVideoSpec[] = [
  {
    "id": "battle-1",
    "label": "Hololive vs Frieren",
    "leftCardId": "HOL/W104-E123",
    "rightCardId": "SFN/S108-E083",
    "src": "./video/battle-1.mp4?v=a599c634"
  },
  {
    "id": "battle-2",
    "label": "Bocchi vs 【OSHI NO KO】",
    "leftCardId": "BTR/W107-E070",
    "rightCardId": "OSK/S107-TE10",
    "src": "./video/battle-2.mp4?v=73a7a123"
  },
  {
    "id": "battle-3",
    "label": "Lycoris vs Fate/stay night",
    "leftCardId": "LRC/W105-E003",
    "rightCardId": "FS/S77-E003",
    "src": "./video/battle-3.mp4?v=048e3a9a"
  }
];
