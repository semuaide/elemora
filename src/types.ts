export type ElementType = "api" | "alam" | "air" | "petir" | "batu" | "bayangan";

export type PartSlot = "horn" | "back" | "mouth" | "tail";
export type CosmeticSlot = "eyes" | "ears";
export type BodyPattern = "solid" | "stripes" | "spots" | "belly" | "crystal" | "swirl";

export type StatusType =
  | "poison"
  | "stun"
  | "burn"
  | "chill"
  | "haste"
  | "atk_up"
  | "atk_down"
  | "regen";

export interface StatusInstance {
  type: StatusType;
  stacks: number;
  duration: number;
}

export type CardEffectType =
  | "none"
  | "poison"
  | "stun"
  | "burn"
  | "chill"
  | "haste"
  | "atk_up"
  | "atk_down"
  | "regen"
  | "heal_self"
  | "heal_team"
  | "backdoor"
  | "aoe"
  | "energy_gain"
  | "draw"
  | "lifesteal"
  | "cleanse"
  | "combo_double";

export interface SkillCardDef {
  id: string;
  name: string;
  element: ElementType;
  slot: PartSlot;
  cost: number;
  attack: number;
  shield: number;
  effect: CardEffectType;
  effectValue?: number;
  description: string;
  artStyle: string;
}

export interface CreatureStats {
  hp: number;
  spd: number;
  skl: number;
  mor: number;
}

export interface CreatureParts {
  horn: string;
  back: string;
  mouth: string;
  tail: string;
  eyes: string;
  ears: string;
}

export interface CreatureTemplate {
  id: string;
  name: string;
  species: string;
  element: ElementType;
  rarity: "biasa" | "langka" | "epik" | "mitos";
  baseStats: CreatureStats;
  parts: CreatureParts;
  pattern: BodyPattern;
  primaryColor: string;
  secondaryColor: string;
  bellyColor: string;
  lore: string;
}

export interface OwnedCreature {
  uid: string;
  templateId: string;
  name: string;
  element: ElementType;
  rarity: "biasa" | "langka" | "epik" | "mitos";
  level: number;
  xp: number;
  stars: number; // 1 to 3 evolution stars
  baseStats: CreatureStats;
  parts: CreatureParts;
  partLevels: Record<PartSlot, number>; // 1 to 5
  pattern: BodyPattern;
  primaryColor: string;
  secondaryColor: string;
  bellyColor: string;
  isBred?: boolean;
  parents?: [string, string];
  breedCount: number;
}

export interface BattleCardInstance {
  instanceId: string;
  ownerUid: string;
  cardDef: SkillCardDef;
  partLevel: number;
}

export interface BattleUnit {
  uid: string;
  name: string;
  side: "player" | "enemy";
  slotIndex: number; // 0 = front, 1 = mid, 2 = back
  element: ElementType;
  level: number;
  stars: number;
  maxHp: number;
  hp: number;
  shield: number;
  spd: number;
  skl: number;
  mor: number;
  parts: CreatureParts;
  partLevels: Record<PartSlot, number>;
  pattern: BodyPattern;
  primaryColor: string;
  secondaryColor: string;
  bellyColor: string;
  templateId?: string;
  statuses: StatusInstance[];
  alive: boolean;
}

export interface RegionDef {
  id: string;
  index: number;
  name: string;
  element: ElementType;
  subtitle: string;
  bgTheme: string;
  accentColor: string;
}

export interface StageEnemySpec {
  templateId: string;
  level: number;
  stars?: number;
  nameOverride?: string;
}

export interface StageDef {
  id: number;
  regionId: string;
  stageInRegion: number; // 1..6
  name: string;
  isMiniBoss?: boolean;
  isBoss?: boolean;
  isFinalBoss?: boolean;
  enemies: StageEnemySpec[];
  rewardCoins: number;
  rewardCrystals: number;
  rewardXp: number;
}

export interface BookDef {
  id: number;
  slug: string;
  title: string;
  author: string;
  year: number;
  category: string;
  coverPath: string;
  synopsis: string;
  chapters: { title: string; summary: string }[];
}

export interface QuestProgress {
  battlesWon: number;
  combosTriggered: number;
  eggsHatched: number;
  creaturesBred: number;
  arenaWins: number;
  totalStars: number;
  claimedIds: string[];
}

export interface TeamPreset {
  name: string;
  uids: string[]; // length up to 3 (front, mid, back)
}

export interface SaveData {
  version: number;
  coins: number;
  crystals: number;
  xpBerries: number;
  evoStones: number;
  creatures: OwnedCreature[];
  presets: TeamPreset[];
  activePresetIndex: number;
  stageStars: Record<number, number>; // stageId -> 1..3
  highestStageUnlocked: number;
  arenaRating: number;
  arenaStreak: number;
  arenaBestStreak: number;
  unlockedBookIds: number[];
  consolationBookIds: number[];
  wins: number;
  losses: number;
  recentResults: ("W" | "L")[];
  quests: QuestProgress;
  tutorialSeen: boolean;
  bgmEnabled: boolean;
  sfxEnabled: boolean;
  battleSpeed: 1 | 2;
}
