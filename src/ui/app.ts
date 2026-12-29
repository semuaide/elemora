import {
  BattleActionEvent,
  BattleEngine,
} from "../engine/battle";
import {
  awardConsolationBookOnLoss,
  breedCreatures,
  claimQuest,
  computeMaxHp,
  computeStat,
  countClaimableQuests,
  evolveCreature,
  feedXpBerry,
  getActiveTeam,
  getAdaptiveDifficulty,
  grantXpToCreature,
  hatchEgg,
  loadSave,
  saveGame,
  unlockNextBookOnWin,
  upgradePart,
  xpForNextLevel,
} from "../engine/storage";
import { sound } from "../engine/audio";
import { ELEMENTS, ELEMENT_ORDER } from "../data/elements";
import { getCardDef } from "../data/parts";
import { CREATURE_TEMPLATES, TEMPLATE_MAP } from "../data/creatures";
import { getArenaTier, REGIONS, STAGES } from "../data/stages";
import { BOOKS, getBookById } from "../data/books";
import { QUESTS } from "../data/quests";
import { ElementType, OwnedCreature, PartSlot, SaveData, StatusType } from "../types";
import { renderCreatureSVG, renderRegionBgSVG } from "./creatureArt";

type Screen = "title" | "map" | "team" | "battle" | "result" | "breeding" | "vault";

interface ResultSummary {
  won: boolean;
  mode: "stage" | "arena";
  stageId?: number;
  stars: number;
  coinsEarned: number;
  crystalsEarned: number;
  xpEarned: number;
  leveledNames: string[];
  arenaDelta?: number;
  bookId: number;
  bookIsNew: boolean;
  isConsolation: boolean;
  adaptiveLabel: string;
}

const STATUS_ICONS: Record<StatusType, string> = {
  poison: "☠️",
  stun: "💫",
  burn: "🔥",
  chill: "❄️",
  haste: "⚡",
  atk_up: "⬆️",
  atk_down: "⬇️",
  regen: "💚",
};

export class ElemoraApp {
  private root: HTMLElement;
  private save: SaveData;
  private screen: Screen = "title";
  private selectedRegionId = REGIONS[0].id;
  private teamFilter: ElementType | "all" = "all";
  private selectedTeamSlot = 0;
  private detailCreatureUid: string | null = null;
  private shopTab: "shop" | "breed" = "shop";
  private breedParentA: string | null = null;
  private breedParentB: string | null = null;
  private pickingBreedSlot: "A" | "B" | null = null;
  private revealCreature: { creature: OwnedCreature; title: string; subtitle: string } | null = null;
  private readingBookId: number | null = null;
  private showQuestsModal = false;
  private showElementModal = false;
  private showLogModal = false;
  private tutorialStep: number | null = null;

