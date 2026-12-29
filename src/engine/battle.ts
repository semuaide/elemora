import {
  BattleCardInstance,
  BattleUnit,
  OwnedCreature,
  PartSlot,
  StageDef,
  StatusType,
} from "../types";
import { getCardDef } from "../data/parts";
import { ELEMENTS, getElementMultiplier } from "../data/elements";
import { TEMPLATE_MAP, CREATURE_TEMPLATES } from "../data/creatures";
import { ARENA_TIERS, getArenaTier } from "../data/stages";
import { computeMaxHp, computeStat, nextUid } from "./storage";

export interface BattleLogEntry {
  round: number;
  text: string;
  tone: "info" | "player" | "enemy" | "passive" | "status";
}

export interface BattleActionEvent {
  type: "attack" | "shield" | "heal" | "status" | "passive" | "ko" | "stun_skip" | "energy";
  actorUid?: string;
  targetUid?: string;
  cardName?: string;
  value?: number;
  isCrit?: boolean;
  isCombo?: boolean;
  relation?: "advantage" | "disadvantage" | "neutral";
  label?: string;
  logText: string;
  tone: BattleLogEntry["tone"];
  snapshot?: Record<string, Pick<BattleUnit, "hp" | "alive" | "shield" | "statuses" | "spd">>;
}

export interface BattleConfig {
  mode: "stage" | "arena";
  stage?: StageDef;
  arenaRating?: number;
  playerTeam: OwnedCreature[];
  enemyStatMult: number;
  aiAggression: number;
  regionBgTheme: string;
  title: string;
}

export class BattleEngine {
  public config: BattleConfig;
  public round = 1;
  public playerEnergy = 3;
  public enemyEnergy = 3;
  public maxEnergy = 10;

  public playerUnits: BattleUnit[] = [];
  public enemyUnits: BattleUnit[] = [];

  public playerDeck: BattleCardInstance[] = [];
  public playerHand: BattleCardInstance[] = [];
  public playerDiscard: BattleCardInstance[] = [];

  public enemyDeck: BattleCardInstance[] = [];
  public enemyHand: BattleCardInstance[] = [];
  public enemyDiscard: BattleCardInstance[] = [];

  // Cards queued by player for this round, keyed by unit uid
  public playerQueue: Record<string, BattleCardInstance[]> = {};
  public enemyQueue: Record<string, BattleCardInstance[]> = {};

  public logs: BattleLogEntry[] = [];
  public combosTriggered = 0;
  public status: "planning" | "resolving" | "won" | "lost" = "planning";

  constructor(config: BattleConfig) {
    this.config = config;
    this.initUnits();
    this.initDecks();
    this.applyStartOfRoundPassives();
    this.drawCards("player", 6);
    this.drawCards("enemy", 6);
    this.addLog("Pertarungan dimulai! Pilih kartu lalu tekan SERANG.", "info");
  }

