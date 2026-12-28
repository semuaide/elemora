import {
  CreatureTemplate,
  ElementType,
  OwnedCreature,
  PartSlot,
  SaveData,
} from "../types";
import { CREATURE_TEMPLATES, STARTER_IDS, TEMPLATE_MAP } from "../data/creatures";
import { ALL_PART_IDS_BY_SLOT, EAR_STYLES, EYE_STYLES } from "../data/parts";
import { BOOKS } from "../data/books";
import { QUESTS } from "../data/quests";

const STORAGE_KEY = "elemora_save_v1";

let uidCounter = 1;
export function nextUid(prefix = "cr"): string {
  return `${prefix}_${Date.now().toString(36)}_${(uidCounter++).toString(36)}`;
}

export function createCreatureFromTemplate(
  tpl: CreatureTemplate,
  level = 1,
  stars = 1
): OwnedCreature {
  return {
    uid: nextUid("cr"),
    templateId: tpl.id,
    name: tpl.name,
    element: tpl.element,
    rarity: tpl.rarity,
    level,
    xp: 0,
    stars,
    baseStats: { ...tpl.baseStats },
    parts: { ...tpl.parts },
    partLevels: { horn: 1, back: 1, mouth: 1, tail: 1 },
    pattern: tpl.pattern,
    primaryColor: tpl.primaryColor,
    secondaryColor: tpl.secondaryColor,
    bellyColor: tpl.bellyColor,
    breedCount: 0,
  };
}

export function xpForNextLevel(level: number): number {
  return 60 + level * 35;
}

export function computeMaxHp(c: { baseStats: { hp: number }; level: number; stars: number }): number {
  const starMult = 1 + (c.stars - 1) * 0.18;
  return Math.round((230 + c.baseStats.hp * 5.6 + (c.level - 1) * 16) * starMult);
}

export function computeStat(base: number, level: number, stars: number): number {
  return Math.round(base + (level - 1) * 0.8 + (stars - 1) * 4);
}

export function createInitialSave(): SaveData {
  const starters = STARTER_IDS.map((id) => createCreatureFromTemplate(TEMPLATE_MAP[id], 1, 1));
  // Default team: Rimbapuff (front tank), Barakucing (mid), Riakoi (back fast)
  const front = starters.find((c) => c.templateId === "rimbapuff")!.uid;
  const mid = starters.find((c) => c.templateId === "barakucing")!.uid;
  const back = starters.find((c) => c.templateId === "riakoi")!.uid;
  const alt1 = starters.find((c) => c.templateId === "krikilo")!.uid;
  const alt2 = starters.find((c) => c.templateId === "kilatip")!.uid;
  const alt3 = starters.find((c) => c.templateId === "bayanglo")!.uid;

  return {
    version: 1,
    coins: 260,
    crystals: 45,
    xpBerries: 4,
    evoStones: 2,
    creatures: starters,
    presets: [
      { name: "Tim Utama", uids: [front, mid, back] },
      { name: "Tim Kilat", uids: [alt1, alt2, alt3] },
      { name: "Tim Campur", uids: [front, alt2, alt3] },
    ],
    activePresetIndex: 0,
    stageStars: {},
    highestStageUnlocked: 1,
    arenaRating: 1000,
    arenaStreak: 0,
    arenaBestStreak: 0,
    unlockedBookIds: [],
    consolationBookIds: [],
    wins: 0,
    losses: 0,
    recentResults: [],
    quests: {
      battlesWon: 0,
      combosTriggered: 0,
      eggsHatched: 0,
      creaturesBred: 0,
      arenaWins: 0,
      totalStars: 0,
      claimedIds: [],
    },
    tutorialSeen: false,
    bgmEnabled: true,
    sfxEnabled: true,
    battleSpeed: 1,
  };
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw) as SaveData;
    if (!parsed || !Array.isArray(parsed.creatures) || parsed.creatures.length < 3) {
      return createInitialSave();
    }
    return parsed;
  } catch {
    return createInitialSave();
  }
}

