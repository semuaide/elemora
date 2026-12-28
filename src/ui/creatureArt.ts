import { BodyPattern, CreatureParts, ElementType } from "../types";
import { getCardDef } from "../data/parts";

export interface CreatureVisualSpec {
  element: ElementType;
  parts: CreatureParts;
  pattern: BodyPattern;
  primaryColor: string;
  secondaryColor: string;
  bellyColor: string;
  stars?: number;
  templateId?: string;
  isBred?: boolean;
}

const O = "#241933";

type Plan =
  | "cat" | "fox" | "gecko" | "bird" | "lion"
  | "sprout" | "bear" | "deer" | "frog" | "greatdeer"
  | "koi" | "axolotl" | "turtle" | "seal" | "seadragon"
  | "mouse" | "lynx" | "eagle" | "ferret"
  | "armadillo" | "golem" | "rhino" | "mole"
  | "bat" | "shadowcat" | "owl" | "shadowfox";

const PLAN_BY_TEMPLATE: Record<string, Plan> = {
  barakucing: "cat", pijarubi: "fox", lavaboa: "gecko", suryapuh: "bird", baraon: "lion",
  rimbapuff: "sprout", lumutara: "bear", tunasari: "deer", sulurkik: "frog", pohonix: "greatdeer",
  riakoi: "koi", tirtafin: "axolotl", karangku: "turtle", buihlo: "seal", samudrix: "seadragon",
  kilatip: "mouse", gunturak: "lynx", voltaris: "eagle", zappara: "ferret",
  krikilo: "armadillo", graniton: "golem", kristalix: "rhino", teramole: "mole",
  bayanglo: "bat", kabutari: "shadowcat", noktara: "owl", lembayung: "shadowfox",
};

const ELEMENT_PLAN: Record<ElementType, Plan> = {
  api: "cat", alam: "sprout", air: "axolotl", petir: "mouse", batu: "armadillo", bayangan: "shadowcat",
};

let uidSeq = 0;

// ---------- color helpers ----------
function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return "#" + c(r) + c(g) + c(b);
}
function lighten(hex: string, amt: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
}
function darken(hex: string, amt: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r * (1 - amt), g * (1 - amt), b * (1 - amt));
}

const S = (w = 4) => 'stroke="' + O + '" stroke-width="' + w + '" stroke-linejoin="round" stroke-linecap="round"';

// ---------- Karastar-style round glossy ball creatures (3/4 view facing RIGHT, NO legs) ----------
// Ball: center (106,104) r 54  -> top 50, bottom 158
const BALL_CX = 106, BALL_CY = 104, BALL_R = 54;

const wag = (inner: string) => '<g class="cr-tail">' + inner + "</g>";

// Signature tail per species (drawn behind the ball)
function tailFor(plan: Plan, p: string, s: string, style: string): string {
  switch (plan) {
    case "cat": // Barakucing: upright flame tail with a curl
      return wag('<path d="M 58 118 C 36 122, 22 108, 26 88 C 28 76, 38 70, 34 56 C 50 64, 56 78, 50 90 C 60 86, 64 98, 60 108 Z" fill="#ff9f1c" ' + S(4) + '/>' +
        '<path d="M 36 60 C 32 48, 40 42, 38 32 C 48 40, 47 52, 42 60 Z" fill="#ffd166" ' + S(3) + '/>' +
        '<path d="M 40 104 C 32 98, 32 88, 38 80 C 41 90, 46 92, 44 102 Z" fill="#fff3a0"/>');
    case "fox": // Pijarubi: HUGE bushy flame tail sweeping up
      return wag('<path d="M 62 124 C 30 134, 4 112, 8 80 C 10 58, 26 44, 20 22 C 44 32, 56 52, 50 70 C 66 64, 76 82, 68 98 C 76 104, 72 118, 62 124 Z" fill="' + s + '" ' + S(4.2) + '/>' +
        '<path d="M 22 28 C 14 14, 26 4, 22 -6 C 38 4, 38 20, 30 30 Z" fill="#ffd166" ' + S(3) + '/>' +
        '<path d="M 30 108 C 20 100, 20 84, 30 74 C 32 88, 42 92, 38 106 Z" fill="#fff1b0"/>' +
        '<path d="M 56 92 C 50 84, 52 74, 58 68" fill="none" stroke="#fff1b0" stroke-width="3" stroke-linecap="round"/>');
    case "gecko": // Lavaboa: thick magma tail with glowing bands, lying low
      return wag('<path d="M 60 128 C 36 136, 12 128, 8 112 C 6 102, 16 96, 24 102 C 20 110, 30 116, 40 114 C 48 112, 54 114, 60 116 Z" fill="' + p + '" ' + S(4) + '/>' +
        '<path d="M 22 104 L 26 114 M 36 112 L 38 122" stroke="#ffd166" stroke-width="3.5" stroke-linecap="round"/>');
    case "lion": // Baraon: slim tail with big flame tuft
      return wag('<path d="M 58 124 C 36 130, 18 122, 16 106" fill="none" stroke="' + O + '" stroke-width="10" stroke-linecap="round"/>' +
        '<path d="M 58 124 C 36 130, 18 122, 16 106" fill="none" stroke="' + p + '" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M 16 108 C 2 104, 0 86, 12 80 C 10 70, 22 64, 28 74 C 38 70, 42 84, 34 92 C 40 100, 30 112, 16 108 Z" fill="' + s + '" ' + S(3.6) + '/>' +
        '<path d="M 18 98 C 14 92, 18 84, 22 82 C 22 90, 26 92, 24 98 Z" fill="#fff3a0"/>');
    case "bird":
    case "eagle":
    case "owl": // fan of tail feathers
      return wag('<path d="M 60 120 L 22 132 L 30 116 L 14 112 L 32 102 L 22 90 L 58 100 Z" fill="' + s + '" ' + S(3.8) + '/>');
    case "sprout": // curly vine with leaf
      return wag('<path d="M 58 122 C 36 130, 18 120, 22 104 C 25 94, 38 94, 36 104" fill="none" stroke="' + O + '" stroke-width="9" stroke-linecap="round"/>' +
        '<path d="M 58 122 C 36 130, 18 120, 22 104 C 25 94, 38 94, 36 104" fill="none" stroke="' + p + '" stroke-width="4.5" stroke-linecap="round"/>' +
        '<path d="M 30 92 C 16 88, 12 72, 26 68 C 38 68, 42 84, 30 92 Z" fill="' + s + '" ' + S(3.2) + '/>');
    case "bear": // tiny round stub tail + mushroom
      return wag('<circle cx="52" cy="124" r="10" fill="' + p + '" ' + S(3.6) + '/>');
    case "deer":
    case "greatdeer": // cotton puff tail
      return wag('<circle cx="52" cy="118" r="11" fill="' + lighten(p, 0.55) + '" ' + S(3.4) + '/>');
    case "frog": // curly vine tail
      return wag('<path d="M 58 124 C 34 132, 14 120, 20 102 C 24 92, 38 92, 36 102 C 34 108, 28 106, 30 100" fill="none" stroke="' + O + '" stroke-width="9" stroke-linecap="round"/>' +
        '<path d="M 58 124 C 34 132, 14 120, 20 102 C 24 92, 38 92, 36 102 C 34 108, 28 106, 30 100" fill="none" stroke="' + s + '" stroke-width="4.5" stroke-linecap="round"/>');
    case "koi":
    case "axolotl":
    case "seadragon": // big flowing fish tail fin
      return wag('<path d="M 60 104 C 40 96, 22 76, 12 60 C 22 88, 20 104, 8 132 C 24 122, 42 118, 60 118 Z" fill="' + s + '" ' + S(4) + '/>' +
        '<path d="M 50 106 C 36 100, 28 88, 24 76 M 48 112 C 34 116, 26 122, 20 124" fill="none" stroke="' + lighten(s, 0.45) + '" stroke-width="3" stroke-linecap="round"/>');
    case "turtle":
    case "seal":
      return "";
    case "mouse": // lightning-bolt tail
      return wag('<path d="M 58 122 L 40 118 L 46 104 L 24 98 L 36 84 L 16 68 L 42 76 L 36 92 L 56 98 L 50 112 L 62 114 Z" fill="' + s + '" ' + S(3.6) + '/>');
    case "lynx": // short bobtail with black tip
      return wag('<path d="M 58 118 C 44 120, 36 112, 38 100 C 40 92, 52 92, 56 100 Z" fill="' + p + '" ' + S(3.8) + '/>' +
        '<path d="M 38 102 C 39 94, 50 92, 55 99 C 50 100, 44 102, 38 102 Z" fill="' + O + '"/>');
    case "ferret": // long banded tail curling up
      return wag('<path d="M 58 124 C 30 132, 10 116, 16 96 C 20 84, 34 82, 36 92" fill="none" stroke="' + O + '" stroke-width="15" stroke-linecap="round"/>' +
        '<path d="M 58 124 C 30 132, 10 116, 16 96 C 20 84, 34 82, 36 92" fill="none" stroke="' + p + '" stroke-width="9" stroke-linecap="round"/>' +
        '<path d="M 24 118 L 30 106 M 14 104 L 26 100" stroke="' + darken(p, 0.4) + '" stroke-width="4" stroke-linecap="round"/>');
    case "armadillo":
    case "rhino":
    case "mole": // rock club tail
      return wag('<path d="M 58 124 L 34 118" stroke="' + O + '" stroke-width="11" stroke-linecap="round"/>' +
        '<path d="M 58 124 L 34 118" stroke="' + p + '" stroke-width="5.5" stroke-linecap="round"/>' +
        '<path d="M 36 100 L 18 106 L 14 122 L 28 134 L 44 124 L 44 108 Z" fill="' + s + '" ' + S(3.8) + '/>');
    case "golem":
      return "";
    case "bat": // small spade tail
      return wag('<path d="M 58 124 C 40 130, 26 124, 26 114" fill="none" stroke="' + O + '" stroke-width="7" stroke-linecap="round"/>' +
        '<path d="M 26 116 L 16 106 L 26 108 L 28 98 L 34 108 L 42 104 Z" fill="' + s + '" ' + S(3) + '/>');
    case "shadowcat": // wispy smoke curl
      return wag('<path d="M 60 122 C 34 132, 12 118, 18 98 C 22 86, 38 84, 36 72 C 50 80, 46 96, 36 100 C 44 108, 54 108, 62 112 Z" fill="' + s + '" ' + S(3.8) + '/>' +
        '<circle cx="34" cy="70" r="5" fill="#fff0ff" ' + S(2.6) + '/>');
    case "shadowfox": // big curled eclipse tail with moon
      return wag('<path d="M 62 122 C 30 132, 6 116, 8 90 C 10 66, 32 52, 48 64 C 32 68, 28 86, 40 96 C 50 104, 58 104, 64 108 Z" fill="' + s + '" ' + S(4) + '/>' +
        '<circle cx="40" cy="58" r="8" fill="#ffe9ff" ' + S(3) + '/><path d="M 37 53 A 6 6 0 1 0 45 63 A 4.6 4.6 0 1 1 37 53" fill="#6a3bb5"/>');
  }
  void style;
  return "";
}

