import { RegionDef, StageDef } from "../types";

export const REGIONS: RegionDef[] = [
  {
    id: "lembah_bara",
    index: 0,
    name: "Lembah Bara",
    element: "api",
    subtitle: "Kawah hangat tempat makhluk api berlatih",
    bgTheme: "volcano",
    accentColor: "#ff5c38",
  },
  {
    id: "hutan_rimba",
    index: 1,
    name: "Hutan Rimba",
    element: "alam",
    subtitle: "Kanopi zamrud penuh spora dan akar kuno",
    bgTheme: "forest",
    accentColor: "#2ecc71",
  },
  {
    id: "teluk_karang",
    index: 2,
    name: "Teluk Karang",
    element: "air",
    subtitle: "Laguna biru berkilau dengan ombak lincah",
    bgTheme: "lagoon",
    accentColor: "#29a9f5",
  },
  {
    id: "puncak_kilat",
    index: 3,
    name: "Puncak Kilat",
    element: "petir",
    subtitle: "Tebing badai keemasan berkecepatan tinggi",
    bgTheme: "storm",
    accentColor: "#f5b82e",
  },
  {
    id: "ngarai_granit",
    index: 4,
    name: "Ngarai Granit",
    element: "batu",
    subtitle: "Reruntuhan kristal yang menguji ketangguhan",
    bgTheme: "canyon",
    accentColor: "#d4843e",
  },
  {
    id: "menara_senja",
    index: 5,
    name: "Menara Senja",
    element: "bayangan",
    subtitle: "Benteng gerhana tempat para juara sejati",
    bgTheme: "twilight",
    accentColor: "#9b59e8",
  },
];