  private initUnits() {
    this.playerUnits = this.config.playerTeam.slice(0, 3).map((c, idx) => ({
      uid: c.uid,
      name: c.name,
      side: "player",
      slotIndex: idx,
      element: c.element,
      level: c.level,
      stars: c.stars,
      maxHp: computeMaxHp(c),
      hp: computeMaxHp(c),
      shield: 0,
      spd: computeStat(c.baseStats.spd, c.level, c.stars),
      skl: computeStat(c.baseStats.skl, c.level, c.stars),
      mor: computeStat(c.baseStats.mor, c.level, c.stars),
      parts: { ...c.parts },
      partLevels: { ...c.partLevels },
      pattern: c.pattern,
      templateId: c.templateId,
      primaryColor: c.primaryColor,
      secondaryColor: c.secondaryColor,
      bellyColor: c.bellyColor,
      statuses: [],
      alive: true,
    }));

    const mult = this.config.enemyStatMult;
    if (this.config.mode === "stage" && this.config.stage) {
      this.enemyUnits = this.config.stage.enemies.map((spec, idx) => {
        const tpl = TEMPLATE_MAP[spec.templateId] ?? CREATURE_TEMPLATES[0];
        const stars = spec.stars ?? 1;
        const baseHp = computeMaxHp({ baseStats: tpl.baseStats, level: spec.level, stars });
        const maxHp = Math.round(baseHp * mult * (this.config.stage?.isFinalBoss ? 1.12 : this.config.stage?.isBoss ? 1.06 : 0.94));
        return {
          uid: nextUid("en"),
          name: spec.nameOverride ?? tpl.name,
          side: "enemy",
          slotIndex: idx,
          element: tpl.element,
          level: spec.level,
          stars,
          maxHp,
          hp: maxHp,
          shield: 0,
          spd: Math.round(computeStat(tpl.baseStats.spd, spec.level, stars) * (0.95 + (mult - 1) * 0.4)),
          skl: Math.round(computeStat(tpl.baseStats.skl, spec.level, stars) * mult),
          mor: computeStat(tpl.baseStats.mor, spec.level, stars),
          parts: { ...tpl.parts },
          partLevels: { horn: Math.min(5, Math.ceil(spec.level / 7)), back: Math.min(5, Math.ceil(spec.level / 7)), mouth: Math.min(5, Math.ceil(spec.level / 7)), tail: Math.min(5, Math.ceil(spec.level / 7)) },
          pattern: tpl.pattern,
          templateId: tpl.id,
          primaryColor: tpl.primaryColor,
          secondaryColor: tpl.secondaryColor,
          bellyColor: tpl.bellyColor,
          statuses: [],
          alive: true,
        };
      });
    } else {
      // Endless Arena generated team by tier
      const tier = getArenaTier(this.config.arenaRating ?? 1000);
      const pool = [...CREATURE_TEMPLATES].sort(() => Math.random() - 0.5).slice(0, 3);
      this.enemyUnits = pool.map((tpl, idx) => {
        const lv = Math.max(1, tier.enemyLevel + Math.floor(Math.random() * 2));
        const stars = tier.enemyStars;
        const maxHp = Math.round(computeMaxHp({ baseStats: tpl.baseStats, level: lv, stars }) * mult);
        return {
          uid: nextUid("ar"),
          name: `${tpl.name} (${tier.name})`,
          side: "enemy",
          slotIndex: idx,
          element: tpl.element,
          level: lv,
          stars,
          maxHp,
          hp: maxHp,
          shield: 0,
          spd: computeStat(tpl.baseStats.spd, lv, stars),
          skl: computeStat(tpl.baseStats.skl, lv, stars),
          mor: computeStat(tpl.baseStats.mor, lv, stars),
          parts: { ...tpl.parts },
          partLevels: { horn: Math.min(5, Math.ceil(lv / 6)), back: Math.min(5, Math.ceil(lv / 6)), mouth: Math.min(5, Math.ceil(lv / 6)), tail: Math.min(5, Math.ceil(lv / 6)) },
          pattern: tpl.pattern,
          templateId: tpl.id,
          primaryColor: tpl.primaryColor,
          secondaryColor: tpl.secondaryColor,
          bellyColor: tpl.bellyColor,
          statuses: [],
          alive: true,
        };
      });
    }
  }

  private buildDeckForUnits(units: BattleUnit[]): BattleCardInstance[] {
    const slots: PartSlot[] = ["horn", "back", "mouth", "tail"];
    const deck: BattleCardInstance[] = [];
    for (const u of units) {
      if (!u.alive) continue;
      for (const slot of slots) {
        const def = getCardDef(u.parts[slot]);
        for (let copy = 0; copy < 2; copy++) {
          deck.push({
            instanceId: nextUid("card"),
            ownerUid: u.uid,
            cardDef: def,
            partLevel: u.partLevels[slot] ?? 1,
          });
        }
      }
    }
    return this.shuffle(deck);
  }

  private initDecks() {
    this.playerDeck = this.buildDeckForUnits(this.playerUnits);
    this.enemyDeck = this.buildDeckForUnits(this.enemyUnits);
  }