// Signature head features / accessories BEHIND the ball
function backFor(plan: Plan, p: string, s: string): string {
  switch (plan) {
    case "lion": // huge golden mane ring
      return puff(106, 100, 62, 14, darken(s, 0.08)) ;
    case "bird": // sun wings
      return '<g class="cr-wing"><path d="M 70 90 C 50 62, 20 58, 4 74 C 20 78, 16 88, 10 98 C 26 96, 28 106, 24 116 C 42 108, 58 106, 72 108 Z" fill="' + s + '" ' + S(4) + '/>' +
        '<path d="M 142 90 C 162 62, 192 58, 208 74 C 192 78, 196 88, 202 98 C 186 96, 184 106, 188 116 C 170 108, 154 106, 140 108 Z" fill="' + s + '" ' + S(4) + "/></g>";
    case "eagle":
      return '<g class="cr-wing"><path d="M 70 92 C 48 58, 16 52, 0 70 C 16 74, 12 86, 6 96 C 22 94, 26 104, 22 116 C 40 106, 58 106, 72 108 Z" fill="' + lighten(s, 0.1) + '" ' + S(4) + '/>' +
        '<path d="M 142 92 C 164 58, 196 52, 212 70 C 196 74, 200 86, 206 96 C 190 94, 186 104, 190 116 C 172 106, 154 106, 140 108 Z" fill="' + lighten(s, 0.1) + '" ' + S(4) + "/></g>";
    case "bat":
      return '<g class="cr-wing"><path d="M 72 92 C 52 56, 18 46, 0 62 C 14 68, 10 78, 4 88 C 20 86, 22 98, 18 108 C 36 100, 56 102, 74 106 Z" fill="' + darken(s, 0.05) + '" ' + S(4) + '/>' +
        '<path d="M 140 92 C 160 56, 194 46, 212 62 C 198 68, 202 78, 208 88 C 192 86, 190 98, 194 108 C 176 100, 156 102, 138 106 Z" fill="' + darken(s, 0.05) + '" ' + S(4) + "/></g>";
case "turtle": // coral shell dome peeking behind
      return G("translate(100 110) scale(1.3 1.4) translate(-100 -110)", '<path d="M 50 110 C 44 56, 76 30, 106 30 C 138 30, 168 56, 162 110 Z" fill="' + s + '" ' + S(4.2) + '/>' +
        '<path d="M 70 70 L 84 52 L 106 46 L 128 52 L 142 70 M 106 46 L 106 30" fill="none" stroke="' + darken(s, 0.35) + '" stroke-width="3" stroke-linejoin="round"/>');
    case "frog": // eye bumps on top
      return '<circle cx="84" cy="52" r="17" fill="' + p + '" ' + S(4) + '/><circle cx="128" cy="50" r="19" fill="' + p + '" ' + S(4) + "/>";
    case "axolotl": // pink external gills
      return '<g class="cr-fin">' +
        G("translate(64 86) scale(1.3) translate(-64 -86)", P("M 62 70 C 40 56, 30 66, 40 76 C 28 76, 26 90, 40 92 C 30 98, 38 110, 50 104 C 58 98, 62 86, 66 78 Z", s, 3)) +
        G("translate(150 76) scale(1.2) translate(-150 -76)", P("M 146 70 C 160 46, 180 44, 180 58 C 192 54, 196 68, 184 74 C 192 80, 184 92, 172 88 C 160 86, 152 80, 146 76 Z", s, 3)) +
        "</g>";
    case "greatdeer":
      return '<path d="M 52 64 C 34 54, 30 34, 44 28 C 56 36, 60 50, 58 64 Z" fill="' + s + '" ' + S(3.4) + "/>";
    default:
      return "";
  }
}

function puff(cx: number, cy: number, r: number, n: number, fill: string): string {
  let d = "";
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const am = (a0 + a1) / 2;
    const x0 = cx + Math.cos(a0) * r, y0 = cy + Math.sin(a0) * r;
    const x1 = cx + Math.cos(a1) * r, y1 = cy + Math.sin(a1) * r;
    const k = r * 0.36;
    if (i === 0) d += "M " + x0.toFixed(1) + " " + y0.toFixed(1) + " ";
    d += "Q " + (cx + Math.cos(am) * (r + k) - Math.sin(am) * k * 0.6).toFixed(1) + " " + (cy + Math.sin(am) * (r + k) + Math.cos(am) * k * 0.6).toFixed(1) + " " +
      (cx + Math.cos(am) * (r + k)).toFixed(1) + " " + (cy + Math.sin(am) * (r + k)).toFixed(1) + " " +
      "Q " + (cx + Math.cos(am) * (r + k) + Math.sin(am) * k * 0.6).toFixed(1) + " " + (cy + Math.sin(am) * (r + k) - Math.cos(am) * k * 0.6).toFixed(1) + " " + x1.toFixed(1) + " " + y1.toFixed(1) + " ";
  }
  return '<path d="' + d + 'Z" fill="' + fill + '" ' + S(4.2) + "/>";
}