// 36 Stages (6 per region), Stage 3 = Mini-Bos, Stage 6 = Bos Wilayah, Stage 36 = Bos Akhir
export const STAGES: StageDef[] = [
  // Region 1: Lembah Bara (1-6)
  { id: 1, regionId: "lembah_bara", stageInRegion: 1, name: "Gerbang Kawah", enemies: [{ templateId: "lavaboa", level: 1 }, { templateId: "barakucing", level: 1 }, { templateId: "barakucing", level: 1 }], rewardCoins: 55, rewardCrystals: 4, rewardXp: 45 },
  { id: 2, regionId: "lembah_bara", stageInRegion: 2, name: "Jalur Abu", enemies: [{ templateId: "krikilo", level: 2 }, { templateId: "barakucing", level: 2 }, { templateId: "pijarubi", level: 2 }], rewardCoins: 65, rewardCrystals: 5, rewardXp: 55 },
  { id: 3, regionId: "lembah_bara", stageInRegion: 3, name: "Mini-Bos: Penjaga Magma", isMiniBoss: true, enemies: [{ templateId: "lavaboa", level: 3, stars: 2, nameOverride: "Lavaboa Alfa" }, { templateId: "pijarubi", level: 3 }, { templateId: "barakucing", level: 3 }], rewardCoins: 95, rewardCrystals: 10, rewardXp: 80 },
  { id: 4, regionId: "lembah_bara", stageInRegion: 4, name: "Danau Lava", enemies: [{ templateId: "lavaboa", level: 4 }, { templateId: "suryapuh", level: 4 }, { templateId: "pijarubi", level: 4 }], rewardCoins: 80, rewardCrystals: 6, rewardXp: 75 },
  { id: 5, regionId: "lembah_bara", stageInRegion: 5, name: "Jembatan Bara", enemies: [{ templateId: "graniton", level: 5 }, { templateId: "pijarubi", level: 5 }, { templateId: "suryapuh", level: 5 }], rewardCoins: 90, rewardCrystals: 8, rewardXp: 85 },
  { id: 6, regionId: "lembah_bara", stageInRegion: 6, name: "Bos Lembah: Baraon", isBoss: true, enemies: [{ templateId: "lavaboa", level: 6, stars: 2 }, { templateId: "baraon", level: 7, stars: 2, nameOverride: "Raja Baraon" }, { templateId: "suryapuh", level: 6 }], rewardCoins: 150, rewardCrystals: 18, rewardXp: 130 },

  // Region 2: Hutan Rimba (7-12)
  { id: 7, regionId: "hutan_rimba", stageInRegion: 1, name: "Tepi Rimba", enemies: [{ templateId: "rimbapuff", level: 6 }, { templateId: "tunasari", level: 6 }, { templateId: "sulurkik", level: 6 }], rewardCoins: 95, rewardCrystals: 8, rewardXp: 90 },
  { id: 8, regionId: "hutan_rimba", stageInRegion: 2, name: "Sungai Lumut", enemies: [{ templateId: "lumutara", level: 7 }, { templateId: "rimbapuff", level: 7 }, { templateId: "riakoi", level: 7 }], rewardCoins: 105, rewardCrystals: 9, rewardXp: 100 },
  { id: 9, regionId: "hutan_rimba", stageInRegion: 3, name: "Mini-Bos: Ratu Spora", isMiniBoss: true, enemies: [{ templateId: "lumutara", level: 8, stars: 2 }, { templateId: "sulurkik", level: 8, stars: 2, nameOverride: "Sulurkik Tetua" }, { templateId: "tunasari", level: 8 }], rewardCoins: 135, rewardCrystals: 14, rewardXp: 125 },
  { id: 10, regionId: "hutan_rimba", stageInRegion: 4, name: "Akar Raksasa", enemies: [{ templateId: "lumutara", level: 9 }, { templateId: "tunasari", level: 9 }, { templateId: "sulurkik", level: 9 }], rewardCoins: 115, rewardCrystals: 10, rewardXp: 115 },
  { id: 11, regionId: "hutan_rimba", stageInRegion: 5, name: "Taman Embun", enemies: [{ templateId: "rimbapuff", level: 10 }, { templateId: "sulurkik", level: 10 }, { templateId: "tirtafin", level: 10 }], rewardCoins: 125, rewardCrystals: 11, rewardXp: 125 },
  { id: 12, regionId: "hutan_rimba", stageInRegion: 6, name: "Bos Rimba: Pohonix", isBoss: true, enemies: [{ templateId: "lumutara", level: 11, stars: 2 }, { templateId: "pohonix", level: 12, stars: 2, nameOverride: "Agung Pohonix" }, { templateId: "sulurkik", level: 11 }], rewardCoins: 195, rewardCrystals: 22, rewardXp: 175 },

  // Region 3: Teluk Karang (13-18)
  { id: 13, regionId: "teluk_karang", stageInRegion: 1, name: "Pantai Mutiara", enemies: [{ templateId: "karangku", level: 11 }, { templateId: "riakoi", level: 11 }, { templateId: "tirtafin", level: 11 }], rewardCoins: 130, rewardCrystals: 11, rewardXp: 135 },
  { id: 14, regionId: "teluk_karang", stageInRegion: 2, name: "Terumbu Biru", enemies: [{ templateId: "karangku", level: 12 }, { templateId: "buihlo", level: 12 }, { templateId: "riakoi", level: 12 }], rewardCoins: 140, rewardCrystals: 12, rewardXp: 145 },
  { id: 15, regionId: "teluk_karang", stageInRegion: 3, name: "Mini-Bos: Penjaga Buih", isMiniBoss: true, enemies: [{ templateId: "karangku", level: 13, stars: 2 }, { templateId: "buihlo", level: 14, stars: 2, nameOverride: "Kapten Buihlo" }, { templateId: "tirtafin", level: 13 }], rewardCoins: 180, rewardCrystals: 18, rewardXp: 170 },
  { id: 16, regionId: "teluk_karang", stageInRegion: 4, name: "Arus Pusaran", enemies: [{ templateId: "karangku", level: 14 }, { templateId: "tirtafin", level: 14 }, { templateId: "buihlo", level: 14 }], rewardCoins: 155, rewardCrystals: 13, rewardXp: 160 },
  { id: 17, regionId: "teluk_karang", stageInRegion: 5, name: "Gua Laut Dalam", enemies: [{ templateId: "graniton", level: 15 }, { templateId: "buihlo", level: 15 }, { templateId: "samudrix", level: 15 }], rewardCoins: 165, rewardCrystals: 14, rewardXp: 175 },
  { id: 18, regionId: "teluk_karang", stageInRegion: 6, name: "Bos Teluk: Samudrix", isBoss: true, enemies: [{ templateId: "karangku", level: 16, stars: 2 }, { templateId: "samudrix", level: 17, stars: 3, nameOverride: "Naga Samudrix" }, { templateId: "buihlo", level: 16, stars: 2 }], rewardCoins: 245, rewardCrystals: 28, rewardXp: 230 },

  // Region 4: Puncak Kilat (19-24)
  { id: 19, regionId: "puncak_kilat", stageInRegion: 1, name: "Lereng Statis", enemies: [{ templateId: "krikilo", level: 16 }, { templateId: "kilatip", level: 16 }, { templateId: "gunturak", level: 16 }], rewardCoins: 170, rewardCrystals: 14, rewardXp: 185 },
  { id: 20, regionId: "puncak_kilat", stageInRegion: 2, name: "Awan Emas", enemies: [{ templateId: "gunturak", level: 17 }, { templateId: "voltaris", level: 17 }, { templateId: "kilatip", level: 17 }], rewardCoins: 180, rewardCrystals: 15, rewardXp: 195 },
  { id: 21, regionId: "puncak_kilat", stageInRegion: 3, name: "Mini-Bos: Elang Badai", isMiniBoss: true, enemies: [{ templateId: "gunturak", level: 18, stars: 2 }, { templateId: "voltaris", level: 19, stars: 2, nameOverride: "Voltaris Badai" }, { templateId: "kilatip", level: 18 }], rewardCoins: 225, rewardCrystals: 22, rewardXp: 225 },
  { id: 22, regionId: "puncak_kilat", stageInRegion: 4, name: "Jembatan Halilintar", enemies: [{ templateId: "kristalix", level: 19 }, { templateId: "gunturak", level: 19 }, { templateId: "voltaris", level: 19 }], rewardCoins: 195, rewardCrystals: 16, rewardXp: 215 },
  { id: 23, regionId: "puncak_kilat", stageInRegion: 5, name: "Menara Petir", enemies: [{ templateId: "gunturak", level: 20 }, { templateId: "voltaris", level: 20 }, { templateId: "zappara", level: 20 }], rewardCoins: 210, rewardCrystals: 18, rewardXp: 230 },
  { id: 24, regionId: "puncak_kilat", stageInRegion: 6, name: "Bos Puncak: Zappara", isBoss: true, enemies: [{ templateId: "kristalix", level: 21, stars: 2 }, { templateId: "zappara", level: 22, stars: 3, nameOverride: "Tuan Zappara" }, { templateId: "voltaris", level: 21, stars: 2 }], rewardCoins: 295, rewardCrystals: 34, rewardXp: 290 },

  // Region 5: Ngarai Granit (25-30)
  { id: 25, regionId: "ngarai_granit", stageInRegion: 1, name: "Gerbang Tebing", enemies: [{ templateId: "krikilo", level: 21 }, { templateId: "graniton", level: 21 }, { templateId: "kristalix", level: 21 }], rewardCoins: 215, rewardCrystals: 18, rewardXp: 245 },
  { id: 26, regionId: "ngarai_granit", stageInRegion: 2, name: "Lembah Kristal", enemies: [{ templateId: "graniton", level: 22 }, { templateId: "kristalix", level: 22 }, { templateId: "suryapuh", level: 22 }], rewardCoins: 225, rewardCrystals: 19, rewardXp: 260 },
  { id: 27, regionId: "ngarai_granit", stageInRegion: 3, name: "Mini-Bos: Benteng Kristal", isMiniBoss: true, enemies: [{ templateId: "graniton", level: 23, stars: 2 }, { templateId: "kristalix", level: 24, stars: 3, nameOverride: "Kristalix Agung" }, { templateId: "krikilo", level: 23, stars: 2 }], rewardCoins: 275, rewardCrystals: 26, rewardXp: 295 },
  { id: 28, regionId: "ngarai_granit", stageInRegion: 4, name: "Jalur Gempa", enemies: [{ templateId: "graniton", level: 24 }, { templateId: "teramole", level: 24 }, { templateId: "pohonix", level: 24 }], rewardCoins: 245, rewardCrystals: 20, rewardXp: 280 },
  { id: 29, regionId: "ngarai_granit", stageInRegion: 5, name: "Kuil Batu Kuno", enemies: [{ templateId: "teramole", level: 25, stars: 2 }, { templateId: "kristalix", level: 25 }, { templateId: "baraon", level: 25 }], rewardCoins: 260, rewardCrystals: 22, rewardXp: 300 },
  { id: 30, regionId: "ngarai_granit", stageInRegion: 6, name: "Bos Ngarai: Teramole", isBoss: true, enemies: [{ templateId: "graniton", level: 26, stars: 3 }, { templateId: "teramole", level: 27, stars: 3, nameOverride: "Raja Teramole" }, { templateId: "kristalix", level: 26, stars: 2 }], rewardCoins: 350, rewardCrystals: 40, rewardXp: 360 },

  // Region 6: Menara Senja (31-36)
  { id: 31, regionId: "menara_senja", stageInRegion: 1, name: "Halaman Kabut", enemies: [{ templateId: "bayanglo", level: 26 }, { templateId: "kabutari", level: 26 }, { templateId: "noktara", level: 26 }], rewardCoins: 265, rewardCrystals: 22, rewardXp: 315 },
  { id: 32, regionId: "menara_senja", stageInRegion: 2, name: "Tangga Bulan", enemies: [{ templateId: "teramole", level: 27 }, { templateId: "kabutari", level: 27 }, { templateId: "noktara", level: 27 }], rewardCoins: 280, rewardCrystals: 24, rewardXp: 330 },
  { id: 33, regionId: "menara_senja", stageInRegion: 3, name: "Mini-Bos: Pengintai Malam", isMiniBoss: true, enemies: [{ templateId: "kabutari", level: 28, stars: 3 }, { templateId: "noktara", level: 28, stars: 3, nameOverride: "Noktara Gerhana" }, { templateId: "bayanglo", level: 28, stars: 2 }], rewardCoins: 340, rewardCrystals: 32, rewardXp: 375 },
  { id: 34, regionId: "menara_senja", stageInRegion: 4, name: "Aula Para Elemen", enemies: [{ templateId: "pohonix", level: 28, stars: 2 }, { templateId: "baraon", level: 28, stars: 2 }, { templateId: "samudrix", level: 28, stars: 2 }], rewardCoins: 310, rewardCrystals: 28, rewardXp: 360 },
  { id: 35, regionId: "menara_senja", stageInRegion: 5, name: "Gerbang Gerhana", enemies: [{ templateId: "teramole", level: 29, stars: 3 }, { templateId: "zappara", level: 29, stars: 3 }, { templateId: "noktara", level: 29, stars: 3 }], rewardCoins: 340, rewardCrystals: 32, rewardXp: 390 },
  { id: 36, regionId: "menara_senja", stageInRegion: 6, name: "BOS AKHIR: Dewan Elemen", isBoss: true, isFinalBoss: true, enemies: [{ templateId: "teramole", level: 30, stars: 3, nameOverride: "Penjaga Granit" }, { templateId: "baraon", level: 30, stars: 3, nameOverride: "Kaisar Bara" }, { templateId: "lembayung", level: 30, stars: 3, nameOverride: "Ratu Lembayung" }], rewardCoins: 500, rewardCrystals: 65, rewardXp: 500 },
];

export interface ArenaTier {
  name: string;
  minRating: number;
  color: string;
  icon: string;
  enemyLevel: number;
  enemyStars: number;
}

export const ARENA_TIERS: ArenaTier[] = [
  { name: "Perunggu", minRating: 0, color: "#cd7f32", icon: "🥉", enemyLevel: 3, enemyStars: 1 },
  { name: "Perak", minRating: 1100, color: "#c0c8d8", icon: "🥈", enemyLevel: 8, enemyStars: 1 },
  { name: "Emas", minRating: 1300, color: "#ffd166", icon: "🥇", enemyLevel: 14, enemyStars: 2 },
  { name: "Platinum", minRating: 1550, color: "#64dfdf", icon: "💎", enemyLevel: 20, enemyStars: 2 },
  { name: "Berlian", minRating: 1850, color: "#72b5ff", icon: "💠", enemyLevel: 25, enemyStars: 3 },
  { name: "Legenda", minRating: 2200, color: "#ff70c8", icon: "👑", enemyLevel: 30, enemyStars: 3 },
];

export function getArenaTier(rating: number): ArenaTier {
  let current = ARENA_TIERS[0];
  for (const t of ARENA_TIERS) {
    if (rating >= t.minRating) current = t;
  }
  return current;
}