  private shuffle<T>(arr: T[]): T[] {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  public drawCards(side: "player" | "enemy", count: number) {
    const deck = side === "player" ? this.playerDeck : this.enemyDeck;
    const hand = side === "player" ? this.playerHand : this.enemyHand;
    const discard = side === "player" ? this.playerDiscard : this.enemyDiscard;
    const units = side === "player" ? this.playerUnits : this.enemyUnits;
    const aliveIds = new Set(units.filter((u) => u.alive).map((u) => u.uid));

    for (let i = 0; i < count; i++) {
      if (hand.length >= 10) break;
      if (deck.length === 0) {
        const recycled = this.shuffle(discard.filter((c) => aliveIds.has(c.ownerUid)));
        discard.length = 0;
        deck.push(...recycled);
      }
      while (deck.length > 0) {
        const card = deck.pop()!;
        if (aliveIds.has(card.ownerUid)) {
          hand.push(card);
          break;
        }
      }
    }
  }

  public addLog(text: string, tone: BattleLogEntry["tone"]) {
    this.logs.unshift({ round: this.round, text, tone });
    if (this.logs.length > 60) this.logs.pop();
  }

  public getUnit(uid: string): BattleUnit | undefined {
    return [...this.playerUnits, ...this.enemyUnits].find((u) => u.uid === uid);
  }

  public getEffectiveSpeed(u: BattleUnit): number {
    let spd = u.spd;
    if (this.hasStatus(u, "haste")) spd += 15;
    if (this.hasStatus(u, "chill")) spd -= 15;
    return Math.max(5, spd);
  }

  public hasStatus(u: BattleUnit, type: StatusType): boolean {
    return u.statuses.some((s) => s.type === type && s.duration > 0);
  }

  public addStatus(u: BattleUnit, type: StatusType, stacks = 1, duration = 2) {
    const existing = u.statuses.find((s) => s.type === type);
    if (existing) {
      existing.stacks = Math.min(5, existing.stacks + stacks);
      existing.duration = Math.max(existing.duration, duration);
    } else {
      u.statuses.push({ type, stacks, duration });
    }
  }

  public queuePlayerCard(instanceId: string): { ok: boolean; reason?: string } {
    if (this.checkOutcome() || this.status !== "planning") return { ok: false };
    const idx = this.playerHand.findIndex((c) => c.instanceId === instanceId);
    if (idx < 0) return { ok: false };
    const card = this.playerHand[idx];
    const owner = this.playerUnits.find((u) => u.uid === card.ownerUid && this.isActive(u));
    if (!owner) return { ok: false, reason: "Makhluk sudah tumbang." };
    if (this.playerEnergy < card.cardDef.cost) return { ok: false, reason: "Energi tidak cukup!" };
    const q = this.playerQueue[owner.uid] ?? [];
    if (q.length >= 4) return { ok: false, reason: "Maksimal 4 kartu per makhluk per ronde." };

    this.playerHand.splice(idx, 1);
    this.playerEnergy -= card.cardDef.cost;
    q.push(card);
    this.playerQueue[owner.uid] = q;
    return { ok: true };
  }

  public unqueuePlayerCard(ownerUid: string, instanceId: string): boolean {
    if (this.status !== "planning") return false;
    const q = this.playerQueue[ownerUid];
    if (!q) return false;
    const idx = q.findIndex((c) => c.instanceId === instanceId);
    if (idx < 0) return false;
    const [card] = q.splice(idx, 1);
    this.playerEnergy = Math.min(this.maxEnergy, this.playerEnergy + card.cardDef.cost);
    this.playerHand.push(card);
    return true;
  }

  public autoQueuePlayerCards() {
    if (this.checkOutcome() || this.status !== "planning") return;
    // Play smartly with remaining energy for player when Auto-Battle is ON
    const sorted = [...this.playerHand].sort((a, b) => {
      // Prefer 0-cost and combo-able cards
      const aOwnerCount = this.playerHand.filter((c) => c.ownerUid === a.ownerUid).length;
      const bOwnerCount = this.playerHand.filter((c) => c.ownerUid === b.ownerUid).length;
      const aScore = (a.cardDef.cost === 0 ? 40 : 0) + a.cardDef.attack + a.cardDef.shield * 0.6 + aOwnerCount * 15;
      const bScore = (b.cardDef.cost === 0 ? 40 : 0) + b.cardDef.attack + b.cardDef.shield * 0.6 + bOwnerCount * 15;
      return bScore - aScore;
    });
    for (const card of sorted) {
      if (this.playerEnergy >= card.cardDef.cost) {
        this.queuePlayerCard(card.instanceId);
      }
    }
  }

  private planEnemyTurn() {
    this.enemyQueue = {};
    const agg = this.config.aiAggression;
    // AI decides how much energy to spend (occasionally saves 1 energy like a real player)
    const maxSpend = Math.random() < agg ? this.enemyEnergy : Math.max(1, this.enemyEnergy - 1);
    let spent = 0;

    // Score each card in enemy hand
    const scored = this.enemyHand
      .filter((c) => this.enemyUnits.some((u) => u.uid === c.ownerUid && u.alive))
      .map((card) => {
        const owner = this.enemyUnits.find((u) => u.uid === card.ownerUid)!;
        const lowHp = owner.hp < owner.maxHp * 0.55;
        const sameOwnerCards = this.enemyHand.filter((x) => x.ownerUid === card.ownerUid).length;
        let score = card.cardDef.attack + (lowHp ? card.cardDef.shield * 1.15 : card.cardDef.shield * 0.5);
        if (card.cardDef.cost === 0) score += 50;
        if (sameOwnerCards >= 2) score += 22;
        if (card.cardDef.effect === "heal_self" && lowHp) score += 45;
        if (card.cardDef.effect === "stun" || card.cardDef.effect === "poison") score += 25;
        return { card, score: score / Math.max(0.7, card.cardDef.cost || 0.7) };
      })
      .sort((a, b) => b.score - a.score);

    for (const item of scored) {
      const c = item.card;
      if (spent + c.cardDef.cost > maxSpend) continue;
      const q = this.enemyQueue[c.ownerUid] ?? [];
      if (q.length >= 4) continue;
      q.push(c);
      this.enemyQueue[c.ownerUid] = q;
      spent += c.cardDef.cost;
      const idx = this.enemyHand.findIndex((x) => x.instanceId === c.instanceId);
      if (idx >= 0) this.enemyHand.splice(idx, 1);
    }
    this.enemyEnergy = Math.max(0, this.enemyEnergy - spent);
  }

  private applyStartOfRoundPassives(): BattleActionEvent[] {
    const events: BattleActionEvent[] = [];
    const allUnits = [...this.playerUnits, ...this.enemyUnits];

    // Air passive: +18 shield at start of round
    for (const u of allUnits) {
      if (!u.alive) continue;
      u.shield = 0;
      if (u.element === "air") {
        u.shield += 18;
        const msg = `💧 Pasif Arus Tenang: ${u.name} mendapat +18 Perisai!`;
        this.addLog(msg, "passive");
        events.push({ type: "passive", actorUid: u.uid, targetUid: u.uid, value: 18, label: "+18 Perisai", logText: msg, tone: "passive" });
      }
    }

    // Petir passive: +1 Energy every 3 rounds
    if (this.round % 3 === 0) {
      if (this.playerUnits.some((u) => u.alive && u.element === "petir")) {
        this.playerEnergy = Math.min(this.maxEnergy, this.playerEnergy + 1);
        const msg = "⚡ Pasif Muatan Statis: Timmu mendapat +1 Energi!";
        this.addLog(msg, "passive");
        events.push({ type: "energy", value: 1, label: "+1 Energi", logText: msg, tone: "passive" });
      }
      if (this.enemyUnits.some((u) => u.alive && u.element === "petir")) {
        this.enemyEnergy = Math.min(this.maxEnergy, this.enemyEnergy + 1);
      }
    }
    return events;
  }

  public resolveRound(): BattleActionEvent[] {
    if (this.checkOutcome()) return [];
    if (this.status !== "planning") return [];
    this.status = "resolving";
    this.planEnemyTurn();

    const events: BattleActionEvent[] = [];
    events.push = (...items: BattleActionEvent[]) => {
      for (const item of items) {
        const snapshot: NonNullable<BattleActionEvent["snapshot"]> = {};
        for (const u of [...this.playerUnits, ...this.enemyUnits]) {
          snapshot[u.uid] = {
            hp: u.hp,
            alive: this.isActive(u),
            shield: u.shield,
            statuses: u.statuses.map((st) => ({ ...st })),
            spd: this.getEffectiveSpeed(u),
          };
        }
        item.snapshot = snapshot;
      }
      return Array.prototype.push.apply(events, items);
    };

    // 1. Apply shields from all queued cards first (classic Axie mechanic!)
    const applyQueueShields = (units: BattleUnit[], queue: Record<string, BattleCardInstance[]>) => {
      for (const u of units) {
        if (!u.alive) continue;
        const cards = queue[u.uid] ?? [];
        if (cards.length === 0) continue;
        let totalShield = 0;
        for (const c of cards) {
          const lvMult = 1 + (c.partLevel - 1) * 0.12;
          const sameClass = c.cardDef.element === u.element ? 1.1 : 1.0;
          totalShield += Math.round(c.cardDef.shield * lvMult * sameClass);
        }
        if (totalShield > 0) {
          u.shield += totalShield;
          const msg = `🛡️ ${u.name} mengangkat +${totalShield} Perisai.`;
          this.addLog(msg, u.side);
          events.push({
            type: "shield",
            actorUid: u.uid,
            targetUid: u.uid,
            value: totalShield,
            label: `+${totalShield} 🛡️`,
            logText: msg,
            tone: u.side,
          });
        }
      }
    };

    applyQueueShields(this.playerUnits, this.playerQueue);
    applyQueueShields(this.enemyUnits, this.enemyQueue);

    // 2. Sort all active units with queued cards by effective Speed
    const actors = [...this.playerUnits, ...this.enemyUnits]
      .filter((u) => this.isActive(u) && ((u.side === "player" ? this.playerQueue[u.uid] : this.enemyQueue[u.uid])?.length ?? 0) > 0)
      .sort((a, b) => {
        const sd = this.getEffectiveSpeed(b) - this.getEffectiveSpeed(a);
        if (sd !== 0) return sd;
        if (a.hp !== b.hp) return a.hp - b.hp;
        return b.skl - a.skl;
      });

    // 3. Execute each actor's queued cards
    for (const actor of actors) {
      if (this.checkOutcome(events)) break;
      if (!this.isActive(actor)) continue;
      const cards = (actor.side === "player" ? this.playerQueue[actor.uid] : this.enemyQueue[actor.uid]) ?? [];
      const isCombo = cards.length >= 2;
      if (isCombo && actor.side === "player") {
        this.combosTriggered += 1;
      }

      for (const card of cards) {
        if (this.checkOutcome(events)) break;
        if (!this.isActive(actor)) break;
        const enemies = (actor.side === "player" ? this.enemyUnits : this.playerUnits).filter((u) => this.isActive(u));
        if (enemies.length === 0) break;

        // Discard played card
        if (actor.side === "player") this.playerDiscard.push(card);
        else this.enemyDiscard.push(card);

        // Check Stun
        const stunIdx = actor.statuses.findIndex((s) => s.type === "stun");
        if (stunIdx >= 0) {
          actor.statuses.splice(stunIdx, 1);
          const msg = `💫 ${actor.name} Pingsan! Kartu ${card.cardDef.name} meleset.`;
          this.addLog(msg, "status");
          events.push({
            type: "stun_skip",
            actorUid: actor.uid,
            targetUid: actor.uid,
            cardName: card.cardDef.name,
            label: "PINGSAN!",
            logText: msg,
            tone: "status",
          });
          continue;
        }

        // Determine targets (frontmost default, backdoor = backmost, aoe = all)
        let targets: BattleUnit[] = [];
        if (card.cardDef.effect === "aoe") {
          targets = enemies;
        } else if (card.cardDef.effect === "backdoor") {
          targets = [enemies[enemies.length - 1]];
        } else {
          targets = [enemies[0]];
        }

        // Execute attack on each target
        for (let target of targets) {
          if (this.checkOutcome(events) || !this.isActive(actor)) break;
          if (!this.isActive(target)) {
            // Area attacks hit each living enemy once; single-target attacks retarget.
            if (card.cardDef.effect === "aoe") continue;
            const living = (actor.side === "player" ? this.enemyUnits : this.playerUnits).filter((u) => this.isActive(u));
            if (living.length === 0) break;
            target = card.cardDef.effect === "backdoor" ? living[living.length - 1] : living[0];
          }
          const lvMult = 1 + (card.partLevel - 1) * 0.12;
          const sameClass = card.cardDef.element === actor.element ? 1.1 : 1.0;
          const { mult: elemMult, relation } = getElementMultiplier(card.cardDef.element, target.element);

          let rawDmg = card.cardDef.attack * lvMult * sameClass * elemMult;

          // Combo bonus
          if (isCombo) {
            rawDmg += actor.skl * 0.65;
            if (card.cardDef.effect === "combo_double") {
              rawDmg += card.cardDef.effectValue ?? 35;
            }
          }

          // Api passive: +15% dmg when HP < 50%
          if (actor.element === "api" && actor.hp < actor.maxHp * 0.5) {
            rawDmg *= 1.15;
          }

          // Status modifiers
          if (this.hasStatus(actor, "atk_up")) rawDmg *= 1.2;
          if (this.hasStatus(actor, "atk_down")) rawDmg *= 0.8;

          // Crit calculation (Morale + Bayangan passive vs debuffed target)
          let critChance = 0.06 + actor.mor * 0.002;
          const targetHasDebuff = target.statuses.some((s) =>
            ["poison", "burn", "chill", "atk_down", "stun"].includes(s.type)
          );
          if (actor.element === "bayangan" && targetHasDebuff) {
            critChance += 0.14;
          }
          const isCrit = Math.random() < critChance;
          if (isCrit) rawDmg *= 1.5;

          // Batu passive: -12% dmg while shielded
          if (target.element === "batu" && target.shield > 0) {
            rawDmg *= 0.88;
          }

          const finalDmg = Math.max(8, Math.round(rawDmg));
          let hpDmg = finalDmg;
          if (target.shield > 0) {
            const absorbed = Math.min(target.shield, hpDmg);
            target.shield -= absorbed;
            hpDmg -= absorbed;
          }
          target.hp = Math.max(0, target.hp - hpDmg);
          if (target.hp <= 0) {
            target.hp = 0;
            target.alive = false;
            target.shield = 0;
            target.statuses = [];
          }

          this.checkOutcome(events);

          const tagParts: string[] = [];
          if (isCombo) tagParts.push("KOMBO");
          if (isCrit) tagParts.push("KRIT!");
          if (relation === "advantage") tagParts.push("UNGGUL +15%");
          if (relation === "disadvantage") tagParts.push("LEMAH -15%");

          const msg = `${actor.side === "player" ? "⚔️" : "💥"} ${actor.name} pakai ${card.cardDef.name} → ${target.name} (-${finalDmg}${tagParts.length ? " " + tagParts.join(" ") : ""})`;
          this.addLog(msg, actor.side);
          events.push({
            type: "attack",
            actorUid: actor.uid,
            targetUid: target.uid,
            cardName: card.cardDef.name,
            value: finalDmg,
            isCrit,
            isCombo,
            relation,
            label: `-${finalDmg}${isCrit ? " KRIT!" : ""}`,
            logText: msg,
            tone: actor.side,
          });

          // Lifesteal
          if (card.cardDef.effect === "lifesteal" && hpDmg > 0) {
            const heal = Math.max(10, Math.round(hpDmg * ((card.cardDef.effectValue ?? 50) / 100)));
            actor.hp = Math.min(actor.maxHp, actor.hp + heal);
            const hMsg = `💚 ${actor.name} menyerap +${heal} HP!`;
            this.addLog(hMsg, actor.side);
            events.push({ type: "heal", actorUid: actor.uid, targetUid: actor.uid, value: heal, label: `+${heal} HP`, logText: hMsg, tone: actor.side });
          }

          // Target debuff effects
          if (target.hp > 0) {
            const eff = card.cardDef.effect;
            if (eff === "poison") {
              this.addStatus(target, "poison", card.cardDef.effectValue ?? 2, 3);
              events.push({ type: "status", targetUid: target.uid, label: "☠️ Racun", logText: `☠️ ${target.name} terkena Racun!`, tone: "status" });
            } else if (eff === "burn") {
              this.addStatus(target, "burn", 1, 2);
              events.push({ type: "status", targetUid: target.uid, label: "🔥 Bakar", logText: `🔥 ${target.name} terbakar!`, tone: "status" });
            } else if (eff === "stun") {
              this.addStatus(target, "stun", 1, 2);
              events.push({ type: "status", targetUid: target.uid, label: "💫 Pingsan", logText: `💫 ${target.name} menjadi Pingsan!`, tone: "status" });
            } else if (eff === "chill") {
              this.addStatus(target, "chill", 1, 2);
              events.push({ type: "status", targetUid: target.uid, label: "❄️ Beku", logText: `❄️ ${target.name} melambat!`, tone: "status" });
            } else if (eff === "atk_down") {
              this.addStatus(target, "atk_down", 1, 2);
              events.push({ type: "status", targetUid: target.uid, label: "⬇️ Lemah", logText: `⬇️ ATK ${target.name} turun!`, tone: "status" });
            }
          }

          // KO Check
          if (target.hp <= 0) {
            target.alive = false;
            target.shield = 0;
            target.statuses = [];
            const koMsg = `💀 ${target.name} tumbang!`;
            this.addLog(koMsg, "info");
            events.push({ type: "ko", targetUid: target.uid, label: "KO!", logText: koMsg, tone: "info" });
          }
          if (this.checkOutcome(events)) break;
        }

        if (this.checkOutcome(events)) break;

        // Self/Team non-target effects
        const eff = card.cardDef.effect;
        if (eff === "heal_self") {
          const heal = card.cardDef.effectValue ?? 50;
          actor.hp = Math.min(actor.maxHp, actor.hp + heal);
          const msg = `💚 ${actor.name} pulih +${heal} HP.`;
          this.addLog(msg, actor.side);
          events.push({ type: "heal", targetUid: actor.uid, value: heal, label: `+${heal} HP`, logText: msg, tone: actor.side });
        } else if (eff === "heal_team") {
          const heal = card.cardDef.effectValue ?? 40;
          const allies = (actor.side === "player" ? this.playerUnits : this.enemyUnits).filter((u) => this.isActive(u));
          for (const ally of allies) {
            ally.hp = Math.min(ally.maxHp, ally.hp + heal);
            events.push({ type: "heal", targetUid: ally.uid, value: heal, label: `+${heal} HP`, logText: `💚 ${ally.name} pulih +${heal} HP.`, tone: actor.side });
          }
          this.addLog(`🌿 Tim ${actor.name} pulih +${heal} HP!`, actor.side);
        } else if (eff === "regen") {
          this.addStatus(actor, "regen", 1, card.cardDef.effectValue ?? 2);
        } else if (eff === "haste") {
          this.addStatus(actor, "haste", 1, 2);
        } else if (eff === "atk_up") {
          this.addStatus(actor, "atk_up", 1, 2);
        } else if (eff === "cleanse") {
          actor.statuses = actor.statuses.filter((s) => ["haste", "atk_up", "regen"].includes(s.type));
        } else if (eff === "energy_gain") {
          if (actor.side === "player") this.playerEnergy = Math.min(this.maxEnergy, this.playerEnergy + 1);
          else this.enemyEnergy = Math.min(this.maxEnergy, this.enemyEnergy + 1);
          events.push({ type: "energy", actorUid: actor.uid, targetUid: actor.uid, value: 1, label: "+1 ⚡", logText: `⚡ ${actor.name} menghasilkan +1 Energi!`, tone: actor.side });
        } else if (eff === "draw") {
          this.drawCards(actor.side, 1);
        }

        if (this.checkOutcome(events)) break;
      }
      if (this.checkOutcome(events)) break;
    }

    // Clear queues
    this.playerQueue = {};
    this.enemyQueue = {};

    // 4. End of round status ticks & Alam passive
    if (!this.checkOutcome(events)) {
      for (const u of [...this.playerUnits, ...this.enemyUnits]) {
        if (this.checkOutcome(events)) break;
        if (!this.isActive(u)) continue;
        // Alam passive: heal 6% maxHp
        if (u.element === "alam" && u.hp < u.maxHp) {
          const heal = Math.max(12, Math.round(u.maxHp * 0.06));
          u.hp = Math.min(u.maxHp, u.hp + heal);
          events.push({ type: "passive", targetUid: u.uid, value: heal, label: `+${heal} 🌿`, logText: `🌿 Pasif Regenerasi Akar: ${u.name} +${heal} HP.`, tone: "passive" });
        }
        // Status ticks
        for (const st of [...u.statuses]) {
          if (st.type === "poison") {
            const dmg = st.stacks * 12;
            u.hp = Math.max(0, u.hp - dmg);
            events.push({ type: "status", targetUid: u.uid, value: dmg, label: `-${dmg} ☠️`, logText: `☠️ Racun melukai ${u.name} (-${dmg}).`, tone: "status" });
          } else if (st.type === "burn") {
            const dmg = 18;
            u.hp = Math.max(0, u.hp - dmg);
            events.push({ type: "status", targetUid: u.uid, value: dmg, label: `-${dmg} 🔥`, logText: `🔥 Bakar melukai ${u.name} (-${dmg}).`, tone: "status" });
          } else if (st.type === "regen") {
            const heal = 28;
            u.hp = Math.min(u.maxHp, u.hp + heal);
            events.push({ type: "heal", targetUid: u.uid, value: heal, label: `+${heal} 💚`, logText: `💚 Regen memulihkan ${u.name} (+${heal}).`, tone: "status" });
          }
          st.duration -= 1;
          if (u.hp <= 0) {
            u.hp = 0;
            u.alive = false;
            u.shield = 0;
            u.statuses = [];
            const koMsg = "💀 " + u.name + " tumbang akibat efek status!";
            this.addLog(koMsg, "info");
            events.push({ type: "ko", targetUid: u.uid, label: "KO!", logText: koMsg, tone: "info" });
          }
          if (this.checkOutcome(events)) break;
          if (!this.isActive(u)) break;
        }
        u.statuses = u.statuses.filter((s) => s.duration > 0);
        if (u.hp <= 0 && u.alive) {
          u.alive = false;
          u.shield = 0;
          u.statuses = [];
          events.push({ type: "ko", targetUid: u.uid, label: "KO!", logText: `💀 ${u.name} tumbang akibat efek status!`, tone: "info" });
        }
      }
    }

    this.checkOutcome(events);

    // Remove dead units' cards from hands
    const aliveP = new Set(this.playerUnits.filter((u) => this.isActive(u)).map((u) => u.uid));
    const aliveE = new Set(this.enemyUnits.filter((u) => this.isActive(u)).map((u) => u.uid));
    this.playerHand = this.playerHand.filter((c) => aliveP.has(c.ownerUid));
    this.enemyHand = this.enemyHand.filter((c) => aliveE.has(c.ownerUid));

    if (!this.checkOutcome(events)) {
      this.round += 1;
      this.playerEnergy = Math.min(this.maxEnergy, this.playerEnergy + 2);
      this.enemyEnergy = Math.min(this.maxEnergy, this.enemyEnergy + 2);
      this.drawCards("player", 3);
      this.drawCards("enemy", 3);
      const passiveEvts = this.applyStartOfRoundPassives();
      events.push(...passiveEvts);
      this.status = "planning";
    }

    return events;
  }

  public isActive(u: BattleUnit | undefined): boolean {
    return !!u && u.alive && u.hp > 0;
  }

  public getTurnOrder(): BattleUnit[] {
    return [...this.playerUnits, ...this.enemyUnits]
      .filter((u) => this.isActive(u))
      .sort((a, b) => this.getEffectiveSpeed(b) - this.getEffectiveSpeed(a));
  }

  public checkOutcome(events?: BattleActionEvent[]): boolean {
    for (const u of [...this.playerUnits, ...this.enemyUnits]) {
      if (u.alive && !(u.hp > 0)) {
        u.hp = 0;
        u.alive = false;
        u.shield = 0;
        u.statuses = [];
        const msg = "💀 " + u.name + " tumbang!";
        this.addLog(msg, "info");
        events?.push({ type: "ko", targetUid: u.uid, label: "KO!", logText: msg, tone: "info" });
      }
    }
    if (this.status === "won" || this.status === "lost") return true;
    const pAlive = this.playerUnits.some((u) => this.isActive(u));
    const eAlive = this.enemyUnits.some((u) => this.isActive(u));
    if (!eAlive || !pAlive) {
      this.status = !eAlive ? "won" : "lost";
      return true;
    }
    return false;
  }

  /** Restore a playable turn after a round was interrupted. */
  public recoverPlanning(): void {
    if (this.checkOutcome()) return;
    if (this.status !== "resolving") return;
    this.playerDiscard.push(...Object.values(this.playerQueue).flat());
    this.enemyDiscard.push(...Object.values(this.enemyQueue).flat());
    this.playerQueue = {};
    this.enemyQueue = {};
    this.status = "planning";
  }

  public getStarsEarned(): number {
    if (this.status !== "won") return 0;
    const aliveCount = this.playerUnits.filter((u) => this.isActive(u)).length;
    if (aliveCount >= 3) return 3;
    if (aliveCount === 2) return 2;
    return 1;
  }

  public getTotalQueuedCount(): number {
    return Object.values(this.playerQueue).reduce((s, arr) => s + arr.length, 0);
  }
}

export { ARENA_TIERS };