// Signature ears / headgear per species, IN FRONT of the ball, behind the face
function headFor(plan: Plan, p: string, s: string, earStyle: string): string {
  switch (plan) {
    case "cat": // Barakucing: two classic triangle cat ears + tiny flame tuft between
      return '<g class="cr-ears"><path d="M 66 62 L 62 20 L 98 46 Z" fill="' + p + '" ' + S(4.2) + '/><path d="M 72 54 L 70 32 L 90 46 Z" fill="#ff9fb8"/>' +
        '<path d="M 116 46 L 150 18 L 148 62 Z" fill="' + p + '" ' + S(4.2) + '/><path d="M 124 46 L 144 30 L 142 54 Z" fill="#ff9fb8"/></g>' +
        '<path d="M 100 50 C 94 36, 104 28, 100 14 C 114 24, 116 38, 110 50 Z" fill="#ffb703" ' + S(3) + '/>';
    case "fox": // Pijarubi: VERY tall pointed ears with dark tips, swept outward
      return '<g class="cr-ears"><path d="M 62 66 C 52 40, 44 14, 40 0 C 60 10, 80 28, 92 48 Z" fill="' + p + '" ' + S(4.2) + '/>' +
        '<path d="M 40 0 C 46 4, 52 9, 57 14 C 52 16, 47 16, 43 14 Z" fill="' + O + '"/>' +
        '<path d="M 66 52 C 60 36, 54 22, 50 12 C 60 20, 72 32, 80 46 Z" fill="#ffe3c2"/>' +
        '<path d="M 120 48 C 132 26, 150 8, 170 -2 C 166 16, 160 42, 150 64 Z" fill="' + p + '" ' + S(4.2) + '/>' +
        '<path d="M 170 -2 C 168 6, 166 12, 164 17 C 160 14, 157 12, 154 11 Z" fill="' + O + '"/>' +
        '<path d="M 132 46 C 140 32, 152 18, 162 10 C 158 24, 154 38, 144 52 Z" fill="#ffe3c2"/></g>';
    case "gecko": // Lavaboa: magma crystal crest + bumpy brows, no ears
      return '<path d="M 62 62 L 56 34 L 76 50 L 80 18 L 96 46 L 106 12 L 116 46 L 132 20 L 136 50 L 156 36 L 150 64 Z" fill="#ff8c42" ' + S(4) + '/>' +
        '<path d="M 84 30 L 88 46 M 108 24 L 108 44 M 130 32 L 128 48" stroke="#fff0a0" stroke-width="2.6" stroke-linecap="round"/>';
    case "bird": // Suryapuh: sun-ray crown
      return '<path d="M 70 56 C 60 40, 66 26, 58 12 C 78 20, 84 36, 82 54 Z M 92 50 C 90 30, 100 18, 98 0 C 114 14, 114 34, 108 50 Z M 118 50 C 124 32, 138 24, 142 8 C 150 26, 142 44, 130 54 Z M 140 58 C 154 46, 168 46, 178 34 C 178 52, 164 64, 150 68 Z" fill="#ffe066" ' + S(3.4) + "/>";
    case "lion": // Baraon: small round ears + gold crown
      return '<circle cx="70" cy="56" r="13" fill="' + p + '" ' + S(4) + '/><circle cx="70" cy="56" r="6.5" fill="#ffb08a"/>' +
        '<circle cx="144" cy="56" r="13" fill="' + p + '" ' + S(4) + '/><circle cx="144" cy="56" r="6.5" fill="#ffb08a"/>' +
        '<path d="M 84 50 L 80 22 L 96 36 L 106 12 L 116 36 L 132 22 L 128 50 Z" fill="#ffe066" ' + S(3.6) + '/>' +
        '<circle cx="106" cy="38" r="4" fill="#e63946" ' + S(2) + '/>';
    case "sprout": // two big leaves
      return '<path d="M 100 52 C 76 50, 58 34, 64 16 C 84 16, 100 32, 104 50 Z" fill="' + s + '" ' + S(3.8) + '/>' +
        '<path d="M 108 50 C 112 26, 132 10, 150 16 C 146 36, 130 50, 112 54 Z" fill="' + lighten(s, 0.12) + '" ' + S(3.8) + '/>' +
        '<path d="M 70 22 L 98 48 M 144 20 L 114 48" stroke="' + darken(s, 0.3) + '" stroke-width="2.4" stroke-linecap="round"/>';
    case "bear": // round ears + mushroom cap hat
      return '<circle cx="66" cy="62" r="14" fill="' + p + '" ' + S(4) + '/><circle cx="146" cy="62" r="14" fill="' + p + '" ' + S(4) + "/>" +
        '<path d="M 58 52 C 58 18, 154 18, 154 52 C 130 60, 82 60, 58 52 Z" fill="#e8553e" ' + S(4) + '/>' +
        '<circle cx="84" cy="40" r="6" fill="#fff"/><circle cx="112" cy="32" r="7" fill="#fff"/><circle cx="134" cy="42" r="5" fill="#fff"/>';
    case "deer": // twig antlers with leaf buds
      return '<path d="M 84 54 L 76 18 M 78 34 L 62 24 M 77 26 L 86 10 M 128 54 L 138 18 M 136 34 L 152 24 M 137 26 L 130 10" stroke="' + O + '" stroke-width="8.5" stroke-linecap="round"/>' +
        '<path d="M 84 54 L 76 18 M 78 34 L 62 24 M 77 26 L 86 10 M 128 54 L 138 18 M 136 34 L 152 24 M 137 26 L 130 10" stroke="#8d5524" stroke-width="4.2" stroke-linecap="round"/>' +
        '<path d="M 86 10 C 80 -2, 94 -8, 98 2 C 96 8, 90 12, 86 10 Z" fill="' + s + '" ' + S(2.6) + '/>' +
        '<ellipse cx="70" cy="60" rx="10" ry="7" transform="rotate(-30 70 60)" fill="' + p + '" ' + S(3.4) + '/><ellipse cx="144" cy="60" rx="10" ry="7" transform="rotate(30 144 60)" fill="' + p + '" ' + S(3.4) + "/>";
    case "greatdeer": // big branching antlers + flower crown
      return '<path d="M 82 54 L 68 6 M 74 30 L 50 22 M 72 20 L 60 4 M 70 40 L 52 42 M 130 54 L 146 6 M 140 30 L 164 22 M 142 20 L 154 4 M 144 40 L 162 42" stroke="' + O + '" stroke-width="9" stroke-linecap="round"/>' +
        '<path d="M 82 54 L 68 6 M 74 30 L 50 22 M 72 20 L 60 4 M 70 40 L 52 42 M 130 54 L 146 6 M 140 30 L 164 22 M 142 20 L 154 4 M 144 40 L 162 42" stroke="#7a4a1e" stroke-width="4.5" stroke-linecap="round"/>' +
        '<circle cx="84" cy="52" r="6" fill="#ff7aa2" ' + S(2.4) + '/><circle cx="106" cy="48" r="7" fill="#ffd166" ' + S(2.4) + '/><circle cx="128" cy="52" r="6" fill="#ff7aa2" ' + S(2.4) + "/>";
    case "frog": // lily pad on head
      return '<path d="M 70 44 A 36 12 0 1 0 142 44 A 36 12 0 1 0 70 44 Z" fill="#3fae5a" ' + S(3.6) + '/>' +
        '<path d="M 106 44 L 138 38 L 138 50 Z" fill="' + darken(p, 0.3) + '"/>' +
        '<circle cx="90" cy="40" r="5" fill="#ffb3d1" ' + S(2.2) + "/>";
    case "koi": // dorsal fin
      return '<path d="M 76 56 C 80 30, 104 16, 128 24 C 116 32, 112 44, 116 54 Z" fill="' + s + '" ' + S(3.8) + "/>";
    case "axolotl":
      return "";
    case "turtle": // sailor bandana
      return '<path d="M 60 62 C 70 44, 142 44, 152 62 C 130 54, 84 54, 60 62 Z" fill="#ff5d73" ' + S(3.6) + '/>' +
        '<path d="M 60 60 L 40 52 L 46 66 L 36 76 L 58 70 Z" fill="#ff5d73" ' + S(3.4) + "/>";
    case "seal": // bubble cluster on head
      return '<circle cx="92" cy="46" r="12" fill="#c9f2ff" opacity="0.9" ' + S(3) + '/><circle cx="114" cy="36" r="9" fill="#c9f2ff" opacity="0.9" ' + S(3) + '/><circle cx="128" cy="48" r="6" fill="#c9f2ff" opacity="0.9" ' + S(2.6) + "/>" +
        '<circle cx="88" cy="42" r="3" fill="#fff"/>';
    case "seadragon": // tall fin crest + pearl horns
      return '<path d="M 66 58 C 64 30, 84 14, 92 30 C 98 8, 118 6, 118 28 C 128 12, 146 20, 138 40 C 148 36, 152 50, 144 60 Z" fill="' + s + '" ' + S(3.8) + '/>' +
        '<path d="M 150 56 L 168 30 L 176 58 Z" fill="#fff4d6" ' + S(3.2) + "/>";
    case "mouse": // big round mouse ears
      return '<circle cx="66" cy="50" r="22" fill="' + p + '" ' + S(4.2) + '/><circle cx="66" cy="50" r="13" fill="#ffb3c6"/>' +
        '<circle cx="146" cy="50" r="22" fill="' + p + '" ' + S(4.2) + '/><circle cx="146" cy="50" r="13" fill="#ffb3c6"/>' +
        '<path d="M 100 52 L 108 36 L 104 36 L 116 20 L 112 34 L 120 34 L 108 52 Z" fill="#fff275" ' + S(2.6) + "/>";
    case "lynx": // tall ears with long black tufts
      return '<g class="cr-ears"><path d="M 64 64 L 58 26 L 94 50 Z" fill="' + p + '" ' + S(4.2) + '/><path d="M 70 56 L 66 36 L 86 50 Z" fill="#fff3c4"/>' +
        '<path d="M 120 50 L 154 24 L 148 64 Z" fill="' + p + '" ' + S(4.2) + '/><path d="M 128 50 L 148 34 L 143 56 Z" fill="#fff3c4"/>' +
        '<path d="M 58 26 L 50 -2 M 58 26 L 62 0 M 154 24 L 164 -4 M 154 24 L 150 -2" stroke="' + O + '" stroke-width="3.6" stroke-linecap="round"/></g>';
    case "eagle": // swept lightning crest
      return '<path d="M 80 54 L 70 30 L 88 40 L 92 14 L 106 36 L 118 10 L 122 38 L 142 26 L 132 54 Z" fill="' + s + '" ' + S(3.6) + "/>";
    case "ferret": // small round ears + storm goggles on forehead
      return '<circle cx="72" cy="56" r="12" fill="' + p + '" ' + S(4) + '/><circle cx="142" cy="56" r="12" fill="' + p + '" ' + S(4) + "/>" +
        '<path d="M 62 50 Q 106 38 152 50" fill="none" stroke="#5a3a1a" stroke-width="5"/>' +
        '<circle cx="90" cy="44" r="12" fill="#9fe6ff" ' + S(3.4) + '/><circle cx="122" cy="44" r="12" fill="#9fe6ff" ' + S(3.4) + '/>' +
        '<path d="M 102 44 L 110 44" stroke="' + O + '" stroke-width="3.4"/><path d="M 85 39 L 90 37" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>';
    case "armadillo": // banded helmet shell on top
      return '<path d="M 58 62 C 58 26, 154 26, 154 62 C 130 52, 82 52, 58 62 Z" fill="' + s + '" ' + S(4) + '/>' +
        '<path d="M 84 34 Q 80 46 82 56 M 106 30 Q 106 44 106 55 M 128 34 Q 132 46 130 56" fill="none" stroke="' + darken(s, 0.35) + '" stroke-width="3"/>';
    case "golem": // crystal crown + carries nothing; rocky
      return '<path d="M 76 54 L 72 26 L 88 40 L 94 14 L 106 36 L 118 12 L 124 40 L 140 26 L 136 54 Z" fill="' + lighten(s, 0.15) + '" ' + S(3.8) + "/>";
    case "rhino": // big crystal horn
      return '<path d="M 136 70 C 146 46, 162 26, 182 12 C 178 40, 170 60, 160 78 Z" fill="#7df0e6" ' + S(3.8) + '/>' +
        '<path d="M 158 56 L 170 30" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.8"/>' +
        '<path d="M 118 62 C 120 48, 128 38, 136 32 C 134 46, 132 56, 130 66 Z" fill="#b8f7f0" ' + S(3) + "/>" +
        '<ellipse cx="72" cy="62" rx="11" ry="8" transform="rotate(-30 72 62)" fill="' + p + '" ' + S(3.6) + "/>";
    case "mole": // miner's helmet with lamp
      return '<path d="M 60 58 C 62 26, 150 26, 152 58 C 130 50, 82 50, 60 58 Z" fill="#f2c230" ' + S(4) + '/>' +
        '<path d="M 52 60 L 160 60" stroke="' + O + '" stroke-width="5" stroke-linecap="round"/>' +
        '<circle cx="106" cy="42" r="8" fill="#fffbe0" ' + S(3) + '/><circle cx="106" cy="42" r="3.5" fill="#ffd166"/>';
    case "bat": // big pointed bat ears
      return '<g class="cr-ears"><path d="M 62 66 C 54 40, 52 18, 56 4 C 74 18, 88 36, 94 52 Z" fill="' + p + '" ' + S(4.2) + '/><path d="M 66 52 C 62 36, 60 24, 61 16 C 72 26, 80 38, 84 48 Z" fill="#e0b8ff"/>' +
        '<path d="M 118 52 C 124 36, 138 18, 156 4 C 160 18, 158 40, 150 66 Z" fill="' + p + '" ' + S(4.2) + '/><path d="M 128 48 C 132 38, 140 26, 151 16 C 152 24, 150 36, 146 52 Z" fill="#e0b8ff"/></g>';
    case "shadowcat": // wizard hat + ears poking out
      return '<path d="M 62 66 L 56 30 L 90 52 Z" fill="' + p + '" ' + S(4) + '/><path d="M 124 52 L 158 30 L 150 66 Z" fill="' + p + '" ' + S(4) + "/>" +
        '<path d="M 70 54 C 80 40, 86 10, 118 -4 C 112 16, 124 36, 142 54 Z" fill="#3b2170" ' + S(4) + '/>' +
        '<path d="M 56 58 C 76 46, 138 46, 156 58 C 138 68, 76 68, 56 58 Z" fill="#4a2a8a" ' + S(4) + '/>' +
        '<path d="M 104 22 L 107 30 L 115 31 L 108 36 L 110 44 L 104 39 L 98 44 L 100 36 L 93 31 L 101 30 Z" fill="#ffe066"/>';
    case "owl": // feather tufts
      return '<path d="M 64 62 L 50 18 L 92 46 Z" fill="' + p + '" ' + S(4) + '/><path d="M 120 46 L 162 18 L 148 62 Z" fill="' + p + '" ' + S(4) + "/>";
    case "shadowfox": // swept crescent-tipped ears
      return '<g class="cr-ears"><path d="M 64 66 C 56 44, 50 24, 52 8 C 70 20, 86 36, 94 52 Z" fill="' + p + '" ' + S(4.2) + "/>" +
        '<path d="M 120 52 C 128 36, 144 20, 162 8 C 164 24, 158 44, 150 66 Z" fill="' + p + '" ' + S(4.2) + "/></g>" +
        '<path d="M 124 8 C 104 8, 96 26, 110 36 C 102 26, 110 14, 124 8 Z" fill="#ffe9ff" ' + S(3) + "/>";
  }
  void earStyle;
  return "";
}

