import { QuestProgress } from "../types";

export interface QuestDef {
  id: string;
  title: string;
  desc: string;
  type: "harian" | "pencapaian";
  target: number;
  metric: keyof Omit<QuestProgress, "claimedIds">;
  rewardCoins: number;
  rewardCrystals: number;
}

export const QUESTS: QuestDef[] = [
  { id: "q_win_1", title: "Kemenangan Pertama", desc: "Menangkan 1 pertarungan di Peta atau Arena", type: "harian", target: 1, metric: "battlesWon", rewardCoins: 90, rewardCrystals: 8 },
  { id: "q_combo_3", title: "Ahli Kombo", desc: "Picu 3 Kombo kartu dalam pertarungan", type: "harian", target: 3, metric: "combosTriggered", rewardCoins: 110, rewardCrystals: 10 },
  { id: "q_win_5", title: "Penjelajah Tangguh", desc: "Menangkan 5 pertarungan", type: "harian", target: 5, metric: "battlesWon", rewardCoins: 180, rewardCrystals: 15 },
  { id: "q_egg_1", title: "Penetas Pemula", desc: "Tetaskan 1 Telur Elemen di Toko", type: "pencapaian", target: 1, metric: "eggsHatched", rewardCoins: 120, rewardCrystals: 12 },
  { id: "q_breed_1", title: "Generasi Baru", desc: "Biakkan 1 makhluk baru di Pembiakan", type: "pencapaian", target: 1, metric: "creaturesBred", rewardCoins: 150, rewardCrystals: 18 },
  { id: "q_arena_3", title: "Bintang Arena", desc: "Raih 3 kemenangan di Arena Tanpa Batas", type: "pencapaian", target: 3, metric: "arenaWins", rewardCoins: 200, rewardCrystals: 22 },
  { id: "q_stars_15", title: "Kolektor 15 Bintang", desc: "Kumpulkan 15 Bintang di Peta Petualangan", type: "pencapaian", target: 15, metric: "totalStars", rewardCoins: 250, rewardCrystals: 25 },
  { id: "q_stars_50", title: "Legenda Elemora", desc: "Kumpulkan 50 Bintang di Peta Petualangan", type: "pencapaian", target: 50, metric: "totalStars", rewardCoins: 500, rewardCrystals: 50 },
];