  private battle: BattleEngine | null = null;
  private autoBattle = false;
  private isAnimating = false;
  private battleToken = 0;
  private roundStartedAt = 0;
  private roundDeadline = 0;
  private finalDeadline = 0;
  private idleSince = 0;
  private autoTimer: number | null = null;
  private playbackEvent: BattleActionEvent | null = null;
  private finishedBattles = new WeakSet<BattleEngine>();
  private result: ResultSummary | null = null;
  private toastMsg: string | null = null;
  private toastTimer: number | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    this.save = loadSave();
    sound.setBgm(this.save.bgmEnabled);
    sound.setSfx(this.save.sfxEnabled);
    if (!this.save.tutorialSeen) {
      this.tutorialStep = 0;
    }
    this.render();
    window.addEventListener("pointerdown", () => sound.unlock(), { once: true });
    window.setInterval(() => this.watchBattle(), 250);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) this.watchBattle();
    });
    window.addEventListener("pageshow", () => this.watchBattle());
    // Expose debug hook for automated Playwright testing
    (window as unknown as Record<string, unknown>).__ELEMORA__ = this;
  }

  public showToast(msg: string) {
    this.toastMsg = msg;
    this.renderToastOnly();
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastMsg = null;
      this.renderToastOnly();
    }, 2400);
  }

  private renderToastOnly() {
    const existing = this.root.querySelector(".toast");
    if (existing) existing.remove();
    if (this.toastMsg) {
      const el = document.createElement("div");
      el.className = "toast";
      el.textContent = this.toastMsg;
      this.root.appendChild(el);
    }
  }

  public navigate(screen: Screen) {
    if (this.screen === "battle" && screen !== "battle") {
      this.cancelBattleFlow();
      this.autoBattle = false;
    }
    sound.play("click");
    this.screen = screen;
    this.render();
  }

  public startStageBattle(stageId: number) {
    const stage = STAGES.find((s) => s.id === stageId);
    if (!stage) return;
    const region = REGIONS.find((r) => r.id === stage.regionId) ?? REGIONS[0];
    const adapt = getAdaptiveDifficulty(this.save);
    this.battle = new BattleEngine({
      mode: "stage",
      stage,
      playerTeam: getActiveTeam(this.save),
      enemyStatMult: adapt.enemyStatMult,
      aiAggression: adapt.aiAggression,
      regionBgTheme: region.bgTheme,
      title: `Stage ${stage.id}: ${stage.name}`,
    });
    this.cancelBattleFlow();
    this.idleSince = Date.now();
    this.screen = "battle";
    sound.play("click");
    this.render();
  }

  public startArenaBattle() {
    const tier = getArenaTier(this.save.arenaRating);
    const adapt = getAdaptiveDifficulty(this.save);
    const themes = ["volcano", "forest", "lagoon", "storm", "canyon", "twilight"];
    const theme = themes[Math.floor(Math.random() * themes.length)];
    this.battle = new BattleEngine({
      mode: "arena",
      arenaRating: this.save.arenaRating,
      playerTeam: getActiveTeam(this.save),
      enemyStatMult: adapt.enemyStatMult,
      aiAggression: adapt.aiAggression,
      regionBgTheme: theme,
      title: `Arena ${tier.icon} ${tier.name} (Rating ${this.save.arenaRating})`,
    });
    this.cancelBattleFlow();
    this.idleSince = Date.now();
    this.screen = "battle";
    sound.play("click");
    this.render();
  }

  private cancelBattleFlow() {
    this.battleToken++;
    if (this.autoTimer !== null) {
      window.clearTimeout(this.autoTimer);
      this.autoTimer = null;
    }
    this.playbackEvent = null;
    this.isAnimating = false;
  }

  private animationDelay(ms: number): Promise<void> {
    return new Promise((resolve) => {
      let timer = 0;
      let safety = 0;
      const finish = () => {
        window.clearTimeout(timer);
        window.clearTimeout(safety);
        resolve();
      };
      timer = window.setTimeout(finish, ms);
      safety = window.setTimeout(finish, ms + 750);
    });
  }

  private scheduleAuto(b: BattleEngine) {
    if (this.autoTimer !== null) {
      window.clearTimeout(this.autoTimer);
      this.autoTimer = null;
    }
    if (!this.autoBattle || this.screen !== "battle" || this.battle !== b) return;
    const token = this.battleToken;
    this.autoTimer = window.setTimeout(() => {
      this.autoTimer = null;
      if (token !== this.battleToken || this.battle !== b || this.screen !== "battle") return;
      if (this.autoBattle) void this.runRound();
    }, this.save.battleSpeed === 2 ? 280 : 520);
  }

  private playFxSafely(ev: BattleActionEvent) {
    try {
      this.playEventFx(ev);
      this.renderBattleArenaUnitsOnly();
    } catch (err) {
      console.warn("Animasi pertarungan dilewati.", err);
    }
  }

  private syncSpeedStrip() {
    const b = this.battle;
    const strip = this.root.querySelector(".speed-strip");
    if (!b || !strip) return;
    const snap = this.playbackEvent?.snapshot;
    const units = [...b.playerUnits, ...b.enemyUnits]
      .map((u) => {
        const v = snap?.[u.uid];
        return {
          u,
          alive: v ? v.alive && v.hp > 0 : b.isActive(u),
          spd: v ? v.spd : b.getEffectiveSpeed(u),
        };
      })
      .filter((x) => x.alive)
      .sort((a, c) => c.spd - a.spd);
    const html = units
      .map(({ u, spd }) => '<span class="spd-chip ' + u.side + '">' + ELEMENTS[u.element].icon + " " + u.name.split(" ")[0] + " " + spd + "</span>")
      .join("");
    const current = Array.from(strip.querySelectorAll(".spd-chip")).map((el) => el.outerHTML).join("");
    if (current !== html) {
      strip.querySelectorAll(".spd-chip").forEach((el) => el.remove());
      strip.insertAdjacentHTML("beforeend", html);
    }
  }

  private syncBattleControls() {
    const b = this.battle;
    if (!b || this.screen !== "battle") return;
    const ended = b.status === "won" || b.status === "lost";
    const ready = !this.isAnimating && b.status === "planning";
    const btn = this.root.querySelector<HTMLButtonElement>("#btnEndTurn");
    if (btn) btn.disabled = !(ready || ended);
    this.root.querySelectorAll<HTMLElement>("[data-play-card]").forEach((el) => {
      const card = b.playerHand.find((c) => c.instanceId === el.dataset.playCard);
      const owner = card ? b.playerUnits.find((u) => u.uid === card.ownerUid) : undefined;
      const usable = !!card && b.isActive(owner) && b.playerEnergy >= card.cardDef.cost && (ready || ended);
      el.classList.toggle("cant-afford", !usable);
    });
  }

  private unlockPlayerTurn() {
    this.isAnimating = false;
    this.playbackEvent = null;
    this.idleSince = Date.now();
    const b = this.battle;
    if (!b) return;
    if (b.status === "resolving") b.recoverPlanning();
    if (this.screen !== "battle") return;
    try {
      this.render();
    } catch (err) {
      console.warn("Tampilan pertarungan akan dipulihkan.", err);
      this.renderBattleArenaUnitsOnly();
    }
    this.syncBattleControls();
  }

  private recoverRound(b: BattleEngine) {
    if (this.battle !== b || this.screen !== "battle") return;
    this.cancelBattleFlow();
    if (b.checkOutcome()) {
      this.finishBattle(b.status === "won");
      return;
    }
    this.unlockPlayerTurn();
    this.scheduleAuto(b);
  }

  private watchBattle() {
    const b = this.battle;
    if (!b || this.screen !== "battle") return;
    if (this.finishedBattles.has(b)) {
      if (this.result) {
        this.screen = "result";
        this.render();
      }
      return;
    }
    try {
      const now = Date.now();
      if (b.checkOutcome()) {
        // A decisive round gets only a brief final animation before rewards appear.
        if (!this.isAnimating || now >= this.finalDeadline) {
          this.finishBattle(b.status === "won");
        }
        return;
      }
      if (this.isAnimating && now >= this.roundDeadline) {
        this.recoverRound(b);
        return;
      }
      if (!this.isAnimating) {
        if (b.status === "resolving") {
          this.recoverRound(b);
          return;
        }
        this.syncBattleControls();
        this.syncSpeedStrip();
        if (this.autoBattle && this.autoTimer === null && now - this.idleSince >= 1500) {
          this.idleSince = now;
          this.scheduleAuto(b);
        }
      }
    } catch (err) {
      console.warn("Pemulihan pertarungan dicoba kembali.", err);
    }
  }

  private async runRound() {
    const b = this.battle;
    if (!b || this.screen !== "battle" || this.finishedBattles.has(b)) return;
    if (b.checkOutcome()) {
      this.finishBattle(b.status === "won");
      return;
    }
    if (this.isAnimating) {
      if (Date.now() >= this.roundDeadline) this.recoverRound(b);
      return;
    }

    this.cancelBattleFlow();
    const token = this.battleToken;
    const current = () => token === this.battleToken && this.battle === b && this.screen === "battle";
    this.isAnimating = true;
    this.roundStartedAt = Date.now();
    this.roundDeadline = this.roundStartedAt + 3000;
    this.finalDeadline = 0;

    try {
      if (this.autoBattle) b.autoQueuePlayerCards();
      const prevCombos = b.combosTriggered;
      let events: BattleActionEvent[] = [];
      try {
        events = b.resolveRound();
      } catch (err) {
        console.warn("Ronde pertarungan dipulihkan.", err);
        b.recoverPlanning();
      }
      b.checkOutcome();
      const newCombos = b.combosTriggered - prevCombos;
      if (newCombos > 0) {
        this.save.quests.combosTriggered += newCombos;
        saveGame(this.save);
      }

      const ended = b.status === "won" || b.status === "lost";
      if (ended) {
        // Do not replay earlier actions over a battlefield whose final result is already known.
        const fast = this.save.battleSpeed === 2;
        this.finalDeadline = Date.now() + (fast ? 1000 : 1400);
        this.roundDeadline = this.finalDeadline;
        this.playbackEvent = null;
        let decisive: BattleActionEvent | undefined;
        for (let i = events.length - 1; i >= 0; i--) {
          const ev = events[i];
          if (ev.type === "attack" || (ev.type === "status" && ev.value !== undefined)) {
            decisive = ev;
            break;
          }
        }
        const finalEvent = decisive ?? events[events.length - 1];
        if (finalEvent) {
          this.playFxSafely({ ...finalEvent, snapshot: undefined });
        } else {
          this.renderBattleArenaUnitsOnly();
        }
        const winners = b.status === "won" ? b.playerUnits : b.enemyUnits;
        for (const w of winners) {
          if (b.isActive(w)) this.root.querySelector('[data-unit-uid="' + w.uid + '"]')?.classList.add("winner");
        }
        this.syncBattleControls();
        await this.animationDelay(fast ? 350 : 650);
        if (!current()) return;
        this.finishBattle(b.status === "won");
        return;
      }

      this.syncBattleControls();
      this.roundDeadline = Date.now() + events.length * 440 + 3000;
      for (const ev of events) {
        if (!current()) return;
        if (b.checkOutcome()) {
          this.finishBattle(b.status === "won");
          return;
        }
        this.playbackEvent = ev;
        this.playFxSafely(ev);
        await this.animationDelay(this.save.battleSpeed === 2 ? 230 : 440);
      }
      if (!current()) return;
      if (b.checkOutcome()) {
        this.finishBattle(b.status === "won");
        return;
      }
      this.unlockPlayerTurn();
      this.scheduleAuto(b);
    } catch (err) {
      console.warn("Pertarungan dipulihkan setelah kesalahan.", err);
      if (current()) this.recoverRound(b);
    } finally {
      if (current() && this.isAnimating) {
        this.isAnimating = false;
        this.playbackEvent = null;
        this.idleSince = Date.now();
      }
    }
  }

  private setExpr(unitEl: Element, expr: string) {
    const svg = unitEl.querySelector(".creature-svg");
    if (!svg) return;
    svg.classList.remove("expr-idle", "expr-attack", "expr-hurt", "expr-low", "expr-faint", "expr-happy");
    svg.classList.add("expr-" + expr);
  }

  private spawnProjectile(actorEl: Element, targetEl: Element, element: string) {
    const arena = this.root.querySelector(".battle-arena") as HTMLElement | null;
    if (!arena) return;
    const ar = arena.getBoundingClientRect();
    const a1 = (actorEl.querySelector(".unit-art") ?? actorEl).getBoundingClientRect();
    const t1 = (targetEl.querySelector(".unit-art") ?? targetEl).getBoundingClientRect();
    const colors: Record<string, string> = { api: "#ff7b3a", air: "#5cc8ff", alam: "#6ee79a", petir: "#ffe066", batu: "#d9a066", bayangan: "#c08cff" };
    const icons: Record<string, string> = { api: "🔥", air: "💧", alam: "🍃", petir: "⚡", batu: "🪨", bayangan: "🌙" };
    const proj = document.createElement("div");
    proj.className = "projectile";
    proj.style.background = colors[element] ?? "#fff";
    proj.style.color = colors[element] ?? "#fff";
    proj.textContent = icons[element] ?? "";
    const sx = a1.left + a1.width / 2 - ar.left;
    const sy = a1.top + a1.height * 0.45 - ar.top;
    const tx = t1.left + t1.width / 2 - ar.left;
    const ty = t1.top + t1.height * 0.5 - ar.top;
    proj.style.left = sx + "px";
    proj.style.top = sy + "px";
    arena.appendChild(proj);
    const dur = this.save.battleSpeed === 2 ? 150 : 260;
    proj.style.transitionDuration = dur + "ms";
    requestAnimationFrame(() => {
      proj.style.left = tx + "px";
      proj.style.top = ty + "px";
      proj.style.transform = "scale(1.25)";
    });
    setTimeout(() => {
      proj.remove();
      const burst = document.createElement("div");
      burst.className = "impact-burst";
      burst.style.left = tx + "px";
      burst.style.top = ty + "px";
      arena.appendChild(burst);
      setTimeout(() => burst.remove(), 400);
    }, dur);
  }

  private playEventFx(ev: BattleActionEvent) {
    const fast = this.save.battleSpeed === 2;
    if (ev.type === "attack") {
      sound.play(ev.isCrit ? "crit" : "hit");
      let actorSide = "player";
      if (ev.actorUid) {
        const actorEl = this.root.querySelector(`[data-unit-uid="${ev.actorUid}"]`);
        const unit = this.battle?.getUnit(ev.actorUid);
        if (actorEl && unit) {
          actorSide = unit.side;
          const cls = unit.side === "player" ? "anim-attack-right" : "anim-attack-left";
          actorEl.classList.remove(cls);
          void (actorEl as HTMLElement).offsetWidth;
          actorEl.classList.add(cls);
          setTimeout(() => actorEl.classList.remove(cls), 520);
          if (ev.targetUid && ev.targetUid !== ev.actorUid) {
            const targetEl = this.root.querySelector(`[data-unit-uid="${ev.targetUid}"]`);
            if (targetEl) this.spawnProjectile(actorEl, targetEl, unit.element);
          }
        }
      }
      if (ev.targetUid) {
        const targetEl = this.root.querySelector(`[data-unit-uid="${ev.targetUid}"]`);
        if (targetEl) {
          const cls = actorSide === "player" ? "anim-hit-right" : "anim-hit-left";
          setTimeout(() => {
            targetEl.classList.add(cls);
            setTimeout(() => targetEl.classList.remove(cls), 440);
          }, fast ? 140 : 250);
          this.spawnFloatPop(targetEl, ev.label ?? "", ev.isCrit ? "crit" : "");
        }
      }
    } else if (ev.type === "shield") {
      sound.play("shield");
      if (ev.targetUid) {
        const el = this.root.querySelector(`[data-unit-uid="${ev.targetUid}"]`);
        if (el) this.spawnFloatPop(el, ev.label ?? "+Perisai", "shield");
      }
    } else if (ev.type === "heal") {
      sound.play("heal");
      if (ev.targetUid) {
        const el = this.root.querySelector(`[data-unit-uid="${ev.targetUid}"]`);
        if (el) this.spawnFloatPop(el, ev.label ?? "+HP", "heal");
      }
    } else if (ev.type === "status" || ev.type === "stun_skip" || ev.type === "ko") {
      sound.play("debuff");
      if (ev.targetUid) {
        const el = this.root.querySelector(`[data-unit-uid="${ev.targetUid}"]`);
        if (el) {
          this.spawnFloatPop(el, ev.label ?? "", "");
          if (ev.type === "ko") el.classList.add("fainted", "dead");
        }
      }
    } else if (ev.type === "passive" || ev.type === "energy") {
      sound.play("buff");
      if (ev.targetUid) {
        const el = this.root.querySelector(`[data-unit-uid="${ev.targetUid}"]`);
        if (el) this.spawnFloatPop(el, ev.label ?? "", "heal");
      }
    }

    // Update ticker
    const ticker = this.root.querySelector(".log-ticker");
    if (ticker) ticker.textContent = ev.logText;
  }

  private spawnFloatPop(container: Element, text: string, cls: string) {
    const pop = document.createElement("div");
    pop.className = `float-pop ${cls}`;
    pop.textContent = text;
    container.appendChild(pop);
    setTimeout(() => pop.remove(), 920);
  }

  private renderBattleArenaUnitsOnly() {
    if (!this.battle) return;
    const snap = this.playbackEvent?.snapshot;
    for (const actual of [...this.battle.playerUnits, ...this.battle.enemyUnits]) {
      const v = snap?.[actual.uid];
      const u = v ? { ...actual, ...v } : actual;
      const el = this.root.querySelector(`[data-unit-uid="${u.uid}"]`);
      if (!el) continue;
      el.classList.toggle("dead", !(u.alive && u.hp > 0));
      el.classList.toggle("fainted", !(u.alive && u.hp > 0));
      if ((u.alive && u.hp > 0) && !el.classList.contains("winner")) {
        this.setExpr(el, u.hp < u.maxHp * 0.35 ? "low" : "idle");
      }
      const hpPct = Math.max(0, Math.round((u.hp / u.maxHp) * 100));
      const fill = el.querySelector(".hp-fill") as HTMLElement | null;
      if (fill) {
        fill.style.width = `${hpPct}%`;
        fill.classList.toggle("low", hpPct <= 30);
      }
      const hpTxt = el.querySelector(".unit-hp-txt");
      if (hpTxt) hpTxt.textContent = `${u.hp}/${u.maxHp}`;
      const shdEl = el.querySelector(".shield-wrap");
      if (shdEl) {
        shdEl.innerHTML = u.shield > 0 ? `<span class="shield-tag">🛡️ ${u.shield}</span>` : "";
      }
      const stEl = el.querySelector(".status-row");
      if (stEl) {
        stEl.innerHTML = u.statuses
          .map((s) => `<span class="status-badge">${STATUS_ICONS[s.type]}${s.stacks > 1 ? s.stacks : ""}</span>`)
          .join("");
      }
    }
    this.syncSpeedStrip();
  }

  private finishBattle(won: boolean) {
    if (!this.battle || this.finishedBattles.has(this.battle)) return;
    this.finishedBattles.add(this.battle);
    this.cancelBattleFlow();
    if (this.battle.status === "won" || this.battle.status === "lost") {
      won = this.battle.status === "won";
    }
    this.autoBattle = false;
    sound.play(won ? "win" : "lose");

    this.save.recentResults.push(won ? "W" : "L");
    if (this.save.recentResults.length > 12) this.save.recentResults.shift();
    if (won) this.save.wins += 1;
    else this.save.losses += 1;

    let coinsEarned = 0;
    let crystalsEarned = 0;
    let xpEarned = 0;
    let stars = 0;
    let arenaDelta: number | undefined;
    const leveledNames: string[] = [];

    if (this.battle.config.mode === "stage" && this.battle.config.stage) {
      const st = this.battle.config.stage;
      if (won) {
        stars = this.battle.getStarsEarned();
        const prevStars = this.save.stageStars[st.id] ?? 0;
        if (stars > prevStars) this.save.stageStars[st.id] = stars;
        if (st.id >= this.save.highestStageUnlocked && st.id < STAGES.length) {
          this.save.highestStageUnlocked = st.id + 1;
        }
        coinsEarned = st.rewardCoins + (stars === 3 ? 25 : 0);
        crystalsEarned = st.rewardCrystals;
        xpEarned = st.rewardXp;
        this.save.quests.battlesWon += 1;
      } else {
        coinsEarned = Math.round(st.rewardCoins * 0.25);
        xpEarned = Math.round(st.rewardXp * 0.35);
      }
    } else {
      // Arena mode
      const tier = getArenaTier(this.save.arenaRating);
      if (won) {
        stars = this.battle.getStarsEarned();
        this.save.arenaStreak += 1;
        if (this.save.arenaStreak > this.save.arenaBestStreak) {
          this.save.arenaBestStreak = this.save.arenaStreak;
        }
        arenaDelta = 28 + Math.min(20, this.save.arenaStreak * 4);
        this.save.arenaRating += arenaDelta;
        coinsEarned = 85 + tier.enemyLevel * 4 + this.save.arenaStreak * 10;
        crystalsEarned = 10 + Math.floor(tier.enemyLevel / 4);
        xpEarned = 75 + tier.enemyLevel * 5;
        this.save.quests.battlesWon += 1;
        this.save.quests.arenaWins += 1;
      } else {
        this.save.arenaStreak = 0;
        arenaDelta = -18;
        this.save.arenaRating = Math.max(900, this.save.arenaRating + arenaDelta);
        coinsEarned = 30;
        xpEarned = 30;
      }
    }

    this.save.coins += coinsEarned;
    this.save.crystals += crystalsEarned;

    // Grant XP to player's team
    const activeTeam = getActiveTeam(this.save);
    for (const c of activeTeam) {
      const res = grantXpToCreature(c, xpEarned);
      if (res.leveledUp) leveledNames.push(`${c.name} (Lv.${res.newLevel})`);
    }

    // Book Vault reward: win unlocks next book, loss STILL awards 1 consolation synopsis book!
    const bookReward = won
      ? unlockNextBookOnWin(this.save)
      : awardConsolationBookOnLoss(this.save);

    const adapt = getAdaptiveDifficulty(this.save);
    saveGame(this.save);

    this.result = {
      won,
      mode: this.battle.config.mode,
      stageId: this.battle.config.stage?.id,
      stars,
      coinsEarned,
      crystalsEarned,
      xpEarned,
      leveledNames,
      arenaDelta,
      bookId: bookReward.bookId,
      bookIsNew: bookReward.isNew,
      isConsolation: !won,
      adaptiveLabel: adapt.label,
    };

    this.screen = "result";
    this.render();
  }

  public render() {
    let html = "";
    switch (this.screen) {
      case "title":
        html = this.renderTitle();
        break;
      case "map":
        html = this.renderMap();
        break;
      case "team":
        html = this.renderTeam();
        break;
      case "battle":
        html = this.renderBattle();
        break;
      case "result":
        html = this.renderResult();
        break;
      case "breeding":
        html = this.renderBreedingShop();
        break;
      case "vault":
        html = this.renderVault();
        break;
    }

    // Modals
    if (this.detailCreatureUid) html += this.renderCreatureDetailModal();
    if (this.revealCreature) html += this.renderRevealModal();
    if (this.readingBookId !== null) html += this.renderBookReaderModal();
    if (this.showQuestsModal) html += this.renderQuestsModal();
    if (this.showElementModal) html += this.renderElementModal();
    if (this.showLogModal) html += this.renderLogModal();
    if (this.tutorialStep !== null) html += this.renderTutorialModal();
    if (this.toastMsg) html += `<div class="toast">${this.toastMsg}</div>`;

    this.root.innerHTML = html;
    this.bindEvents();
    if (this.screen === "battle" && this.playbackEvent) {
      const ev = this.playbackEvent;
      this.renderBattleArenaUnitsOnly();
      const ticker = this.root.querySelector(".log-ticker");
      if (ticker) ticker.textContent = ev.logText;
    }
  }

  private renderTopbar(title: string, backTo: Screen = "title"): string {
    return `<div class="topbar">
      <button class="btn btn-ghost" data-nav="${backTo}">← Kembali</button>
      <div class="topbar-title">${title}</div>
      <div class="currency-bar">
        <span class="pill">🪙 ${this.save.coins}</span>
        <span class="pill">💎 ${this.save.crystals}</span>
      </div>
    </div>`;
  }

  private renderTitle(): string {
    const team = getActiveTeam(this.save);
    const claimable = countClaimableQuests(this.save);
    const tier = getArenaTier(this.save.arenaRating);
    const totalStars = Object.values(this.save.stageStars).reduce((a, b) => a + b, 0);
    const booksOpen = new Set([...this.save.unlockedBookIds, ...this.save.consolationBookIds]).size;

    return `<div class="title-screen">
      <div class="title-top">
        <span class="brand-badge">★ SEMUAIDE GITHUB</span>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-ghost btn-sm" id="btnToggleBgm">${this.save.bgmEnabled ? "🔊 BGM" : "🔇 BGM"}</button>
          <button class="btn btn-ghost btn-sm" id="btnOpenTut">❓ Panduan</button>
        </div>
      </div>

      <div class="title-hero">
        <div class="title-logo">ELEMORA</div>
        <p class="title-sub">Pertarungan Kartu Makhluk Elemen • 36 Stage &amp; Arena</p>
        <div style="display:flex;justify-content:center;gap:6px;margin-top:8px;">
          <span class="pill">🪙 ${this.save.coins}</span>
          <span class="pill">💎 ${this.save.crystals}</span>
          <span class="pill">★ ${totalStars}/108</span>
        </div>
      </div>

      <div class="title-stage">
        <div class="team-col">
          ${team
            .slice(0, 2)
            .map(
              (c) => `<div class="showcase-unit">
              ${renderCreatureSVG(c, { size: 118 })}
            </div>`
            )
            .join("")}
        </div>
        <div class="vs-badge">VS</div>
        <div class="team-col">
          ${["baraon", "lembayung"]
            .map((id) => TEMPLATE_MAP[id])
            .map(
              (t) => `<div class="showcase-unit rival">
              ${renderCreatureSVG(t, { size: 118, flip: true })}
            </div>`
            )
            .join("")}
        </div>
      </div>

      <div class="title-menu">
        <button class="btn btn-primary title-btn-big" data-nav="map">
          🗺️ Peta Petualangan (Stage ${this.save.highestStageUnlocked}/36)
        </button>
        <button class="btn btn-purple title-btn-big" id="btnStartArena">
          ⚔️ Arena Tanpa Batas • ${tier.icon} ${tier.name} (${this.save.arenaRating})
        </button>
        <div class="title-grid">
          <button class="btn btn-blue" data-nav="team">🐾 Koleksi &amp; Tim (${this.save.creatures.length})</button>
          <button class="btn btn-green" data-nav="breeding">🥚 Telur &amp; Biakkan</button>
          <button class="btn btn-ghost" style="padding:11px;font-size:13px;" data-nav="vault">📚 Pustaka Buku (${booksOpen}/20)</button>
          <button class="btn btn-ghost" style="padding:11px;font-size:13px;" id="btnOpenQuests">
            🎯 Misi ${claimable > 0 ? `<span class="notif-dot">${claimable}</span>` : ""}
          </button>
        </div>
      </div>
    </div>`;
  }

  private renderMap(): string {
    const region = REGIONS.find((r) => r.id === this.selectedRegionId) ?? REGIONS[0];
    const stages = STAGES.filter((s) => s.regionId === region.id);
    const regionStars = stages.reduce((sum, s) => sum + (this.save.stageStars[s.id] ?? 0), 0);
    const elInfo = ELEMENTS[region.element];

    return `${this.renderTopbar("🗺️ Peta Petualangan")}
    <div class="screen-body">
      <div class="tabs">
        ${REGIONS.map((r) => {
          const rStages = STAGES.filter((s) => s.regionId === r.id);
          const unlocked = rStages.some((s) => s.id <= this.save.highestStageUnlocked);
          return `<button class="tab-btn ${r.id === region.id ? "active" : ""}" data-region="${r.id}">
            ${ELEMENTS[r.element].icon} ${r.name}${unlocked ? "" : " 🔒"}
          </button>`;
        }).join("")}
      </div>

      <div class="region-banner" style="background:linear-gradient(135deg, ${elInfo.darkColor}, #21163d);border-color:${elInfo.color};">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h2>${elInfo.icon} Wilayah ${region.index + 1}: ${region.name}</h2>
          <span class="pill" style="background:rgba(0,0,0,0.4);">★ ${regionStars}/18</span>
        </div>
        <p>${region.subtitle}</p>
      </div>

      <div class="stage-list">
        ${stages
          .map((st) => {
            const locked = st.id > this.save.highestStageUnlocked;
            const stars = this.save.stageStars[st.id] ?? 0;
            const starHtml = [1, 2, 3].map((i) => (i <= stars ? "★" : "☆")).join("");
            const bossTag = st.isFinalBoss
              ? "👑 BOS AKHIR"
              : st.isBoss
              ? "🔥 BOS WILAYAH"
              : st.isMiniBoss
              ? "⚔️ MINI-BOS"
              : `Stage ${st.id}`;
            return `<div class="stage-card ${st.isBoss || st.isMiniBoss ? "boss" : ""} ${locked ? "locked" : ""}">
              <div class="stage-num">${st.id}</div>
              <div class="stage-info">
                <div class="stage-name">${st.name}</div>
                <div class="stage-meta">${bossTag} • Lv.${st.enemies[0].level} • 🪙${st.rewardCoins} 💎${st.rewardCrystals}</div>
                <div class="stars-row">${starHtml}</div>
              </div>
              <button class="btn ${locked ? "btn-ghost" : "btn-primary"} btn-sm" ${locked ? "disabled" : ""} data-play-stage="${st.id}">
                ${locked ? "🔒" : "Lawan!"}
              </button>
            </div>`;
          })
          .join("")}
      </div>
    </div>`;
  }

  private renderTeam(): string {
    const team = getActiveTeam(this.save);
    const slotLabels = ["Depan (Tank)", "Tengah", "Belakang"];
    const teamUids = new Set(team.map((c) => c.uid));
    const filtered = this.save.creatures.filter((c) =>
      this.teamFilter === "all" ? true : c.element === this.teamFilter
    );
    const ownedTemplates = new Set(this.save.creatures.map((c) => c.templateId));
    const lockedTemplates = CREATURE_TEMPLATES.filter(
      (t) => !ownedTemplates.has(t.id) && (this.teamFilter === "all" || t.element === this.teamFilter)
    );

    return `${this.renderTopbar("🐾 Koleksi & Tim")}
    <div class="screen-body">
      <div class="team-slots-panel">
        <div class="preset-row">
          <div style="display:flex;gap:5px;">
            ${this.save.presets
              .map(
                (p, i) => `<button class="tab-btn ${i === this.save.activePresetIndex ? "active" : ""}" style="padding:4px 9px;font-size:11px;" data-preset="${i}">${p.name}</button>`
              )
              .join("")}
          </div>
          <span style="font-size:11px;color:var(--text-muted);">Tap slot lalu pilih makhluk</span>
        </div>

        <div class="team-slots">
          ${[0, 1, 2]
            .map((idx) => {
              const c = team[idx];
              return `<div class="team-slot ${c ? "filled" : ""} ${this.selectedTeamSlot === idx ? "selected-slot" : ""}" data-select-slot="${idx}">
                <div class="slot-label">${slotLabels[idx]}</div>
                ${c ? renderCreatureSVG(c, { size: 74 }) : "<div style='height:74px;display:flex;align-items:center;justify-content:center;'>+</div>"}
                <div style="font-size:11px;font-weight:900;">${c ? c.name : "Kosong"}</div>
                <div style="font-size:10px;color:var(--gold);">${c ? `Lv.${c.level} • ${"★".repeat(c.stars)}` : ""}</div>
              </div>`;
            })
            .join("")}
        </div>
      </div>

      <div class="tabs">
        <button class="tab-btn ${this.teamFilter === "all" ? "active" : ""}" data-filter="all">Semua (${this.save.creatures.length})</button>
        ${ELEMENT_ORDER.map(
          (el) => `<button class="tab-btn ${this.teamFilter === el ? "active" : ""}" data-filter="${el}">${ELEMENTS[el].icon} ${ELEMENTS[el].name}</button>`
        ).join("")}
      </div>

      <div class="roster-grid">
        ${filtered
          .map((c) => {
            const inTeam = teamUids.has(c.uid);
            return `<div class="creature-tile ${inTeam ? "in-team" : ""}" data-pick-creature="${c.uid}">
              <span class="elem-dot">${ELEMENTS[c.element].icon}</span>
              <span class="lv-pill">Lv.${c.level}</span>
              ${renderCreatureSVG(c, { size: 78 })}
              <div class="tile-name">${c.name}</div>
              <div class="tile-sub">${"★".repeat(c.stars)} ${c.isBred ? "• Keturunan" : ""}</div>
              <div style="display:flex;gap:4px;margin-top:5px;justify-content:center;">
                <button class="btn btn-ghost btn-sm" style="padding:3px 7px;font-size:10px;" data-detail-uid="${c.uid}">Detail</button>
                <button class="btn ${inTeam ? "btn-green" : "btn-blue"} btn-sm" style="padding:3px 7px;font-size:10px;" data-equip-uid="${c.uid}">${inTeam ? "Di Tim" : "Pilih"}</button>
              </div>
            </div>`;
          })
          .join("")}
      </div>

      ${
        lockedTemplates.length > 0
          ? `<div style="font-size:12px;font-weight:800;color:var(--text-muted);margin-top:4px;">Ensiklopedia Belum Dimiliki (${lockedTemplates.length}) — Tetaskan Telur!</div>
          <div class="roster-grid">
            ${lockedTemplates
              .map(
                (t) => `<div class="creature-tile" style="opacity:0.52;cursor:default;">
                  <span class="elem-dot">${ELEMENTS[t.element].icon}</span>
                  <div style="filter:brightness(0.35);">${renderCreatureSVG(t, { size: 72 })}</div>
                  <div class="tile-name">${t.name}</div>
                  <div class="tile-sub">${t.rarity.toUpperCase()}</div>
                </div>`
              )
              .join("")}
          </div>`
          : ""
      }
    </div>`;
  }

  private renderBattle(): string {
    if (!this.battle) return "";
    const b = this.battle;
    const latestLog = b.logs[0]?.text ?? "Pilih kartu untuk memulai!";
    const queuedCount = b.getTotalQueuedCount();

    const renderUnit = (u: typeof b.playerUnits[0]) => {
      const hpPct = Math.max(0, Math.round((u.hp / u.maxHp) * 100));
      const queued = u.side === "player" ? b.playerQueue[u.uid] ?? [] : [];
      const elInfo = ELEMENTS[u.element];
      const lowHp = b.isActive(u) && u.hp < u.maxHp * 0.35;
      return `<div class="battle-unit slot-${u.slotIndex} ${!b.isActive(u) ? "dead fainted" : ""}" data-unit-uid="${u.uid}" data-side="${u.side}">
        <div class="queued-pills">
          ${queued
            .map(
              (c) => `<span class="queued-pill" style="background:${ELEMENTS[c.cardDef.element].color};" data-unqueue-owner="${u.uid}" data-unqueue-id="${c.instanceId}" title="Tap untuk batal">${c.cardDef.cost}⚡ ${c.cardDef.name.split(" ")[0]}</span>`
            )
            .join("")}
        </div>
        <div class="unit-bars">
          <div class="unit-name-row">
            <span>${elInfo.icon} ${u.name}</span>
          </div>
          <div class="hp-bar">
            <div class="hp-fill ${u.side === "enemy" ? "enemy" : ""} ${hpPct <= 30 ? "low" : ""}" style="width:${hpPct}%"></div>
            <span class="unit-hp-txt hp-in-bar">${u.hp}/${u.maxHp}</span>
          </div>
          <div class="shield-wrap">${u.shield > 0 ? `<span class="shield-tag">🛡️ ${u.shield}</span>` : ""}</div>
          <div class="status-row">
            ${u.statuses.map((s) => `<span class="status-badge">${STATUS_ICONS[s.type]}${s.stacks > 1 ? s.stacks : ""}</span>`).join("")}
          </div>
        </div>
        <div class="unit-art">
          <div class="unit-motion">
            ${renderCreatureSVG(u, { flip: u.side === "enemy", size: 124, expr: !b.isActive(u) ? "faint" : lowHp ? "low" : "idle" })}
          </div>
        </div>
      </div>`;
    };

    return `<div class="battle-screen">
      <div class="battle-hud">
        <div class="battle-hud-left">
          <button class="hud-chip" id="btnFlee">✕</button>
          <span class="hud-chip">Ronde ${b.round}</span>
        </div>
        <div class="battle-hud-right">
          <button class="hud-chip ${this.save.battleSpeed === 2 ? "active" : ""}" id="btnSpeed">${this.save.battleSpeed}x</button>
          <button class="hud-chip ${this.autoBattle ? "active" : ""}" id="btnAuto">Auto</button>
          <button class="hud-chip" id="btnElemChart">Elemen</button>
          <button class="hud-chip" id="btnOpenLog">Log</button>
        </div>
      </div>

      <div class="battle-arena">
        ${renderRegionBgSVG(b.config.regionBgTheme)}
        <div class="arena-title-pill">${b.config.title}</div>
        <div class="arena-units">
          <div class="side-col side-player">
            ${b.playerUnits.map(renderUnit).join("")}
          </div>
          <div class="side-col side-enemy">
            ${b.enemyUnits.map(renderUnit).join("")}
          </div>
        </div>
      </div>

      <div class="speed-strip">
        <span style="font-size:10px;font-weight:900;color:var(--gold);flex-shrink:0;">Urutan SPD:</span>
        ${b.getTurnOrder()
          .map(
            (u) => `<span class="spd-chip ${u.side}">${ELEMENTS[u.element].icon} ${u.name.split(" ")[0]} ${b.getEffectiveSpeed(u)}</span>`
          )
          .join("")}
      </div>

      <div class="battle-midbar">
        <div class="energy-orb">⚡ ${b.playerEnergy}/${b.maxEnergy}</div>
        <div class="log-ticker" id="btnTickerLog">${latestLog}</div>
        <button class="btn btn-green attack-btn" id="btnEndTurn" ${(this.isAnimating && b.status !== "won" && b.status !== "lost") ? "disabled" : ""}>
          ${queuedCount > 0 ? `SERANG (${queuedCount})!` : "LEWATI"}
        </button>
      </div>

      <div class="hand-tray">
        ${
          b.playerHand.length === 0
            ? `<div style="margin:auto;color:var(--text-muted);font-size:13px;font-weight:800;">Semua kartu sudah dipasang — tekan SERANG!</div>`
            : b.playerHand
                .map((card) => {
                  const owner = b.playerUnits.find((u) => u.uid === card.ownerUid);
                  const el = ELEMENTS[card.cardDef.element];
                  const canAfford = b.playerEnergy >= card.cardDef.cost && b.isActive(owner) && !this.isAnimating && b.status === "planning";
                  const lvMult = 1 + (card.partLevel - 1) * 0.12;
                  const atkShow = Math.round(card.cardDef.attack * lvMult);
                  const shdShow = Math.round(card.cardDef.shield * lvMult);
                  return `<div class="skill-card ${canAfford ? "" : "cant-afford"}" style="border-color:${el.color};background:linear-gradient(180deg, ${el.darkColor} 0%, #1d1536 100%);" data-play-card="${card.instanceId}">
                    <div>
                      <div class="card-top-row">
                        <span class="card-cost">${card.cardDef.cost}</span>
                        <span class="card-owner">${el.icon} ${owner?.name ?? ""}</span>
                      </div>
                      <div class="card-name">${card.cardDef.name}</div>
                      <div class="card-emblem">${el.icon}</div>
                      <div class="card-stats" style="justify-content:center;">
                        <span class="stat-atk">⚔️ ${atkShow}</span>
                        <span class="stat-shd">🛡️ ${shdShow}</span>
                      </div>
                    </div>
                    <div class="card-desc">${card.cardDef.description}</div>
                  </div>`;
                })
                .join("")
        }
      </div>
    </div>`;
  }

  private renderResult(): string {
    if (!this.result) return "";
    const r = this.result;
    const book = getBookById(r.bookId);
    const starRow = r.won ? [1, 2, 3].map((i) => (i <= r.stars ? "★" : "☆")).join("") : "";
    const nextStageId = r.mode === "stage" && r.stageId && r.stageId < STAGES.length ? r.stageId + 1 : null;

    return `<div class="reward-screen">
      <span class="brand-badge">★ SEMUAIDE GITHUB</span>

      <div style="font-size:30px;font-weight:900;color:${r.won ? "var(--gold)" : "#ff8598"};">
        ${r.won ? "🏆 KEMENANGAN!" : "💫 KALAH — COBA LAGI!"}
      </div>
      ${r.won ? `<div style="font-size:28px;color:var(--gold);letter-spacing:4px;margin-top:-6px;">${starRow}</div>` : ""}

      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
        <span class="pill">🪙 +${r.coinsEarned} Koin</span>
        ${r.crystalsEarned > 0 ? `<span class="pill">💎 +${r.crystalsEarned} Kristal</span>` : ""}
        <span class="pill">✨ +${r.xpEarned} XP Tim</span>
        ${r.arenaDelta !== undefined ? `<span class="pill">⚔️ Rating ${r.arenaDelta >= 0 ? "+" : ""}${r.arenaDelta}</span>` : ""}
      </div>

      ${
        r.leveledNames.length > 0
          ? `<div style="font-size:12px;font-weight:800;color:var(--green);">⬆️ Naik Level: ${r.leveledNames.join(", ")}</div>`
          : ""
      }

      <div class="reward-book-card">
        <img src="${book.coverPath}" alt="${book.title}" />
        <div style="flex:1;min-width:0;">
          <div style="font-size:11px;font-weight:900;color:${r.isConsolation ? "var(--cyan)" : "var(--gold)"};text-transform:uppercase;">
            ${r.isConsolation ? "🎁 Hadiah Penghibur: Kartu Sinopsis Buku" : r.bookIsNew ? "📚 Buku Baru Terbuka!" : "📚 Koleksi Buku Pustaka"}
          </div>
          <div style="font-size:15px;font-weight:900;margin:3px 0 2px;">${book.title}</div>
          <div style="font-size:11px;color:var(--text-muted);margin-bottom:6px;">${book.author} • ${book.category}</div>
          <div style="font-size:11px;color:#ddd6f3;line-height:1.35;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;">${book.synopsis}</div>
          <button class="btn btn-blue btn-sm" style="margin-top:8px;" data-read-book="${book.id}">📖 Baca Sinopsis &amp; 6 Bab</button>
        </div>
      </div>

      <div class="adaptive-note">⚙️ ${r.adaptiveLabel}</div>

      <div style="width:100%;display:flex;flex-direction:column;gap:8px;margin-top:4px;">
        ${
          r.won && nextStageId
            ? `<button class="btn btn-primary" data-play-stage="${nextStageId}">▶ Stage Berikutnya (Stage ${nextStageId})</button>`
            : ""
        }
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button class="btn btn-green" id="btnReplayBattle">🔄 Main Lagi</button>
          <button class="btn btn-ghost" data-nav="${r.mode === "stage" ? "map" : "title"}">${r.mode === "stage" ? "🗺️ Peta" : "🏠 Beranda"}</button>
        </div>
      </div>
    </div>`;
  }

  private renderBreedingShop(): string {
    const parentA = this.save.creatures.find((c) => c.uid === this.breedParentA) ?? this.save.creatures[0];
    const parentB = this.save.creatures.find((c) => c.uid === this.breedParentB) ?? this.save.creatures[1];
    this.breedParentA = parentA?.uid ?? null;
    this.breedParentB = parentB?.uid ?? null;

    return `${this.renderTopbar("🥚 Toko & Pembiakan")}
    <div class="screen-body">
      <div class="tabs">
        <button class="tab-btn ${this.shopTab === "shop" ? "active" : ""}" data-shoptab="shop">🥚 Penetasan &amp; Toko</button>
        <button class="tab-btn ${this.shopTab === "breed" ? "active" : ""}" data-shoptab="breed">🧬 Pembiakan Makhluk</button>
      </div>

      ${
        this.shopTab === "shop"
          ? `<div style="font-size:12px;color:var(--text-muted);">100% mata uang dalam game — tanpa uang asli!</div>
            <div class="shop-card">
              <div class="egg-icon">🥚</div>
              <div style="flex:1;">
                <div style="font-weight:900;font-size:14px;">Telur Elemen Normal</div>
                <div style="font-size:11px;color:var(--text-muted);">Peluang: 72% Biasa, 24% Langka, 4% Epik</div>
              </div>
              <button class="btn btn-primary btn-sm" data-hatch="normal">🪙 150</button>
            </div>
            <div class="shop-card" style="border-color:rgba(92,225,255,0.45);">
              <div class="egg-icon">🔮</div>
              <div style="flex:1;">
                <div style="font-weight:900;font-size:14px;">Telur Elemen Langka</div>
                <div style="font-size:11px;color:var(--text-muted);">Peluang: 50% Langka, 38% Epik, 12% Mitos</div>
              </div>
              <button class="btn btn-blue btn-sm" data-hatch="langka">🪙 320</button>
            </div>
            <div class="shop-card" style="border-color:rgba(255,209,102,0.6);">
              <div class="egg-icon">✨</div>
              <div style="flex:1;">
                <div style="font-weight:900;font-size:14px;">Telur Mitos 2★</div>
                <div style="font-size:11px;color:var(--text-muted);">Dijamin Epik (55%) atau Mitos (45%) mulai 2★!</div>
              </div>
              <button class="btn btn-purple btn-sm" data-hatch="mitos">💎 50</button>
            </div>
            <div class="shop-card">
              <div class="egg-icon">🫐</div>
              <div style="flex:1;">
                <div style="font-weight:900;font-size:14px;">Beri XP (+95 XP)</div>
                <div style="font-size:11px;color:var(--text-muted);">Dimiliki: ${this.save.xpBerries} buah</div>
              </div>
              <button class="btn btn-green btn-sm" id="btnBuyBerry">🪙 60</button>
            </div>
            <div class="shop-card">
              <div class="egg-icon">💠</div>
              <div style="flex:1;">
                <div style="font-weight:900;font-size:14px;">Batu Evolusi</div>
                <div style="font-size:11px;color:var(--text-muted);">Dimiliki: ${this.save.evoStones} batu</div>
              </div>
              <button class="btn btn-green btn-sm" id="btnBuyStone">🪙 180</button>
            </div>`
          : `<div class="breed-box">
              <div style="font-size:15px;font-weight:900;color:var(--gold);">🧬 Gabungkan 2 Induk</div>
              <div style="font-size:11px;color:#d6cef0;margin-top:2px;">Anak mewarisi bagian tubuh &amp; 4 kartu jurus dari kedua induk (+15% peluang mutasi langka!).</div>
              <div class="breed-parents">
                <div class="breed-slot ${this.pickingBreedSlot === "A" ? "picked" : ""}" data-pick-parent="A">
                  <div class="slot-label">Induk A</div>
                  ${parentA ? renderCreatureSVG(parentA, { size: 78 }) : ""}
                  <div style="font-size:12px;font-weight:900;">${parentA?.name ?? "-"}</div>
                  <div style="font-size:10px;color:var(--text-muted);">${parentA ? ELEMENTS[parentA.element].icon + " " + ELEMENTS[parentA.element].name : ""}</div>
                </div>
                <div style="font-size:24px;font-weight:900;color:var(--purple);">+</div>
                <div class="breed-slot ${this.pickingBreedSlot === "B" ? "picked" : ""}" data-pick-parent="B">
                  <div class="slot-label">Induk B</div>
                  ${parentB ? renderCreatureSVG(parentB, { size: 78 }) : ""}
                  <div style="font-size:12px;font-weight:900;">${parentB?.name ?? "-"}</div>
                  <div style="font-size:10px;color:var(--text-muted);">${parentB ? ELEMENTS[parentB.element].icon + " " + ELEMENTS[parentB.element].name : ""}</div>
                </div>
              </div>
              <button class="btn btn-purple" style="width:100%;" id="btnDoBreed">🧬 Biakkan Sekarang (🪙 140 + 💎 15)</button>
            </div>
            <div style="font-size:12px;font-weight:800;color:var(--text-muted);">
              ${this.pickingBreedSlot ? `Pilih makhluk untuk Induk ${this.pickingBreedSlot}:` : "Tap Induk A atau B di atas untuk mengganti:"}
            </div>
            <div class="roster-grid">
              ${this.save.creatures
                .map((c) => {
                  const isA = c.uid === this.breedParentA;
                  const isB = c.uid === this.breedParentB;
                  return `<div class="creature-tile ${isA || isB ? "in-team" : ""}" data-breed-pick="${c.uid}">
                    <span class="elem-dot">${ELEMENTS[c.element].icon}</span>
                    ${isA ? '<span class="lv-pill">A</span>' : isB ? '<span class="lv-pill">B</span>' : ""}
                    ${renderCreatureSVG(c, { size: 68 })}
                    <div class="tile-name">${c.name}</div>
                    <div class="tile-sub">Lv.${c.level}</div>
                  </div>`;
                })
                .join("")}
            </div>`
      }
    </div>`;
  }

  private renderVault(): string {
    const unlockedSet = new Set(this.save.unlockedBookIds);
    const consolationSet = new Set(this.save.consolationBookIds);
    const totalOpen = new Set([...unlockedSet, ...consolationSet]).size;

    return `${this.renderTopbar("📚 Pustaka Buku")}
    <div class="screen-body">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <span class="brand-badge">★ SEMUAIDE GITHUB</span>
        <span class="pill">📖 ${totalOpen}/20 Terbuka</span>
      </div>
      <div style="font-size:12px;color:var(--text-muted);">
        Menangkan stage untuk membuka buku best-seller dunia lengkap dengan sinopsis &amp; ringkasan 6 bab! Kalah pun tetap mendapat 1 kartu sinopsis buku penghibur.
      </div>
      <div class="book-grid">
        ${BOOKS.map((b) => {
          const isUnlocked = unlockedSet.has(b.id);
          const isConsolation = !isUnlocked && consolationSet.has(b.id);
          const readable = isUnlocked || isConsolation;
          return `<div class="book-tile ${readable ? "" : "locked"}" ${readable ? `data-read-book="${b.id}"` : ""}>
            <div class="book-cover-wrap">
              <img src="${b.coverPath}" alt="${b.title}" loading="lazy" />
              <span class="book-status-tag">${isUnlocked ? "✅ Terbuka" : isConsolation ? "🎁 Penghibur" : "🔒 Terkunci"}</span>
            </div>
            <div class="book-meta">
              <div class="book-title">${b.title}</div>
              <div class="book-author">${b.author}</div>
            </div>
          </div>`;
        }).join("")}
      </div>
    </div>`;
  }

  private renderCreatureDetailModal(): string {
    const c = this.save.creatures.find((x) => x.uid === this.detailCreatureUid);
    if (!c) return "";
    const el = ELEMENTS[c.element];
    const maxHp = computeMaxHp(c);
    const spd = computeStat(c.baseStats.spd, c.level, c.stars);
    const skl = computeStat(c.baseStats.skl, c.level, c.stars);
    const mor = computeStat(c.baseStats.mor, c.level, c.stars);
    const nextXp = xpForNextLevel(c.level);
    const slots: { slot: PartSlot; label: string }[] = [
      { slot: "horn", label: "Tanduk" },
      { slot: "back", label: "Punggung" },
      { slot: "mouth", label: "Mulut" },
      { slot: "tail", label: "Ekor" },
    ];

    return `<div class="modal-backdrop" id="closeModalBackdrop">
      <div class="modal-box" onclick="event.stopPropagation()">
        <div class="modal-header">
          <h3>${el.icon} ${c.name} <span style="color:var(--gold);font-size:13px;">${"★".repeat(c.stars)}</span></h3>
          <button class="btn btn-ghost btn-sm" id="btnCloseDetail">✕</button>
        </div>

        <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
          ${renderCreatureSVG(c, { size: 108 })}
          <div style="flex:1;font-size:12px;">
            <div><strong>Elemen:</strong> ${el.name} • <span style="text-transform:uppercase;color:var(--gold);">${c.rarity}</span></div>
            <div style="margin-top:3px;"><strong>Level ${c.level}</strong> (XP: ${c.xp}/${nextXp})</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:6px;">
              <span class="pill">❤️ HP ${maxHp}</span>
              <span class="pill">⚡ SPD ${spd}</span>
              <span class="pill">🎯 SKL ${skl}</span>
              <span class="pill">🔥 MOR ${mor}</span>
            </div>
            <div style="font-size:11px;color:var(--cyan);margin-top:6px;"><strong>Pasif Otomatis:</strong> ${el.passiveName} — ${el.passiveDesc}</div>
          </div>
        </div>

        <div style="display:flex;gap:8px;margin-bottom:12px;">
          <button class="btn btn-green btn-sm" style="flex:1;" data-feed-uid="${c.uid}">🫐 Beri XP (${this.save.xpBerries})</button>
          <button class="btn btn-purple btn-sm" style="flex:1;" data-evolve-uid="${c.uid}" ${c.stars >= 3 ? "disabled" : ""}>
            ${c.stars >= 3 ? "★ Maksimal" : `⭐ Evolusi (${c.stars}💠 + ${c.stars * 120}🪙)`}
          </button>
        </div>

        <div style="font-size:12px;font-weight:900;margin-bottom:6px;color:var(--gold);">4 Kartu Jurus Bagian Tubuh (Upgrade +12%/Lv)</div>
        <div style="display:flex;flex-direction:column;gap:7px;">
          ${slots
            .map(({ slot, label }) => {
              const def = getCardDef(c.parts[slot]);
              const lv = c.partLevels[slot];
              const mult = 1 + (lv - 1) * 0.12;
              const upgCost = 45 * lv;
              return `<div style="background:rgba(0,0,0,0.26);border:1.5px solid ${ELEMENTS[def.element].color};border-radius:12px;padding:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <div style="flex:1;">
                  <div style="font-size:12px;font-weight:900;">${ELEMENTS[def.element].icon} ${def.name} <span style="color:var(--gold);">Lv.${lv}</span> <span style="color:var(--text-muted);font-weight:700;">(${label})</span></div>
                  <div style="font-size:11px;margin:2px 0;">⚡${def.cost} • ⚔️${Math.round(def.attack * mult)} • 🛡️${Math.round(def.shield * mult)}</div>
                  <div style="font-size:10px;color:#d6cef0;">${def.description}</div>
                </div>
                <button class="btn btn-primary btn-sm" data-upg-uid="${c.uid}" data-upg-slot="${slot}" ${lv >= 5 ? "disabled" : ""}>
                  ${lv >= 5 ? "MAX" : `+Lv (🪙${upgCost})`}
                </button>
              </div>`;
            })
            .join("")}
        </div>
      </div>
    </div>`;
  }

  private renderRevealModal(): string {
    if (!this.revealCreature) return "";
    const { creature, title, subtitle } = this.revealCreature;
    const el = ELEMENTS[creature.element];
    return `<div class="modal-backdrop">
      <div class="modal-box" style="text-align:center;">
        <div style="font-size:18px;font-weight:900;color:var(--gold);">${title}</div>
        <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px;">${subtitle}</div>
        <div style="margin:6px 0;">${renderCreatureSVG(creature, { size: 144 })}</div>
        <div style="font-size:18px;font-weight:900;">${el.icon} ${creature.name}</div>
        <div style="font-size:12px;color:var(--gold);margin-bottom:10px;">${creature.rarity.toUpperCase()} • ${"★".repeat(creature.stars)} • ${el.name}</div>
        <button class="btn btn-primary" style="width:100%;" id="btnCloseReveal">Mantap! Simpan ke Koleksi</button>
      </div>
    </div>`;
  }

  private renderBookReaderModal(): string {
    if (this.readingBookId === null) return "";
    const book = getBookById(this.readingBookId);
    return `<div class="modal-backdrop" id="closeBookBackdrop">
      <div class="modal-box" onclick="event.stopPropagation()">
        <div class="modal-header">
          <h3>📖 ${book.title}</h3>
          <button class="btn btn-ghost btn-sm" id="btnCloseBook">✕</button>
        </div>
        <div style="display:flex;gap:12px;margin-bottom:12px;align-items:flex-start;">
          <img src="${book.coverPath}" alt="${book.title}" style="width:86px;height:128px;object-fit:cover;border-radius:10px;border:2px solid rgba(255,255,255,0.22);flex-shrink:0;" />
          <div style="font-size:12px;">
            <div style="font-weight:900;color:var(--gold);">${book.author} (${book.year})</div>
            <div style="color:var(--cyan);font-size:11px;margin:2px 0 6px;">${book.category}</div>
            <div style="line-height:1.45;color:#ece7ff;">${book.synopsis}</div>
          </div>
        </div>
        <div style="font-size:13px;font-weight:900;color:var(--gold);margin-bottom:8px;">Ringkasan 6 Bab</div>
        ${book.chapters
          .map(
            (ch) => `<div class="chapter-card">
              <h4>${ch.title}</h4>
              <p>${ch.summary}</p>
            </div>`
          )
          .join("")}
      </div>
    </div>`;
  }

  private renderQuestsModal(): string {
    this.save.quests.totalStars = Object.values(this.save.stageStars).reduce((a, b) => a + b, 0);
    return `<div class="modal-backdrop" id="closeQuestsBackdrop">
      <div class="modal-box" onclick="event.stopPropagation()">
        <div class="modal-header">
          <h3>🎯 Misi Harian &amp; Pencapaian</h3>
          <button class="btn btn-ghost btn-sm" id="btnCloseQuests">✕</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${QUESTS.map((q) => {
            const val = this.save.quests[q.metric];
            const claimed = this.save.quests.claimedIds.includes(q.id);
            const ready = !claimed && val >= q.target;
            return `<div style="background:rgba(0,0,0,0.25);border:1.5px solid ${ready ? "var(--gold)" : "var(--border-soft)"};border-radius:12px;padding:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div>
                <div style="font-size:12px;font-weight:900;">${q.title} <span style="font-size:10px;color:var(--cyan);">[${q.type}]</span></div>
                <div style="font-size:11px;color:var(--text-muted);">${q.desc} (${Math.min(val, q.target)}/${q.target})</div>
                <div style="font-size:11px;color:var(--gold);margin-top:2px;">Hadiah: 🪙${q.rewardCoins} 💎${q.rewardCrystals}</div>
              </div>
              <button class="btn ${ready ? "btn-green" : "btn-ghost"} btn-sm" ${ready ? "" : "disabled"} data-claim-quest="${q.id}">
                ${claimed ? "✓" : ready ? "Klaim" : "..."}
              </button>
            </div>`;
          }).join("")}
        </div>
      </div>
    </div>`;
  }

  private renderElementModal(): string {
    return `<div class="modal-backdrop" id="closeElemBackdrop">
      <div class="modal-box" onclick="event.stopPropagation()">
        <div class="modal-header">
          <h3>🎡 Roda Keunggulan Elemen</h3>
          <button class="btn btn-ghost btn-sm" id="btnCloseElem">✕</button>
        </div>
        <div style="font-size:12px;color:#e6e0fa;line-height:1.5;margin-bottom:10px;">
          Kartu yang unggul atas elemen musuh memberi <strong>+15% Damage</strong> (lemah -15%). Menggunakan kartu se-elemen dengan makhluk pemiliknya memberi <strong>+10% ATK &amp; Perisai</strong>!
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;font-size:12px;">
          ${ELEMENT_ORDER.map((id) => {
            const e = ELEMENTS[id];
            const beats = ELEMENTS[e.beats];
            return `<div style="background:rgba(0,0,0,0.25);padding:7px 10px;border-radius:10px;border-left:4px solid ${e.color};">
              <strong>${e.icon} ${e.name}</strong> unggul atas <strong>${beats.icon} ${beats.name}</strong> (+15%)<br/>
              <span style="font-size:11px;color:var(--text-muted);">Pasif: ${e.passiveName} — ${e.passiveDesc}</span>
            </div>`;
          }).join("")}
        </div>
      </div>
    </div>`;
  }

  private renderLogModal(): string {
    const logs = this.battle?.logs ?? [];
    return `<div class="modal-backdrop" id="closeLogBackdrop">
      <div class="modal-box" onclick="event.stopPropagation()">
        <div class="modal-header">
          <h3>📜 Log Pertarungan</h3>
          <button class="btn btn-ghost btn-sm" id="btnCloseLog">✕</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;font-size:12px;">
          ${logs.length === 0 ? "Belum ada aksi." : logs.map((l) => `<div style="background:rgba(0,0,0,0.25);padding:6px 8px;border-radius:8px;"><strong>[R${l.round}]</strong> ${l.text}</div>`).join("")}
        </div>
      </div>
    </div>`;
  }

  private renderTutorialModal(): string {
    const steps = [
      {
        title: "Selamat Datang di ELEMORA! ✨",
        body: "Kumpulkan makhluk elemen lucu, susun tim 3 makhluk (Depan, Tengah, Belakang), dan taklukkan 36 Stage di 6 Wilayah + Arena Tanpa Batas!",
      },
      {
        title: "Energi & Kartu Jurus ⚡",
        body: "Setiap ronde kamu mulai dengan 3 Energi (+2 tiap ronde, maks 10). Tap kartu di bawah untuk memasangnya ke makhluk, lalu tekan SERANG! Makhluk tercepat (SPD tertinggi) bergerak lebih dulu.",
      },
      {
        title: "Kombo & Keunggulan Elemen 🔥",
        body: "Pasang 2+ kartu pada makhluk yang sama untuk memicu KOMBO bonus damage! Perhatikan juga roda elemen (+15% damage) dan pasif elemen yang aktif otomatis.",
      },
      {
        title: "Pustaka Buku & Pembiakan 📚🧬",
        body: "Setiap kemenangan membuka 1 dari 20 buku best-seller dunia (lengkap sinopsis + 6 bab)—kalah pun tetap dapat 1 kartu sinopsis penghibur! Kamu juga bisa menetaskan telur & membiakkan 2 makhluk untuk menciptakan anak unik.",
      },
    ];
    const idx = this.tutorialStep ?? 0;
    const step = steps[idx];
    return `<div class="modal-backdrop">
      <div class="modal-box" style="text-align:center;">
        <div style="font-size:11px;color:var(--gold);font-weight:900;">PANDUAN (${idx + 1}/${steps.length})</div>
        <h3 style="margin:6px 0 8px;">${step.title}</h3>
        <p style="font-size:13px;line-height:1.5;color:#e6e0fa;margin:0 0 14px;">${step.body}</p>
        <div style="display:flex;gap:8px;justify-content:center;">
          <button class="btn btn-ghost btn-sm" id="btnSkipTut">Lewati</button>
          <button class="btn btn-primary btn-sm" id="btnNextTut">${idx < steps.length - 1 ? "Lanjut →" : "Mulai Bermain!"}</button>
        </div>
      </div>
    </div>`;
  }

  private bindEvents() {
    // Navigation buttons
    this.root.querySelectorAll<HTMLElement>("[data-nav]").forEach((el) => {
      el.onclick = () => this.navigate(el.dataset.nav as Screen);
    });

    // Title buttons
    const bgmBtn = this.root.querySelector("#btnToggleBgm");
    if (bgmBtn) {
      bgmBtn.addEventListener("click", () => {
        this.save.bgmEnabled = !this.save.bgmEnabled;
        sound.setBgm(this.save.bgmEnabled);
        saveGame(this.save);
        this.render();
      });
    }

    const tutBtn = this.root.querySelector("#btnOpenTut");
    if (tutBtn) {
      tutBtn.addEventListener("click", () => {
        this.tutorialStep = 0;
        this.render();
      });
    }

    const arenaBtn = this.root.querySelector("#btnStartArena");
    if (arenaBtn) arenaBtn.addEventListener("click", () => this.startArenaBattle());

    const questsBtn = this.root.querySelector("#btnOpenQuests");
    if (questsBtn) {
      questsBtn.addEventListener("click", () => {
        this.showQuestsModal = true;
        this.render();
      });
    }

    // Map
    this.root.querySelectorAll<HTMLElement>("[data-region]").forEach((el) => {
      el.onclick = () => {
        sound.play("click");
        this.selectedRegionId = el.dataset.region!;
        this.render();
      };
    });
    this.root.querySelectorAll<HTMLElement>("[data-play-stage]").forEach((el) => {
      el.onclick = () => this.startStageBattle(Number(el.dataset.playStage));
    });

    // Team & Collection
    this.root.querySelectorAll<HTMLElement>("[data-preset]").forEach((el) => {
      el.onclick = () => {
        sound.play("click");
        this.save.activePresetIndex = Number(el.dataset.preset);
        saveGame(this.save);
        this.render();
      };
    });
    this.root.querySelectorAll<HTMLElement>("[data-select-slot]").forEach((el) => {
      el.onclick = () => {
        sound.play("click");
        this.selectedTeamSlot = Number(el.dataset.selectSlot);
        this.render();
      };
    });
    this.root.querySelectorAll<HTMLElement>("[data-filter]").forEach((el) => {
      el.onclick = () => {
        sound.play("click");
        this.teamFilter = el.dataset.filter as ElementType | "all";
        this.render();
      };
    });
    this.root.querySelectorAll<HTMLElement>("[data-detail-uid]").forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        sound.play("click");
        this.detailCreatureUid = el.dataset.detailUid!;
        this.render();
      };
    });
    this.root.querySelectorAll<HTMLElement>("[data-equip-uid]").forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        const uid = el.dataset.equipUid!;
        const preset = this.save.presets[this.save.activePresetIndex];
        const existingIdx = preset.uids.indexOf(uid);
        if (existingIdx >= 0) {
          // swap slots
          const tmp = preset.uids[this.selectedTeamSlot];
          preset.uids[this.selectedTeamSlot] = uid;
          preset.uids[existingIdx] = tmp;
        } else {
          preset.uids[this.selectedTeamSlot] = uid;
        }
        sound.play("card");
        saveGame(this.save);
        this.render();
      };
    });

    // Creature detail modal
    this.root.querySelector("#btnCloseDetail")?.addEventListener("click", () => {
      this.detailCreatureUid = null;
      this.render();
    });
    this.root.querySelector("#closeModalBackdrop")?.addEventListener("click", () => {
      this.detailCreatureUid = null;
      this.render();
    });
    this.root.querySelectorAll<HTMLElement>("[data-feed-uid]").forEach((el) => {
      el.onclick = () => {
        const res = feedXpBerry(this.save, el.dataset.feedUid!);
        if (res.ok) {
          sound.play("heal");
          this.showToast("✨ +95 XP diberikan!");
          this.render();
        } else {
          this.showToast(res.reason ?? "Gagal");
        }
      };
    });
    this.root.querySelectorAll<HTMLElement>("[data-evolve-uid]").forEach((el) => {
      el.onclick = () => {
        const res = evolveCreature(this.save, el.dataset.evolveUid!);
        if (res.ok) {
          sound.play("win");
          this.showToast("⭐ Evolusi berhasil!");
          this.render();
        } else {
          this.showToast(res.reason ?? "Gagal");
        }
      };
    });
    this.root.querySelectorAll<HTMLElement>("[data-upg-uid]").forEach((el) => {
      el.onclick = () => {
        const res = upgradePart(this.save, el.dataset.upgUid!, el.dataset.upgSlot as PartSlot);
        if (res.ok) {
          sound.play("buff");
          this.showToast("⬆️ Bagian tubuh ditingkatkan!");
          this.render();
        } else {
          this.showToast(res.reason ?? "Gagal");
        }
      };
    });

    // Battle controls
    this.root.querySelector("#btnFlee")?.addEventListener("click", () => {
      this.autoBattle = false;
      this.navigate(this.battle?.config.mode === "stage" ? "map" : "title");
    });
    this.root.querySelector("#btnSpeed")?.addEventListener("click", () => {
      this.save.battleSpeed = this.save.battleSpeed === 1 ? 2 : 1;
      saveGame(this.save);
      this.render();
    });
    this.root.querySelector("#btnAuto")?.addEventListener("click", () => {
      this.autoBattle = !this.autoBattle;
      if (!this.autoBattle && this.autoTimer !== null) {
        window.clearTimeout(this.autoTimer);
        this.autoTimer = null;
      }
      this.render();
      if (this.autoBattle && !this.isAnimating) {
        this.runRound();
      }
    });
    this.root.querySelector("#btnElemChart")?.addEventListener("click", () => {
      this.showElementModal = true;
      this.render();
    });
    this.root.querySelector("#btnOpenLog")?.addEventListener("click", () => {
      this.showLogModal = true;
      this.render();
    });
    this.root.querySelector("#btnTickerLog")?.addEventListener("click", () => {
      this.showLogModal = true;
      this.render();
    });
    this.root.querySelector("#btnEndTurn")?.addEventListener("click", () => this.runRound());

    this.root.querySelectorAll<HTMLElement>("[data-play-card]").forEach((el) => {
      el.onclick = () => {
        if (!this.battle || this.screen !== "battle") return;
        if (this.battle.checkOutcome()) {
          this.finishBattle(this.battle.status === "won");
          return;
        }
        if (this.isAnimating) return;
        const res = this.battle.queuePlayerCard(el.dataset.playCard!);
        if (res.ok) {
          sound.play("card");
          this.render();
        } else if (res.reason) {
          this.showToast(res.reason);
        }
      };
    });
    this.root.querySelectorAll<HTMLElement>("[data-unqueue-id]").forEach((el) => {
      el.onclick = () => {
        if (!this.battle || this.isAnimating) return;
        if (this.battle.unqueuePlayerCard(el.dataset.unqueueOwner!, el.dataset.unqueueId!)) {
          sound.play("click");
          this.render();
        }
      };
    });

    // Result replay
    this.root.querySelector("#btnReplayBattle")?.addEventListener("click", () => {
      if (!this.result) return;
      if (this.result.mode === "stage" && this.result.stageId) {
        this.startStageBattle(this.result.stageId);
      } else {
        this.startArenaBattle();
      }
    });

    // Shop & Breeding
    this.root.querySelectorAll<HTMLElement>("[data-shoptab]").forEach((el) => {
      el.onclick = () => {
        sound.play("click");
        this.shopTab = el.dataset.shoptab as "shop" | "breed";
        this.render();
      };
    });
    this.root.querySelectorAll<HTMLElement>("[data-hatch]").forEach((el) => {
      el.onclick = () => {
        const tier = el.dataset.hatch as "normal" | "langka" | "mitos";
        const res = hatchEgg(this.save, tier);
        if (res.ok && res.creature) {
          sound.play("egg");
          this.revealCreature = {
            creature: res.creature,
            title: "🥚 Telur Menetas!",
            subtitle: "Makhluk elemen baru bergabung ke koleksimu!",
          };
          this.render();
        } else {
          this.showToast(res.reason ?? "Koin/Kristal tidak cukup");
        }
      };
    });
    this.root.querySelector("#btnBuyBerry")?.addEventListener("click", () => {
      if (this.save.coins < 60) return this.showToast("Butuh 60 Koin Elemen.");
      this.save.coins -= 60;
      this.save.xpBerries += 1;
      saveGame(this.save);
      sound.play("click");
      this.showToast("🫐 Membeli 1 Beri XP!");
      this.render();
    });
    this.root.querySelector("#btnBuyStone")?.addEventListener("click", () => {
      if (this.save.coins < 180) return this.showToast("Butuh 180 Koin Elemen.");
      this.save.coins -= 180;
      this.save.evoStones += 1;
      saveGame(this.save);
      sound.play("click");
      this.showToast("💠 Membeli 1 Batu Evolusi!");
      this.render();
    });
    this.root.querySelectorAll<HTMLElement>("[data-pick-parent]").forEach((el) => {
      el.onclick = () => {
        sound.play("click");
        this.pickingBreedSlot = el.dataset.pickParent as "A" | "B";
        this.render();
      };
    });
    this.root.querySelectorAll<HTMLElement>("[data-breed-pick]").forEach((el) => {
      el.onclick = () => {
        const uid = el.dataset.breedPick!;
        if (this.pickingBreedSlot === "B") this.breedParentB = uid;
        else this.breedParentA = uid;
        this.pickingBreedSlot = this.pickingBreedSlot === "A" ? "B" : null;
        sound.play("click");
        this.render();
      };
    });
    this.root.querySelector("#btnDoBreed")?.addEventListener("click", () => {
      if (!this.breedParentA || !this.breedParentB) return;
      const res = breedCreatures(this.save, this.breedParentA, this.breedParentB);
      if (res.ok && res.child) {
        sound.play("egg");
        this.revealCreature = {
          creature: res.child,
          title: res.mutated ? "🌟 Keturunan Mutasi Langka!" : "🧬 Pembiakan Berhasil!",
          subtitle: `Anak dari ${res.child.parents?.join(" × ")}`,
        };
        this.render();
      } else {
        this.showToast(res.reason ?? "Gagal membiakkan");
      }
    });
    this.root.querySelector("#btnCloseReveal")?.addEventListener("click", () => {
      this.revealCreature = null;
      this.render();
    });

    // Books
    this.root.querySelectorAll<HTMLElement>("[data-read-book]").forEach((el) => {
      el.onclick = () => {
        sound.play("click");
        this.readingBookId = Number(el.dataset.readBook);
        this.render();
      };
    });
    this.root.querySelector("#btnCloseBook")?.addEventListener("click", () => {
      this.readingBookId = null;
      this.render();
    });
    this.root.querySelector("#closeBookBackdrop")?.addEventListener("click", () => {
      this.readingBookId = null;
      this.render();
    });

    // Quests modal
    this.root.querySelector("#btnCloseQuests")?.addEventListener("click", () => {
      this.showQuestsModal = false;
      this.render();
    });
    this.root.querySelector("#closeQuestsBackdrop")?.addEventListener("click", () => {
      this.showQuestsModal = false;
      this.render();
    });
    this.root.querySelectorAll<HTMLElement>("[data-claim-quest]").forEach((el) => {
      el.onclick = () => {
        if (claimQuest(this.save, el.dataset.claimQuest!)) {
          sound.play("win");
          this.showToast("🎁 Hadiah misi diklaim!");
          this.render();
        }
      };
    });

    // Element & Log modals
    this.root.querySelector("#btnCloseElem")?.addEventListener("click", () => {
      this.showElementModal = false;
      this.render();
    });
    this.root.querySelector("#closeElemBackdrop")?.addEventListener("click", () => {
      this.showElementModal = false;
      this.render();
    });
    this.root.querySelector("#btnCloseLog")?.addEventListener("click", () => {
      this.showLogModal = false;
      this.render();
    });
    this.root.querySelector("#closeLogBackdrop")?.addEventListener("click", () => {
      this.showLogModal = false;
      this.render();
    });

    // Tutorial modal
    this.root.querySelector("#btnSkipTut")?.addEventListener("click", () => {
      this.tutorialStep = null;
      this.save.tutorialSeen = true;
      saveGame(this.save);
      this.render();
    });
    this.root.querySelector("#btnNextTut")?.addEventListener("click", () => {
      sound.play("click");
      if (this.tutorialStep !== null && this.tutorialStep < 3) {
        this.tutorialStep += 1;
      } else {
        this.tutorialStep = null;
        this.save.tutorialSeen = true;
        saveGame(this.save);
      }
      this.render();
    });
  }
}