// Markings & front details on the ball (clipped to ball), plus props in front
function markingsFor(plan: Plan, p: string, s: string, belly: string): string {
  switch (plan) {
    case "cat": // stripes on the back-left + belly
      return '<path d="M 62 80 Q 74 88 70 104 M 56 104 Q 70 110 68 126" fill="none" stroke="' + darken(p, 0.25) + '" stroke-width="6" stroke-linecap="round" opacity="0.75"/>' +
        '<ellipse cx="118" cy="140" rx="30" ry="14" fill="' + belly + '" opacity="0.9"/>';
    case "fox":
      return '<ellipse cx="112" cy="142" rx="30" ry="13" fill="' + belly + '" opacity="0.9"/>';
    case "gecko":
      return '<circle cx="70" cy="118" r="6" fill="' + s + '" opacity="0.85"/><circle cx="84" cy="136" r="5" fill="' + s + '" opacity="0.85"/><circle cx="64" cy="98" r="4.5" fill="' + s + '" opacity="0.8"/>' +
        '<path d="M 72 140 L 82 132 L 78 124" fill="none" stroke="#ffd166" stroke-width="3" stroke-linecap="round"/>';
    case "lion":
      return '<ellipse cx="112" cy="142" rx="28" ry="12" fill="' + belly + '" opacity="0.85"/>';
    case "lynx":
      return '<path d="M 60 84 Q 72 90 68 104 M 56 110 Q 68 116 66 128" fill="none" stroke="' + darken(p, 0.3) + '" stroke-width="5" stroke-linecap="round" opacity="0.7"/>';
    case "shadowcat":
      return '<path d="M 70 128 C 66 118, 78 112, 82 122 C 84 128, 76 132, 74 126" fill="none" stroke="' + s + '" stroke-width="4" stroke-linecap="round" opacity="0.8"/>';
    case "armadillo":
      return '<path d="M 52 104 C 50 70, 70 54, 84 52 C 76 80, 76 124, 84 156 C 66 152, 54 134, 52 104 Z" fill="' + s + '" opacity="0.9"/>' +
        '<path d="M 66 62 Q 60 104 66 146" fill="none" stroke="' + darken(s, 0.3) + '" stroke-width="3"/>';
    case "golem":
      return '<path d="M 66 124 L 84 116 L 94 132 L 76 140 Z" fill="' + belly + '" opacity="0.55"/><path d="M 62 86 L 76 78 M 70 140 L 84 134" stroke="' + darken(p, 0.35) + '" stroke-width="3" stroke-linecap="round"/>';
    case "koi":
      return '<circle cx="76" cy="92" r="9" fill="#fff" opacity="0.9"/><circle cx="70" cy="116" r="7" fill="#ff7a59" opacity="0.85"/><circle cx="92" cy="134" r="6" fill="#fff" opacity="0.85"/>';
    case "turtle":
      return "";
    default:
      return '<ellipse cx="112" cy="140" rx="30" ry="14" fill="' + belly + '" opacity="0.8"/>';
  }
}


// ---------- rev3: big signature props, no hands or other limbs ----------
function starPath(cx: number, cy: number, outer: number, inner: number, n = 5): string {
  let d = "";
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const r = i % 2 === 0 ? outer : inner;
    d += (i === 0 ? "M " : " L ") + (cx + Math.cos(a) * r).toFixed(1) + " " + (cy + Math.sin(a) * r).toFixed(1);
  }
  return d + " Z";
}
const P = (d: string, fill: string, w = 4.2) => '<path d="' + d + '" fill="' + fill + '" ' + S(w) + "/>";
const L = (d: string, color: string, w = 4) => '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
const C = (cx: number, cy: number, r: number, fill: string, w = 4) => '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + fill + '" ' + (w ? S(w) : 'stroke="none"') + "/>";
const outlined = (d: string, fill: string, w: number) => L(d, O, w + 7) + L(d, fill, w);
const G = (t: string, inner: string) => '<g transform="' + t + '">' + inner + "</g>";
const flower = (cx: number, cy: number, r: number, petal: string) => {
  let out = "";
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    out += C(+(cx + Math.cos(a) * r * 0.65).toFixed(1), +(cy + Math.sin(a) * r * 0.65).toFixed(1), +(r * 0.48).toFixed(1), petal, 3.2);
  }
  return out + C(cx, cy, +(r * 0.43).toFixed(1), "#ffe066", 3.2);
};

// Ears and other features that stay behind the ball.
function rearHeadFor(plan: Plan, p: string, s: string, earStyle: string): string {
  switch (plan) {
    case "lion":
      return C(62, 66, 17, p) + C(62, 66, 8, "#ffb08a", 0) + C(150, 66, 17, p) + C(150, 66, 8, "#ffb08a", 0);
    case "bear":
      return C(56, 70, 18, p) + C(56, 70, 9, "#ffb3c6", 0) + C(158, 70, 18, p) + C(158, 70, 9, "#ffb3c6", 0);
    case "ferret":
      return C(60, 66, 15, p) + C(154, 66, 15, p);
    case "shadowcat":
      return P("M 62 68 L 48 22 L 90 52 Z", p) + P("M 126 52 L 166 24 L 152 68 Z", p);
    case "rhino":
      return '<ellipse cx="68" cy="58" rx="16" ry="11" transform="rotate(-30 68 58)" fill="' + p + '" ' + S(4) + "/>";
    case "sprout": case "frog": case "turtle": case "mole": case "seal": case "armadillo":
      return "";
    case "deer": case "greatdeer":
      return G("translate(106 54) scale(1.22 1.3) translate(-106 -54)", headFor(plan, p, s, earStyle));
    case "gecko": case "seadragon": case "golem": case "eagle": case "bird":
      return G("translate(106 56) scale(1.12 1.3) translate(-106 -56)", headFor(plan, p, s, earStyle));
    case "koi":
      return P("M 60 62 C 56 22, 86 -12, 126 -18 C 116 0, 122 6, 142 -4 C 134 18, 142 24, 158 22 C 148 44, 138 54, 132 64 Z", s, 4.4) +
        L("M 80 54 Q 84 18 116 -6 M 102 54 Q 112 24 134 8 M 122 54 L 146 30", "#ffffff", 3);
    case "shadowfox":
      return P("M 64 66 C 56 44, 50 24, 52 8 C 70 20, 86 36, 94 52 Z", p) +
        P("M 120 52 C 128 36, 144 20, 162 8 C 164 24, 158 44, 150 66 Z", p);
    default:
      return headFor(plan, p, s, earStyle);
  }
}