export function saveGame(data: SaveData): void {
  try {
    data.quests.totalStars = Object.values(data.stageStars).reduce((a, b) => a + b, 0);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function getActiveTeam(data: SaveData): OwnedCreature[] {
  const preset = data.presets[data.activePresetIndex] ?? data.presets[0];
  const team = preset.uids
    .map((uid) => data.creatures.find((c) => c.uid === uid))
    .filter((c): c is OwnedCreature => Boolean(c));
  if (team.length < 3) {
    for (const c of data.creatures) {
      if (team.length >= 3) break;
      if (!team.some((t) => t.uid === c.uid)) team.push(c);
    }
  }
  return team.slice(0, 3);
}

export function grantXpToCreature(c: OwnedCreature, amount: number): { leveledUp: boolean; newLevel: number } {
  let leveledUp = false;
  c.xp += amount;
  while (c.level < 30 && c.xp >= xpForNextLevel(c.level)) {
    c.xp -= xpForNextLevel(c.level);
    c.level += 1;
    leveledUp = true;
  }
  if (c.level >= 30) c.xp = 0;
  return { leveledUp, newLevel: c.level };
}

export function upgradePart(data: SaveData, uid: string, slot: PartSlot): { ok: boolean; reason?: string } {
  const c = data.creatures.find((x) => x.uid === uid);
  if (!c) return { ok: false, reason: "Makhluk tidak ditemukan." };
  const lv = c.partLevels[slot];
  if (lv >= 5) return { ok: false, reason: "Bagian sudah level maksimal (Lv.5)." };
  const cost = 45 * lv;
  if (data.coins < cost) return { ok: false, reason: `Butuh ${cost} Koin Elemen.` };
  data.coins -= cost;
  c.partLevels[slot] = lv + 1;
  saveGame(data);
  return { ok: true };
}

export function evolveCreature(data: SaveData, uid: string): { ok: boolean; reason?: string } {
  const c = data.creatures.find((x) => x.uid === uid);
  if (!c) return { ok: false, reason: "Makhluk tidak ditemukan." };
  if (c.stars >= 3) return { ok: false, reason: "Sudah mencapai Evolusi Maksimal (3★)." };
  const stoneCost = c.stars;
  const coinCost = c.stars * 120;
  if (data.evoStones < stoneCost) return { ok: false, reason: `Butuh ${stoneCost} Batu Evolusi.` };
  if (data.coins < coinCost) return { ok: false, reason: `Butuh ${coinCost} Koin Elemen.` };
  data.evoStones -= stoneCost;
  data.coins -= coinCost;
  c.stars += 1;
  saveGame(data);
  return { ok: true };
}

export function feedXpBerry(data: SaveData, uid: string): { ok: boolean; reason?: string } {
  const c = data.creatures.find((x) => x.uid === uid);
  if (!c) return { ok: false, reason: "Makhluk tidak ditemukan." };
  if (c.level >= 30) return { ok: false, reason: "Level sudah maksimal (Lv.30)." };
  if (data.xpBerries < 1) return { ok: false, reason: "Beri XP habis. Beli di Toko!" };
  data.xpBerries -= 1;
  grantXpToCreature(c, 95);
  saveGame(data);
  return { ok: true };
}

export function hatchEgg(
  data: SaveData,
  tier: "normal" | "langka" | "mitos"
): { ok: boolean; creature?: OwnedCreature; reason?: string } {
  if (tier === "normal") {
    if (data.coins < 150) return { ok: false, reason: "Butuh 150 Koin Elemen." };
    data.coins -= 150;
  } else if (tier === "langka") {
    if (data.coins < 320) return { ok: false, reason: "Butuh 320 Koin Elemen." };
    data.coins -= 320;
  } else {
    if (data.crystals < 50) return { ok: false, reason: "Butuh 50 Kristal Jiwa." };
    data.crystals -= 50;
  }

  const r = Math.random();
  let targetRarities: CreatureTemplate["rarity"][];
  if (tier === "normal") {
    targetRarities = r < 0.72 ? ["biasa"] : r < 0.96 ? ["langka"] : ["epik"];
  } else if (tier === "langka") {
    targetRarities = r < 0.5 ? ["langka"] : r < 0.88 ? ["epik"] : ["mitos"];
  } else {
    targetRarities = r < 0.55 ? ["epik"] : ["mitos"];
  }

  const pool = CREATURE_TEMPLATES.filter((t) => targetRarities.includes(t.rarity));
  const picked = pool[Math.floor(Math.random() * pool.length)] ?? CREATURE_TEMPLATES[0];
  const created = createCreatureFromTemplate(picked, 1, tier === "mitos" ? 2 : 1);
  data.creatures.push(created);
  data.quests.eggsHatched += 1;
  saveGame(data);
  return { ok: true, creature: created };
}

const BRED_PREFIXES: Record<ElementType, string[]> = {
  api: ["Bara", "Pijar", "Surya", "Kobar", "Magma"],
  alam: ["Rimba", "Tunas", "Lumut", "Sulur", "Embun"],
  air: ["Riak", "Tirta", "Karang", "Ombak", "Buih"],
  petir: ["Kilat", "Guntur", "Volt", "Badai", "Arus"],
  batu: ["Granit", "Kristal", "Tera", "Krikil", "Gema"],
  bayangan: ["Senja", "Kabut", "Nokta", "Bayang", "Bulan"],
};
const BRED_SUFFIXES = ["puff", "fin", "rix", "lo", "tari", "on", "kik", "ip", "ku", "ra"];

export function breedCreatures(
  data: SaveData,
  uidA: string,
  uidB: string
): { ok: boolean; child?: OwnedCreature; mutated?: boolean; reason?: string } {
  if (uidA === uidB) return { ok: false, reason: "Pilih dua makhluk berbeda sebagai induk." };
  const a = data.creatures.find((c) => c.uid === uidA);
  const b = data.creatures.find((c) => c.uid === uidB);
  if (!a || !b) return { ok: false, reason: "Induk tidak ditemukan." };
  const coinCost = 140;
  const crystalCost = 15;
  if (data.coins < coinCost || data.crystals < crystalCost) {
    return { ok: false, reason: `Butuh ${coinCost} Koin & ${crystalCost} Kristal.` };
  }

  data.coins -= coinCost;
  data.crystals -= crystalCost;
  a.breedCount += 1;
  b.breedCount += 1;

  const inheritFromA = () => Math.random() < 0.5;
  const element: ElementType = inheritFromA() ? a.element : b.element;
  let mutated = false;

  const pickPart = (slot: PartSlot): string => {
    if (Math.random() < 0.15) {
      mutated = true;
      const list = ALL_PART_IDS_BY_SLOT[slot];
      return list[Math.floor(Math.random() * list.length)];
    }
    return inheritFromA() ? a.parts[slot] : b.parts[slot];
  };

  const parts = {
    horn: pickPart("horn"),
    back: pickPart("back"),
    mouth: pickPart("mouth"),
    tail: pickPart("tail"),
    eyes: Math.random() < 0.15 ? EYE_STYLES[Math.floor(Math.random() * EYE_STYLES.length)] : (inheritFromA() ? a.parts.eyes : b.parts.eyes),
    ears: Math.random() < 0.15 ? EAR_STYLES[Math.floor(Math.random() * EAR_STYLES.length)] : (inheritFromA() ? a.parts.ears : b.parts.ears),
  };

  const avgStat = (x: number, y: number) => Math.min(68, Math.max(26, Math.round((x + y) / 2 + (Math.random() * 6 - 2))));
  const prefixes = BRED_PREFIXES[element];
  const childName = prefixes[Math.floor(Math.random() * prefixes.length)] + BRED_SUFFIXES[Math.floor(Math.random() * BRED_SUFFIXES.length)];

  const rarityOrder: CreatureTemplate["rarity"][] = ["biasa", "langka", "epik", "mitos"];
  const maxParentR = Math.max(rarityOrder.indexOf(a.rarity), rarityOrder.indexOf(b.rarity));
  const childRarity = rarityOrder[Math.min(3, mutated ? maxParentR + 1 : maxParentR)];

  const child: OwnedCreature = {
    uid: nextUid("bred"),
    templateId: a.templateId,
    name: childName,
    element,
    rarity: childRarity,
    level: Math.max(1, Math.floor((a.level + b.level) / 3)),
    xp: 0,
    stars: 1,
    baseStats: {
      hp: avgStat(a.baseStats.hp, b.baseStats.hp),
      spd: avgStat(a.baseStats.spd, b.baseStats.spd),
      skl: avgStat(a.baseStats.skl, b.baseStats.skl),
      mor: avgStat(a.baseStats.mor, b.baseStats.mor),
    },
    parts,
    partLevels: { horn: 1, back: 1, mouth: 1, tail: 1 },
    pattern: inheritFromA() ? a.pattern : b.pattern,
    primaryColor: inheritFromA() ? a.primaryColor : b.primaryColor,
    secondaryColor: inheritFromA() ? b.secondaryColor : a.secondaryColor,
    bellyColor: inheritFromA() ? a.bellyColor : b.bellyColor,
    isBred: true,
    parents: [a.name, b.name],
    breedCount: 0,
  };

  data.creatures.push(child);
  data.quests.creaturesBred += 1;
  saveGame(data);
  return { ok: true, child, mutated };
}

export function getAdaptiveDifficulty(data: SaveData): {
  enemyStatMult: number;
  aiAggression: number;
  label: string;
} {
  const recent = data.recentResults.slice(-6);
  const wins = recent.filter((r) => r === "W").length;
  const losses = recent.filter((r) => r === "L").length;

  if (losses >= 3 && wins <= 1) {
    return {
      enemyStatMult: 0.86,
      aiAggression: 0.72,
      label: "Kesulitan Adaptif: Mode Ramah (AI -14% stat setelah beberapa kekalahan)",
    };
  }
  if (losses >= 2 && wins < losses) {
    return {
      enemyStatMult: 0.93,
      aiAggression: 0.84,
      label: "Kesulitan Adaptif: Sedikit Dilonggarkan (AI -7% stat)",
    };
  }
  if (wins >= 5 && losses === 0) {
    return {
      enemyStatMult: 1.1,
      aiAggression: 1.0,
      label: "Kesulitan Adaptif: Tantangan Juara (AI +10% stat atas rentetan menang)",
    };
  }
  if (wins >= 3 && wins > losses) {
    return {
      enemyStatMult: 1.04,
      aiAggression: 0.95,
      label: "Kesulitan Adaptif: Dinamis Aktif (AI +4% stat)",
    };
  }
  return {
    enemyStatMult: 1.0,
    aiAggression: 0.88,
    label: "Kesulitan Adaptif: Seimbang (AI 100%)",
  };
}

export function unlockNextBookOnWin(data: SaveData): { bookId: number; isNew: boolean } {
  const locked = BOOKS.find((b) => !data.unlockedBookIds.includes(b.id));
  if (locked) {
    data.unlockedBookIds.push(locked.id);
    return { bookId: locked.id, isNew: true };
  }
  const randomBook = BOOKS[Math.floor(Math.random() * BOOKS.length)];
  return { bookId: randomBook.id, isNew: false };
}

export function awardConsolationBookOnLoss(data: SaveData): { bookId: number; isNew: boolean } {
  const candidate =
    BOOKS.find((b) => !data.unlockedBookIds.includes(b.id) && !data.consolationBookIds.includes(b.id)) ??
    BOOKS.find((b) => !data.unlockedBookIds.includes(b.id)) ??
    BOOKS[Math.floor(Math.random() * BOOKS.length)];
  const isNew = !data.consolationBookIds.includes(candidate.id) && !data.unlockedBookIds.includes(candidate.id);
  if (!data.consolationBookIds.includes(candidate.id) && !data.unlockedBookIds.includes(candidate.id)) {
    data.consolationBookIds.push(candidate.id);
  }
  return { bookId: candidate.id, isNew };
}

export function claimQuest(data: SaveData, questId: string): boolean {
  const q = QUESTS.find((x) => x.id === questId);
  if (!q) return false;
  if (data.quests.claimedIds.includes(questId)) return false;
  data.quests.totalStars = Object.values(data.stageStars).reduce((a, b) => a + b, 0);
  if (data.quests[q.metric] < q.target) return false;
  data.quests.claimedIds.push(questId);
  data.coins += q.rewardCoins;
  data.crystals += q.rewardCrystals;
  saveGame(data);
  return true;
}

export function countClaimableQuests(data: SaveData): number {
  data.quests.totalStars = Object.values(data.stageStars).reduce((a, b) => a + b, 0);
  return QUESTS.filter(
    (q) => !data.quests.claimedIds.includes(q.id) && data.quests[q.metric] >= q.target
  ).length;
}
