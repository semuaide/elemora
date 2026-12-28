import { ElementType } from "../types";

export interface ElementInfo {
  id: ElementType;
  name: string;
  icon: string;
  color: string;
  lightColor: string;
  darkColor: string;
  beats: ElementType;
  weakTo: ElementType;
  passiveName: string;
  passiveDesc: string;
}

// Clean 6-element advantage ring:
// Api > Alam > Batu > Petir > Air > Bayangan > Api
export const ELEMENTS: Record<ElementType, ElementInfo> = {
  api: {
    id: "api",
    name: "Api",
    icon: "🔥",
    color: "#ff5c38",
    lightColor: "#ff9a76",
    darkColor: "#a82610",
    beats: "alam",
    weakTo: "bayangan",
    passiveName: "Bara Membara",
    passiveDesc: "Otomatis +15% serangan saat HP di bawah 50%.",
  },
  alam: {
    id: "alam",
    name: "Alam",
    icon: "🌿",
    color: "#2ecc71",
    lightColor: "#7bed9f",
    darkColor: "#147a3e",
    beats: "batu",
    weakTo: "api",
    passiveName: "Regenerasi Akar",
    passiveDesc: "Otomatis pulihkan 6% HP maks setiap akhir ronde.",
  },
  batu: {
    id: "batu",
    name: "Batu",
    icon: "🪨",
    color: "#d4843e",
    lightColor: "#f0b775",
    darkColor: "#7d4416",
    beats: "petir",
    weakTo: "alam",
    passiveName: "Kulit Granit",
    passiveDesc: "Otomatis kurangi 12% damage masuk saat memiliki perisai.",
  },
  petir: {
    id: "petir",
    name: "Petir",
    icon: "⚡",
    color: "#f5b82e",
    lightColor: "#ffe17d",
    darkColor: "#9c6d07",
    beats: "air",
    weakTo: "batu",
    passiveName: "Muatan Statis",
    passiveDesc: "Otomatis +1 Energi tim setiap kelipatan 3 ronde.",
  },
  air: {
    id: "air",
    name: "Air",
    icon: "💧",
    color: "#29a9f5",
    lightColor: "#7fd4ff",
    darkColor: "#0e5d94",
    beats: "bayangan",
    weakTo: "petir",
    passiveName: "Arus Tenang",
    passiveDesc: "Otomatis +18 Perisai di awal setiap ronde.",
  },
  bayangan: {
    id: "bayangan",
    name: "Bayangan",
    icon: "🌙",
    color: "#9b59e8",
    lightColor: "#caa0ff",
    darkColor: "#532391",
    beats: "api",
    weakTo: "air",
    passiveName: "Langkah Senja",
    passiveDesc: "Otomatis +14% kritikal saat menyerang musuh yang terkena debuff.",
  },
};

export const ELEMENT_ORDER: ElementType[] = [
  "api",
  "alam",
  "batu",
  "petir",
  "air",
  "bayangan",
];

export function getElementMultiplier(
  cardElement: ElementType,
  defenderElement: ElementType
): { mult: number; relation: "advantage" | "disadvantage" | "neutral" } {
  if (ELEMENTS[cardElement].beats === defenderElement) {
    return { mult: 1.15, relation: "advantage" };
  }
  if (ELEMENTS[cardElement].weakTo === defenderElement) {
    return { mult: 0.85, relation: "disadvantage" };
  }
  return { mult: 1.0, relation: "neutral" };
}