// Headgear drawn on top of the ball, above the eyes.
function hatFor(plan: Plan, p: string, s: string): string {
  void p;
  switch (plan) {
    case "cat":
      return P("M 88 58 C 74 44, 90 30, 90 14 C 98 22, 100 26, 102 28 C 106 10, 114 0, 110 -14 C 134 4, 140 28, 130 40 C 140 38, 144 32, 146 28 C 152 46, 140 60, 126 62 Q 106 66 88 58 Z", "#ffb300", 4.2) +
        P("M 100 59 C 96 48, 108 42, 110 28 C 120 38, 130 48, 122 60 Z", "#fff3a0", 0);
    case "lion":
      return P("M 62 62 L 52 4 L 80 28 L 104 -14 L 128 28 L 158 2 L 146 62 Q 104 70 62 62 Z", "#ffd21f", 4.6) +
        P("M 64 46 Q 104 40 148 46 L 146 62 Q 104 70 62 62 Z", "#ff9f1c", 3.6) +
        C(52, 4, 6, "#ffe9ff", 3) + C(104, -14, 7, "#fff4b0", 3) + C(158, 2, 6, "#ffe9ff", 3) +
        C(104, 53, 6.5, "#ef3340", 2.8) + C(80, 53, 4.5, "#3ec6ff", 2.4) + C(130, 53, 4.5, "#3ec6ff", 2.4);
    case "sprout":
      return P("M 100 58 C 58 58, 30 34, 34 4 C 70 0, 98 22, 100 58 Z", "#62e58f", 4.4) +
        P("M 104 56 C 104 14, 134 -10, 172 -2 C 168 32, 142 54, 104 56 Z", "#a4f7a8", 4.4) +
        L("M 42 12 Q 72 26 96 52 M 160 4 Q 132 18 110 50", "#239653", 3.4) +
        P("M 104 54 C 92 38, 96 24, 104 20 C 112 24, 116 38, 104 54 Z", "#3cc978", 3.2) +
        flower(106, 42, 24, "#ff6fb5");
    case "bear":
      return P("M 34 58 C 30 14, 68 -18, 106 -18 C 150 -18, 182 16, 176 58 C 142 70, 68 70, 34 58 Z", "#f04438", 4.6) +
        C(68, 34, 12, "#fff7e6", 0) + C(110, 10, 14, "#fff7e6", 0) + C(146, 36, 11, "#fff7e6", 0) +
        C(106, 46, 7, "#fff7e6", 0);
    case "frog":
      return P("M 40 50 C 42 32, 160 28, 174 46 C 170 64, 50 68, 40 50 Z", "#35b85a", 4.4) +
        P("M 104 46 C 76 42, 66 24, 66 12 C 84 16, 96 28, 104 46 Z", "#ff9ccc", 3.8) +
        P("M 108 46 C 136 42, 150 24, 150 10 C 130 14, 116 28, 108 46 Z", "#ff9ccc", 3.8) +
        P("M 106 48 C 84 30, 94 4, 106 -10 C 120 6, 130 32, 106 48 Z", "#ffd0e8", 3.8);
    case "turtle":
      return P("M 50 52 C 62 44, 70 18, 80 12 C 92 24, 120 24, 132 12 C 144 18, 150 44, 162 50 C 180 42, 186 34, 184 28 C 194 52, 172 68, 146 64 C 114 58, 86 60, 60 66 C 36 70, 24 54, 28 30 C 32 40, 40 46, 50 52 Z", "#3d2b5c", 4.4) +
        L("M 56 54 C 90 44, 126 44, 156 54", "#ffcc33", 5) +
        G("translate(106 36)", C(0, -3, 10, "#fff", 2.6) + P("M -6 4 L 6 4 L 5 12 L -5 12 Z", "#fff", 2.4) +
        C(-4, -3, 2.8, O, 0) + C(4, -3, 2.8, O, 0));
    case "rhino":
      return P("M 82 60 L 90 30 L 106 42 L 112 62 Z", "#b8f7f0", 4) +
        P("M 112 64 L 118 22 L 148 -24 L 158 28 L 152 68 Z", "#63e8e0", 4.6) +
        '<path d="M 132 54 L 136 22 L 148 -18 L 142 28 L 146 62 Z" fill="#d8fffb"/>' +
        L("M 118 26 L 136 22 L 156 30", "#2bb8b8", 3);
    case "mole":
      return P("M 52 56 C 50 14, 76 -8, 106 -8 C 138 -8, 160 16, 160 56 Z", "#ffc928", 4.6) +
        P("M 96 -6 Q 106 -8 116 -6 L 118 46 L 94 46 Z", "#ffdf66", 3) +
        P("M 38 54 Q 106 44 180 54 Q 186 66 174 68 Q 106 60 40 66 Q 32 62 38 54 Z", "#f0a916", 4.2) +
        C(136, 26, 16, "#55506a", 4) + C(136, 26, 10, "#fffbd0", 2.4) + C(133, 23, 4, "#ffffff", 0);
    case "ferret":
      return L("M 58 52 Q 106 30 156 50", O, 13) + L("M 58 52 Q 106 30 156 50", "#8a4b2a", 7) +
        G("rotate(-4 106 36)",
          L("M 100 36 L 112 36", O, 9) +
          C(80, 34, 23, "#6c5ce7", 4.4) + C(132, 34, 23, "#6c5ce7", 4.4) +
          C(80, 34, 15, "#8ff3ff", 3) + C(132, 34, 15, "#8ff3ff", 3) +
          L("M 72 36 L 84 24 M 124 36 L 136 24", "#ffffff", 4));
    case "armadillo":
      return P("M 42 64 C 38 14, 70 -10, 106 -10 C 146 -10, 174 16, 168 64 Q 106 52 42 64 Z", s, 4.6) +
        L("M 76 -2 Q 64 26 68 58 M 106 -8 Q 104 26 106 54 M 138 -2 Q 148 26 144 58", darken(s, 0.38), 4) +
        P("M 34 60 Q 106 44 178 60 L 176 70 Q 106 56 36 70 Z", darken(s, 0.12), 4);
    case "shadowcat":
      return P("M 66 54 C 78 28, 76 2, 98 -12 C 118 -26, 142 -22, 164 -6 C 140 -8, 130 -2, 128 10 C 126 28, 136 42, 144 54 Z", "#8b3ff0", 4.6) +
        P("M 70 38 Q 106 32 138 38 L 144 54 Q 106 50 66 54 Z", "#ffcf33", 3.4) +
        P("M 40 56 C 52 40, 160 38, 176 54 C 180 70, 40 72, 40 56 Z", "#6f2bd6", 4.6) +
        P(starPath(104, 16, 13, 5.5), "#ffe066", 2.4);
    case "seal":
      return C(86, 30, 24, "#c9f2ff", 4.2) + C(130, 20, 20, "#b8ecff", 4.2) + C(114, 48, 13, "#e0f8ff", 3.6) +
        L("M 74 28 Q 76 16 88 14", "#ffffff", 5) + L("M 120 18 Q 122 8 132 8", "#ffffff", 4);
    case "koi":
      return "";
    default:
      return "";
  }
}

// Floating props in front of the creature. Local center is (0,0); placed to the right of the body.
function floatingFor(plan: Plan, p: string, s: string): string {
  void p;
  let item = "";
  switch (plan) {
    case "cat": // big torch
      item = G("rotate(18)", 
        P("M -7 -8 L 7 -8 L 5 48 Q 0 53 -5 48 Z", "#a86535", 4) +
        P("M -15 -18 L 15 -18 L 10 0 L -10 0 Z", "#6e5a78", 4) +
        P("M -16 -18 C -32 -36, -12 -48, -10 -62 C 0 -52, 2 -48, 4 -42 C 12 -58, 10 -68, 8 -76 C 32 -56, 38 -32, 16 -18 Z", "#ff7b1c", 4.4) +
        P("M -8 -20 C -14 -32, -2 -38, 4 -50 C 8 -38, 18 -32, 10 -20 Z", "#ffe066", 0));
      break;
    case "fox": // floating fire lantern
      item = C(0, -54, 7, "none", 4) +
        P("M -18 -42 L 18 -42 L 14 -50 L -14 -50 Z", "#ffd166", 4) +
        P("M -16 -40 C -40 -28, -40 26, -16 36 L 16 36 C 40 26, 40 -28, 16 -40 Z", "#ffcf40", 4.4) +
        L("M -26 -20 Q 0 -14 26 -20 M -29 0 Q 0 6 29 0 M -26 20 Q 0 26 26 20", "#ff8a1f", 3.5) +
        P("M 0 -22 C 14 -8, 16 8, 0 18 C -16 8, -12 -8, 0 -22 Z", "#ff4d2e", 3) +
        P("M -16 36 L 16 36 L 14 46 L -14 46 Z", "#ffd166", 4) +
        L("M 0 46 L 0 60", O, 5);
      break;
    case "gecko": // floating magma boulder
      item = P("M -28 -8 L -18 -30 L 4 -38 L 26 -24 L 34 2 L 24 28 L -2 36 L -26 24 L -34 8 Z", "#a8432f", 4.4) +
        L("M -18 -28 L -6 -10 L -20 6 L -8 30 M -6 -10 L 16 -4 L 30 -16 M 16 -4 L 14 26", "#ffcc33", 5) +
        P("M -8 -40 C -14 -50, -2 -56, 0 -66 C 12 -54, 14 -46, 8 -40 Z", "#ff9f1c", 3.2);
      break;
    case "bird": // golden sun disc
      item = P(starPath(0, 0, 38, 25, 10), "#ffb000", 4) + C(0, 0, 22, "#fff07a", 4) + C(0, 0, 12, "#ffd21f", 0);
      break;
    case "deer": // giant acorn
      item = P("M -24 -4 C -26 24, -8 36, 0 44 C 10 36, 28 24, 24 -4 Z", "#e0a45a", 4.4) +
        P("M -31 0 C -32 -24, 32 -24, 31 0 Q 0 12 -31 0 Z", "#9b5a2e", 4.4) +
        outlined("M 0 -18 Q 2 -30 10 -34", "#8d5524", 5) +
        P("M 4 -22 C 12 -42, 32 -42, 36 -34 C 30 -20, 16 -16, 4 -22 Z", "#6be08f", 3.6) +
        L("M -12 8 Q -12 22 -4 28", "#fff0c8", 4);
      break;
    case "greatdeer": // floating flower
      item = P("M 0 12 C -34 8, -40 32, -30 38 C -12 42, -2 28, 0 12 Z", "#4fd17e", 4) +
        P("M 0 12 C 34 8, 40 32, 30 38 C 12 42, 2 28, 0 12 Z", "#4fd17e", 4) +
        flower(0, -8, 38, "#ffd166");
      break;
    case "koi": // open clam with pearl
      item = P("M -34 0 C -40 -30, -18 -48, 0 -48 C 20 -48, 40 -30, 34 0 Z", "#ff8fc7", 4.4) +
        L("M 0 -4 L 0 -42 M -8 -2 L -22 -32 M 8 -2 L 22 -32", "#e060a8", 3) +
        C(0, -2, 18, "#fff8ff", 4) + C(-6, -8, 5, "#ffffff", 0) +
        P("M -36 4 Q 0 16 36 4 C 34 30, 14 38, 0 38 C -16 38, -34 28, -36 4 Z", "#ffb3dc", 4.4);
      break;
    case "axolotl": // floating conch shell
      item = G("rotate(25)",
        P("M 0 -48 C 30 -40, 38 -6, 28 18 C 20 36, 4 48, -10 52 C -6 38, -30 28, -32 4 C -34 -20, -20 -42, 0 -48 Z", "#ffb3dc", 4.4) +
        P("M -4 -24 C 18 -28, 28 -4, 18 16 C 10 30, -8 34, -14 24 C -4 10, -18 -8, -4 -24 Z", "#ff6fae", 3.4) +
        L("M -28 -18 Q 0 -30 24 -22 M -32 0 Q -24 -4 -16 -4", "#ffffff", 3.4));
      break;
    case "seal": // beach ball
      item = C(0, 0, 34, "#ffffff", 4.4) +
        '<path d="M 0 -34 C -30 -24, -30 24, 0 34 C -12 16, -12 -16, 0 -34 Z" fill="#ff4f6d"/>' +
        '<path d="M 0 -34 C 30 -24, 30 24, 0 34 C 12 16, 12 -16, 0 -34 Z" fill="#ffd21f"/>' +
        '<path d="M -31 -13 Q -16 0 -31 14 Q -34 0 -31 -13 Z M 31 -13 Q 16 0 31 14 Q 34 0 31 -13 Z" fill="#35a8ff"/>' +
        '<path d="M -32 -12 C -34 -24, -20 -34, -2 -34 C -14 -22, -20 -8, -24 8 Z" fill="#35a8ff"/>' +
        C(0, 0, 34, "none", 4.4) + C(0, -2, 6, "#ffffff", 2.6);
      break;
    case "seadragon": // trident
      item = G("rotate(14)",
        outlined("M 0 -20 L 0 58", "#f6c945", 8) +
        P("M -28 -36 L -22 -52 L -16 -36 L -18 -16 Q -16 -8 -6 -8 L -6 -42 L -12 -42 L 0 -64 L 12 -42 L 6 -42 L 6 -8 Q 16 -8 18 -16 L 16 -36 L 22 -52 L 28 -36 L 28 -14 Q 26 4 6 4 L -6 4 Q -26 4 -28 -14 Z", "#ffd84d", 4.2));
      break;
    case "mouse": // big lightning bolt
      item = G("rotate(12)", P("M 6 -56 L -30 6 L -6 6 L -16 54 L 32 -16 L 8 -16 L 22 -56 Z", "#fff04d", 4.6) +
        L("M 4 -40 L -14 -6", "#ffffff", 4));
      break;
    case "lynx": // thunder sword
      item = G("rotate(20)",
        P("M 0 -64 L 16 -40 L 12 20 L -12 20 L -16 -40 Z", "#fff4a3", 4.4) +
        L("M 2 -48 L -6 -22 L 6 -18 L -2 8", "#ffb000", 4.5) +
        P("M -28 18 Q 0 12 28 18 L 26 30 Q 0 24 -26 30 Z", "#3d8bff", 4) +
        P("M -6 30 L 6 30 L 6 50 L -6 50 Z", "#7a4a2a", 3.6) + C(0, 54, 7, "#3d8bff", 3.4));
      break;
    case "eagle": // storm cloud with bolt
      item = P("M 4 -8 L -14 22 L 0 22 L -6 50 L 22 10 L 6 10 L 16 -8 Z", "#ffe83d", 4) +
        P("M -30 0 C -44 -2, -44 -24, -28 -26 C -26 -44, 0 -48, 8 -34 C 22 -44, 38 -32, 34 -18 C 46 -12, 40 6, 26 6 L -26 6 Z", "#f4f7ff", 4.2);
      break;
    case "golem": // huge wooden hammer
      item = G("rotate(18)",
        P("M -7 -20 L 7 -20 L 8 56 Q 0 62 -8 56 Z", "#a86636", 4.4) +
        L("M -7 34 L 7 30 M -7 44 L 7 40", "#f0c48a", 3) +
        '<rect x="-38" y="-56" width="76" height="44" rx="10" fill="#d99551" ' + S(4.8) + "/>" +
        '<rect x="-38" y="-56" width="16" height="44" rx="5" fill="#a86636" ' + S(3.6) + "/>" +
        '<rect x="22" y="-56" width="16" height="44" rx="5" fill="#a86636" ' + S(3.6) + "/>" +
        L("M -12 -44 Q 0 -46 12 -42 M -10 -26 Q 2 -24 14 -28", "#a86636", 3.4));
      break;
    case "armadillo": // round stone shield
      item = C(0, 0, 36, "#8e99ad", 4.6) + C(0, 0, 26, "#d9a066", 3.6) +
        P("M 0 -18 L 15 0 L 0 18 L -15 0 Z", "#f5c98f", 3) +
        C(0, -31, 3, "#fff", 0) + C(0, 31, 3, "#fff", 0) + C(-31, 0, 3, "#fff", 0) + C(31, 0, 3, "#fff", 0);
      break;
    case "bat": // magic potion
      item = P("M -10 -42 L 10 -42 L 10 -20 C 36 -12, 38 32, 0 36 C -38 32, -36 -12, -10 -20 Z", "#e4d4ff", 4.4) +
        '<path d="M -27 6 Q -12 0 0 6 Q 14 12 27 4 C 28 26, 16 32, 0 33 C -18 32, -28 24, -27 6 Z" fill="#ff4fc8"/>' +
        P("M -13 -52 L 13 -52 L 12 -40 L -12 -40 Z", "#c88a52", 3.6) +
        C(-8, 14, 5, "#ffd6f5", 0) + C(9, 20, 3.5, "#ffd6f5", 0) + L("M -16 -8 Q -23 -2 -23 6", "#ffffff", 4);
      break;
    case "shadowcat": // big star wand
      item = G("rotate(14)",
        outlined("M 0 -6 L 0 58", "#b57cff", 8) +
        P(starPath(0, -26, 34, 15), "#ffe14d", 4.4) +
        C(-5, -30, 5, "#fffbd6", 0) +
        P("M -16 2 L 0 10 L 16 2 L 12 22 L 0 14 L -12 22 Z", "#ff85d5", 3));
      break;
    case "owl": // open magic book
      item = G("rotate(-8)",
        P("M 0 -26 C -16 -38, -34 -36, -40 -30 L -38 30 C -24 26, -12 28, 0 38 C 12 28, 24 26, 38 30 L 40 -30 C 34 -36, 16 -38, 0 -26 Z", "#ff85d5", 4.4) +
        P("M 0 -30 C -14 -40, -28 -40, -34 -36 L -32 22 C -20 20, -10 22, 0 30 Z", "#fff8e6", 3.2) +
        P("M 0 -30 C 14 -40, 28 -40, 34 -36 L 32 22 C 20 20, 10 22, 0 30 Z", "#fff8e6", 3.2) +
        L("M -25 -22 L -9 -20 M -25 -10 L -9 -8 M -25 2 L -9 4", "#a58bd6", 3) +
        P(starPath(17, -8, 11, 5), "#8c52e0", 0));
      break;
    case "shadowfox": // big crescent
      item = P("M 16 -44 C -30 -48, -50 6, -22 34 C -2 52, 28 44, 38 24 C 8 36, -14 16, -10 -8 C -8 -24, 2 -36, 16 -44 Z", "#ffe9ff", 4.4) +
        P(starPath(20, -6, 16, 7), "#ff85d5", 3.2);
      break;
    case "turtle": // floating anchor? keep pirate theme: floating cutlass replaced by ship wheel
      item = C(0, 0, 25, "none", 0) +
        [0, 45, 90, 135].map(a => G("rotate(" + a + ")", outlined("M 0 -38 L 0 38", "#b8733c", 7))).join("") +
        '<circle cx="0" cy="0" r="26" fill="none" stroke="' + O + '" stroke-width="15"/>' +
        '<circle cx="0" cy="0" r="26" fill="none" stroke="#d99551" stroke-width="8"/>' +
        C(0, 0, 9, "#ffcc33", 3.6);
      break;
    default:
      return "";
  }
  void s;
  return '<g class="cr-prop">' + G("translate(204 112)", item) + "</g>";
}
// ---------- face: huge expressive eyes, bold brows, small mouth with teeth/tongue ----------
function face(eyeStyle: string, mouthStyle: string, plan: Plan): string {
  const fx = 112; // left eye
  const ex = 148; // right (front) eye
  const ey = 92;
  const beak = plan === "bird" || plan === "eagle" || plan === "owl";
  const cyclops = false;
  void cyclops;
  const sleepy = eyeStyle === "sleepy";

  const bigEye = (cx: number, r: number, px: number, py: number) =>
    '<ellipse cx="' + cx + '" cy="' + ey + '" rx="' + r + '" ry="' + (r + 3) + '" fill="#ffffff" ' + S(3.4) + '/>' +
    '<ellipse cx="' + (cx + px) + '" cy="' + (ey + py) + '" rx="' + (r * 0.6) + '" ry="' + (r * 0.76) + '" fill="' + O + '"/>' +
    '<circle cx="' + (cx + px + 2.5) + '" cy="' + (ey + py - 4) + '" r="' + (r * 0.32) + '" fill="#ffffff"/>' +
    '<circle cx="' + (cx + px - 2) + '" cy="' + (ey + py + 4) + '" r="' + (r * 0.16) + '" fill="#ffffff" opacity="0.85"/>' +
    (sleepy ? '<path d="M ' + (cx - r - 1) + " " + (ey - 4) + " Q " + cx + " " + (ey + 2) + " " + (cx + r + 1) + " " + (ey - 4) + '" fill="' + "none" + '" stroke="' + O + '" stroke-width="4.5" stroke-linecap="round"/>' : "");

  // bold angry/determined brows: inner ends dip down toward the nose (between eyes) — attitude
  const browsAngry = '<path d="M ' + (fx - 15) + " " + (ey - 19) + " L " + (fx + 13) + " " + (ey - 11) + '" stroke="' + O + '" stroke-width="6" stroke-linecap="round"/>' +
    '<path d="M ' + (ex - 13) + " " + (ey - 11) + " L " + (ex + 16) + " " + (ey - 21) + '" stroke="' + O + '" stroke-width="6" stroke-linecap="round"/>';
  const browsDetermined = '<path d="M ' + (fx - 15) + " " + (ey - 20) + " L " + (fx + 13) + " " + (ey - 13) + '" stroke="' + O + '" stroke-width="5.6" stroke-linecap="round"/>' +
    '<path d="M ' + (ex - 13) + " " + (ey - 13) + " L " + (ex + 16) + " " + (ey - 22) + '" stroke="' + O + '" stroke-width="5.6" stroke-linecap="round"/>';
  const browsWorried = '<path d="M ' + (fx - 14) + " " + (ey - 13) + " L " + (fx + 12) + " " + (ey - 21) + '" stroke="' + O + '" stroke-width="5.2" stroke-linecap="round"/>' +
    '<path d="M ' + (ex - 12) + " " + (ey - 21) + " L " + (ex + 15) + " " + (ey - 13) + '" stroke="' + O + '" stroke-width="5.2" stroke-linecap="round"/>';
  const browsHappy = '<path d="M ' + (fx - 14) + " " + (ey - 18) + " Q " + (fx - 1) + " " + (ey - 25) + " " + (fx + 12) + " " + (ey - 19) + '" fill="none" stroke="' + O + '" stroke-width="5" stroke-linecap="round"/>' +
    '<path d="M ' + (ex - 12) + " " + (ey - 19) + " Q " + (ex + 2) + " " + (ey - 26) + " " + (ex + 15) + " " + (ey - 18) + '" fill="none" stroke="' + O + '" stroke-width="5" stroke-linecap="round"/>';

  const mx = 134, my = 124;
  const mouthIdle = () => {
    if (beak) return '<path d="M 124 116 L 150 122 L 124 130 Z" fill="#ffb703" ' + S(3.2) + '/>';
    // small open grin with two teeth and tongue
    return '<path d="M ' + (mx - 13) + " " + (my - 4) + " Q " + mx + " " + (my + 14) + " " + (mx + 15) + " " + (my - 6) + ' Z" fill="#a8203c" ' + S(3.2) + '/>' +
      '<path d="M ' + (mx - 9) + " " + (my - 2) + " L " + (mx - 6) + " " + (my + 4) + " L " + (mx - 3) + " " + (my - 1) + " Z M " + (mx + 6) + " " + (my - 2) + " L " + (mx + 9) + " " + (my + 4) + " L " + (mx + 12) + " " + (my - 4) + ' Z" fill="#fff"/>' +
      '<ellipse cx="' + (mx + 2) + '" cy="' + (my + 6) + '" rx="6" ry="3" fill="#ff7a8f"/>';
  };
  const mouthAttack = () => {
    if (beak) return '<path d="M 124 112 L 154 118 L 126 122 Z" fill="#ffb703" ' + S(3) + '/><path d="M 125 124 L 152 124 L 126 134 Z" fill="#f08c00" ' + S(3) + '/>';
    return '<path d="M ' + (mx - 16) + " " + (my - 6) + " Q " + mx + " " + (my + 22) + " " + (mx + 18) + " " + (my - 8) + ' Z" fill="#9c1832" ' + S(3.2) + '/>' +
      '<path d="M ' + (mx - 12) + " " + (my - 4) + " L " + (mx - 8) + " " + (my + 5) + " L " + (mx - 4) + " " + (my - 2) + " Z M " + (mx + 7) + " " + (my - 3) + " L " + (mx + 11) + " " + (my + 5) + " L " + (mx + 15) + " " + (my - 6) + ' Z" fill="#fff"/>' +
      '<ellipse cx="' + (mx + 2) + '" cy="' + (my + 10) + '" rx="8" ry="4" fill="#ff7a8f"/>';
  };
  const mouthHurt = () =>
    beak ? '<path d="M 124 118 L 148 124 L 124 128 Z" fill="#ffb703" ' + S(3) + '/>'
      : '<path d="M ' + (mx - 12) + " " + (my + 4) + " Q " + (mx - 6) + " " + (my - 3) + " " + mx + " " + (my + 4) + " Q " + (mx + 6) + " " + (my - 3) + " " + (mx + 12) + " " + (my + 4) + '" fill="none" stroke="' + O + '" stroke-width="3.6" stroke-linecap="round"/>';

  const xEyes = (cx: number, r: number) =>
    '<path d="M ' + (cx - r) + " " + (ey - r) + " L " + (cx + r) + " " + (ey + r) + " M " + (cx + r) + " " + (ey - r) + " L " + (cx - r) + " " + (ey + r) + '" stroke="' + O + '" stroke-width="5" stroke-linecap="round"/>';
  const dizzy = (cx: number, r: number) =>
    '<circle cx="' + cx + '" cy="' + ey + '" r="' + (r + 1) + '" fill="#fff" ' + S(3.2) + '/>' +
    '<path d="M ' + cx + " " + ey + ' m -1 0 a 2.5 2.5 0 1 1 4 1 a 5 5 0 1 1 -8 -2 a 7.5 7.5 0 1 1 11 3" fill="none" stroke="' + O + '" stroke-width="2.4"/>';
  const squint = (cx: number, r: number) =>
    '<ellipse cx="' + cx + '" cy="' + (ey + 2) + '" rx="' + r + '" ry="' + (r * 0.78) + '" fill="#fff" ' + S(3.4) + '/>' +
    '<circle cx="' + (cx + 4) + '" cy="' + (ey + 2) + '" r="' + (r * 0.58) + '" fill="' + O + '"/><circle cx="' + (cx + 6) + '" cy="' + ey + '" r="2.4" fill="#fff"/>';
  const lowEyes = (cx: number, r: number) =>
    '<ellipse cx="' + cx + '" cy="' + ey + '" rx="' + r + '" ry="' + (r + 2) + '" fill="#fff" ' + S(3.4) + '/>' +
    '<circle cx="' + (cx + 1) + '" cy="' + (ey + 4) + '" r="' + (r * 0.56) + '" fill="' + O + '"/><circle cx="' + (cx + 3) + '" cy="' + (ey + 1) + '" r="2.4" fill="#fff"/>';
  const happyEyes = (cx: number, r: number) =>
    '<path d="M ' + (cx - r) + " " + (ey + 4) + " Q " + cx + " " + (ey - r - 4) + " " + (cx + r) + " " + (ey + 4) + '" fill="none" stroke="' + O + '" stroke-width="5.5" stroke-linecap="round"/>';

  const blinkLids = '<g class="cr-blink"><path d="M ' + (fx - 13) + " " + ey + " Q " + fx + " " + (ey + 8) + " " + (fx + 13) + " " + ey + '" fill="none" stroke="' + O + '" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M ' + (ex - 15) + " " + ey + " Q " + ex + " " + (ey + 9) + " " + (ex + 15) + " " + ey + '" fill="none" stroke="' + O + '" stroke-width="4" stroke-linecap="round"/></g>';

  const blush = '<ellipse cx="94" cy="114" rx="8" ry="4.5" fill="#ff6a8f" opacity="0.5"/><ellipse cx="168" cy="114" rx="8" ry="4.5" fill="#ff6a8f" opacity="0.5"/>';
  const mask = plan === "ferret" ? '<path d="M 92 86 C 104 76, 160 76, 172 88 C 166 104, 104 106, 92 94 Z" fill="' + "#000" + '" opacity="0"/>' : "";

  return '<g class="cr-face">' + mask + blush +
    '<g class="ex ex-idle"><g class="cr-eyes">' + bigEye(fx, 14, 3, 1) + bigEye(ex, 16, 3.5, 1) + "</g>" + blinkLids + browsDetermined + mouthIdle() + "</g>" +
    '<g class="ex ex-attack">' + squint(fx, 14) + squint(ex, 16) + browsAngry + mouthAttack() + "</g>" +
    '<g class="ex ex-hurt">' + xEyes(fx, 10) + xEyes(ex, 11) + browsAngry + mouthHurt() + "</g>" +
    '<g class="ex ex-low">' + lowEyes(fx, 14) + lowEyes(ex, 16) + browsWorried + mouthHurt() + '<path d="M 84 62 Q 79 72 84 77 Q 89 72 84 62" fill="#7fd4ff" ' + S(2.2) + "/></g>" +
    '<g class="ex ex-faint">' + dizzy(fx, 14) + dizzy(ex, 16) + '<ellipse cx="' + mx + '" cy="' + (my + 2) + '" rx="6" ry="5" fill="#a8203c" ' + S(2.8) + "/></g>" +
    '<g class="ex ex-happy">' + happyEyes(fx, 14) + happyEyes(ex, 16) + browsHappy +
      (beak ? mouthIdle() : '<path d="M ' + (mx - 14) + " " + (my - 4) + " Q " + mx + " " + (my + 18) + " " + (mx + 16) + " " + (my - 6) + ' Z" fill="#c9304a" ' + S(3.2) + '/><ellipse cx="' + mx + '" cy="' + (my + 7) + '" rx="7" ry="3.5" fill="#ff7a8f"/>') + "</g>" +
    "</g>";
}

function faceShiftFor(plan: Plan): string {
  switch (plan) {
    case "frog": return "translate(-4,6)";
    case "owl": return "translate(-6,2)";
    default: return "translate(-6,0)";
  }
}
function pattern(pt: BodyPattern, s: string): string {
  switch (pt) {
    case "stripes":
      return '<path d="M 78 84 Q 84 96 80 110 M 94 80 Q 100 94 96 112 M 110 82 Q 114 94 110 108" fill="none" stroke="' + s + '" stroke-width="5" stroke-linecap="round" opacity="0.7"/>';
    case "spots":
      return '<circle cx="80" cy="92" r="5.5" fill="' + s + '" opacity="0.6"/><circle cx="98" cy="86" r="4.5" fill="' + s + '" opacity="0.6"/><circle cx="92" cy="106" r="4" fill="' + s + '" opacity="0.55"/>';
    case "crystal":
      return '<path d="M 76 92 L 84 84 L 90 94 L 82 100 Z M 98 86 L 106 80 L 110 92 L 102 96 Z" fill="' + s + '" opacity="0.6"/>';
    case "swirl":
      return '<path d="M 80 96 C 76 86, 88 80, 92 90 C 94 96, 86 100, 84 94" fill="none" stroke="' + s + '" stroke-width="4" stroke-linecap="round" opacity="0.7"/>';
    default:
      return "";
  }
}

function elementFx(el: ElementType, id: string): string {
  switch (el) {
    case "api":
      return '<g class="fx fx-flame"><path d="M 60 70 C 54 58, 64 50, 62 38 C 74 48, 74 60, 68 70 Z" fill="#ff9f1c" ' + S(2.6) + '/><path d="M 62 66 C 60 60, 64 56, 64 50 C 68 56, 68 62, 65 67 Z" fill="#fff3a0"/></g>';
    case "air":
      return '<g class="fx fx-drop"><circle cx="196" cy="60" r="5" fill="#9fe6ff" ' + S(2.4) + '/><circle cx="206" cy="44" r="3.4" fill="#c9f2ff" ' + S(2.2) + '/><circle cx="194" cy="58" r="1.6" fill="#fff"/></g>';
    case "alam":
      return '<g class="fx fx-leaf"><path d="M 52 60 C 44 50, 52 38, 64 40 C 64 52, 60 58, 52 60 Z" fill="#8ef0a8" ' + S(2.4) + '/></g>';
    case "petir":
      return '<g class="fx fx-spark"><path d="M 196 50 L 202 40 L 200 50 L 208 48 L 198 62 L 201 52 Z" fill="#fff275" ' + S(2.2) + '/></g>';
    case "batu":
      return '<g class="fx fx-stone"><path d="M 44 128 L 50 120 L 60 122 L 60 132 L 50 136 Z" fill="#d9a066" ' + S(2.4) + '/><path d="M 190 134 L 196 128 L 204 132 L 200 138 Z" fill="#c98b52" ' + S(2.2) + '/></g>';
    default:
      return '<g class="fx fx-wisp"><path d="M 40 70 C 30 64, 34 52, 44 54 C 40 58, 44 64, 50 62 C 48 70, 44 72, 40 70 Z" fill="#caa0ff" opacity="0.85" ' + S(2.2) + '/></g>';
  }
  void id;
}

export function renderCreatureSVG(
  spec: CreatureVisualSpec,
  options: { flip?: boolean; size?: number; className?: string; expr?: string } = {}
): string {
  const { flip = false, size = 120, className = "", expr = "idle" } = options;
  const key = spec.templateId ?? (spec as unknown as { id?: string }).id ?? "";
  const plan: Plan = PLAN_BY_TEMPLATE[key] || ELEMENT_PLAN[spec.element];
  const tailStyle = getCardDef(spec.parts.tail).artStyle;
  const stars = spec.stars ?? 1;
  const id = "cg" + (++uidSeq);
  const p = spec.primaryColor;
  const s = spec.secondaryColor;
  const belly = spec.bellyColor;

  const aura =
    stars >= 3
      ? '<circle cx="106" cy="104" r="80" fill="' + s + '" opacity="0.18"/><circle cx="106" cy="104" r="72" fill="none" stroke="#ffe066" stroke-width="3" stroke-dasharray="8 6" opacity="0.7"/>'
      : stars === 2
      ? '<circle cx="106" cy="104" r="74" fill="' + s + '" opacity="0.14"/>'
      : "";

  const mirror = flip ? 'transform="translate(220, 0) scale(-1, 1)"' : "";
  const delay = "-" + ((uidSeq * 0.37) % 3).toFixed(2) + "s";
  const fs = faceShiftFor(plan);
  const ball = '<circle cx="' + BALL_CX + '" cy="' + BALL_CY + '" r="' + BALL_R + '"';

  return '<svg class="creature-svg cr expr-' + expr + " " + className + '" width="' + size + '" height="' + (size * 0.82).toFixed(1) + '" viewBox="0 0 220 180" xmlns="http://www.w3.org/2000/svg" style="--d:' + delay + ';overflow:visible">' +
    "<defs>" +
    '<radialGradient id="' + id + '" cx="36%" cy="30%" r="75%"><stop offset="0%" stop-color="' + lighten(p, 0.42) + '"/><stop offset="45%" stop-color="' + p + '"/><stop offset="100%" stop-color="' + darken(p, 0.3) + '"/></radialGradient>' +
    '<clipPath id="' + id + 'c">' + ball + "/></clipPath>" +
    "</defs>" +
    aura +
    '<ellipse cx="106" cy="162" rx="50" ry="8" fill="#150d26" opacity="0.32"/>' +
    "<g " + mirror + ">" +
    '<g class="cr-hop">' +
    '<g class="cr-breathe">' +
    '<g transform="translate(90 160) scale(0.86) translate(-106 -158)">' +
    tailFor(plan, p, s, tailStyle) +
    backFor(plan, p, s) +
    rearHeadFor(plan, p, s, spec.parts.ears) +
    ball + ' fill="url(#' + id + ')" ' + S(5) + "/>" +
    '<g clip-path="url(#' + id + 'c)">' +
    '<ellipse cx="118" cy="150" rx="50" ry="18" fill="' + darken(p, 0.35) + '" opacity="0.28"/>' +
    markingsFor(plan, p, s, belly) +
    (plan === "cat" || plan === "fox" || plan === "lion" ? "" : pattern(spec.pattern, s)) +
    "</g>" +

    // glossy highlight
    '<ellipse cx="80" cy="72" rx="16" ry="9" transform="rotate(-32 80 72)" fill="#ffffff" opacity="0.5"/>' +
    '<circle cx="68" cy="86" r="4" fill="#ffffff" opacity="0.4"/>' +
    hatFor(plan, p, s) +
    '<g transform="' + fs + '">' + face(spec.parts.eyes, "", plan) + "</g>" +
    floatingFor(plan, p, s) +
    "</g>" +
    "</g></g></g></svg>";
}

export function renderRegionBgSVG(bgTheme: string): string {
  const palettes: Record<string, { sky1: string; sky2: string; hill1: string; hill2: string; ground: string; accent: string }> = {
    volcano: { sky1: "#3b1734", sky2: "#c44536", hill1: "#6e2530", hill2: "#4d1a24", ground: "#3a1b24", accent: "#ff9f43" },
    forest: { sky1: "#1c4d52", sky2: "#5ec492", hill1: "#1e6e4a", hill2: "#165238", ground: "#214d32", accent: "#a8f084" },
    lagoon: { sky1: "#153d7a", sky2: "#4cc9f0", hill1: "#1e6ea8", hill2: "#155280", ground: "#1a4d6e", accent: "#90f1ef" },
    storm: { sky1: "#231b4d", sky2: "#6b4ca8", hill1: "#3b2c6e", hill2: "#281e4f", ground: "#241d42", accent: "#ffe066" },
    canyon: { sky1: "#4a251d", sky2: "#d98243", hill1: "#8c4a27", hill2: "#633219", ground: "#4a291a", accent: "#ffd166" },
    twilight: { sky1: "#140b2e", sky2: "#5a2a8c", hill1: "#311857", hill2: "#20103d", ground: "#1c1033", accent: "#e09eff" },
  };
  const c = palettes[bgTheme] ?? palettes.forest;

  return `<svg class="arena-bg-svg" viewBox="0 0 420 440" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bgSky_${bgTheme}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${c.sky1}"/>
        <stop offset="100%" stop-color="${c.sky2}"/>
      </linearGradient>
      <radialGradient id="bgGround_${bgTheme}" cx="50%" cy="40%" r="70%">
        <stop offset="0%" stop-color="${c.hill2}"/>
        <stop offset="100%" stop-color="${c.ground}"/>
      </radialGradient>
    </defs>
    <rect width="420" height="440" fill="url(#bgSky_${bgTheme})"/>
    <circle cx="210" cy="70" r="40" fill="${c.accent}" opacity="0.22"/>
    <circle cx="210" cy="70" r="26" fill="${c.accent}" opacity="0.5"/>
    <path d="M 0 150 Q 85 95 170 140 T 340 130 T 420 146 L 420 440 L 0 440 Z" fill="${c.hill1}"/>
    <path d="M 0 172 Q 110 132 220 162 T 420 156 L 420 440 L 0 440 Z" fill="${c.hill2}"/>
    <!-- Battlefield floor -->
    <path d="M 0 196 Q 210 176 420 196 L 420 440 L 0 440 Z" fill="url(#bgGround_${bgTheme})"/>
    <ellipse cx="105" cy="330" rx="92" ry="26" fill="${c.accent}" opacity="0.08"/>
    <ellipse cx="315" cy="330" rx="92" ry="26" fill="${c.accent}" opacity="0.08"/>
    <path d="M 210 200 L 210 440" stroke="${c.accent}" stroke-width="2" stroke-dasharray="8 10" opacity="0.22"/>
    <circle cx="58" cy="48" r="3" fill="#fff" opacity="0.5"/>
    <circle cx="352" cy="42" r="2.5" fill="#fff" opacity="0.5"/>
    <circle cx="318" cy="86" r="2" fill="${c.accent}" opacity="0.6"/>
    <circle cx="96" cy="92" r="2.5" fill="${c.accent}" opacity="0.6"/>
  </svg>`;
}
