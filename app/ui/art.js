// Box covers: flat geometric illustrations on a 200×200 canvas. `bg` colours the
// whole game, so each one feels like a different box.
import { html } from "./h.js";

const INK = "#1b1226";
const CREAM = "#fff3dc";

export const THEMES = {
  impostor: { bg: "#ff5f48", ink: INK },
  thread: { bg: "#19bfa7", ink: INK },
  werewolf: { bg: "#3a45b8", ink: CREAM, pop: "#a3adff" },
  likely: { bg: "#ff6fb1", ink: INK },
  loop: { bg: "#ffc531", ink: INK },
  dial: { bg: "#9a78ff", ink: INK },
  question: { bg: "#ff9436", ink: INK },
  fishbowl: { bg: "#3db9f5", ink: INK },
  court: { bg: "#1c8f6c", ink: CREAM, pop: "#45d39a" },
  mind: { bg: "#3f6df6", ink: CREAM, pop: "#8fb0ff" },
  missions: { bg: "#c4e538", ink: INK },
  bet: { bg: "#c62f86", ink: CREAM, pop: "#ff86c8" },
  peas: { bg: "#7fd35c", ink: INK },
  date: { bg: "#ff8c9c", ink: INK },
  meld: { bg: "#e0a2ff", ink: INK },
  tall: { bg: "#56cddd", ink: INK },
  wheel: { bg: "#f3dc4b", ink: INK },
  duel: { bg: "#a7bbf7", ink: INK },
  dead: { bg: "#8e1f3d", ink: CREAM, pop: "#ff7d97" },
  auction: { bg: "#e08a52", ink: INK },
  fibs: { bg: "#54e0b5", ink: INK },
  ballpark: { bg: "#cdbb8f", ink: INK },
  inside: { bg: "#4f5d78", ink: CREAM, pop: "#a9bbdf" },
  same: { bg: "#b9e3c6", ink: INK },
  artist: { bg: "#f4b9a2", ink: INK },
  telephone: { bg: "#8bb8c9", ink: INK },
  defuse: { bg: "#3b3f46", ink: CREAM, pop: "#ffb52e" },
  murder: { bg: "#5a2a86", ink: CREAM, pop: "#c79bff" },
  cards: { bg: "#226b3f", ink: CREAM, pop: "#63d38c" },
  cold: { bg: "#2f4a5c", ink: CREAM, pop: "#8fcbe8" },
  alibi: { bg: "#ec7391", ink: INK },
  interrogation: { bg: "#d3cbbb", ink: INK },
  mole: { bg: "#85553a", ink: CREAM, pop: "#efae7f" },
  agenda: { bg: "#f6cfe0", ink: INK },
  double: { bg: "#23304f", ink: CREAM, pop: "#ffa3b5" },
  quiet: { bg: "#0f5257", ink: CREAM, pop: "#5fd6d2" },
  regift: { bg: "#ffc2a6", ink: INK },
  plate: { bg: "#ffe08a", ink: INK },
  last: { bg: "#e23b4e", ink: CREAM, pop: "#ff8b97" },
  bag: { bg: "#b5cf6b", ink: INK },
  dice: { bg: "#40369c", ink: CREAM, pop: "#aaa0ff" },
  faces: { bg: "#0d7a8a", ink: CREAM, pop: "#6fdcea" },
  blind: { bg: "#b98be8", ink: INK },
  market: { bg: "#f0a92b", ink: INK },
  pig: { bg: "#ffb3c7", ink: INK },
  stop: { bg: "#d63a2f", ink: CREAM, pop: "#ff9186" },
  bingo: { bg: "#6fc3ff", ink: INK },
  field: { bg: "#5f7a2e", ink: CREAM, pop: "#c5e27a" },
  echo: { bg: "#a8401c", ink: CREAM, pop: "#ffab85" },
  mime: { bg: "#e6dcf8", ink: INK },
  laugh: { bg: "#7a2a9e", ink: CREAM, pop: "#dd9dff" },
  hands: { bg: "#f7cf1d", ink: INK },
  gallery: { bg: "#c7604a", ink: INK },
  twist: { bg: "#12a5c9", ink: INK },
  half: { bg: "#ff5c93", ink: INK },
  pitch: { bg: "#2459b8", ink: CREAM, pop: "#93bbff" },
  campfire: { bg: "#6b2f5c", ink: CREAM, pop: "#ff9550" },
};

const pawn = (x, y, fill, s = 1) => html`<g transform=${`translate(${x} ${y}) scale(${s})`} fill=${fill}><circle cy="-34" r="17" /><path d="M-24 34C-24 2-13-14 0-14S24 2 24 34Z" /></g>`;

const sheep = (x, y, wool, skin, s = 1) => html`<g transform=${`translate(${x} ${y}) scale(${s})`}>
  <path d="M-18 22V44M16 22V44" stroke=${skin} stroke-width="9" stroke-linecap="round" />
  <path d="M-34 14a15 15 0 0 1-2-28a17 17 0 0 1 24-16a18 18 0 0 1 30 2a16 16 0 0 1 18 24a14 14 0 0 1-8 22a18 18 0 0 1-30 6a18 18 0 0 1-32-10Z" fill=${wool} />
  <ellipse cx="-34" cy="-6" rx="13" ry="17" fill=${skin} /><circle cx="-39" cy="-9" r="2.8" fill=${wool} /><circle cx="-29" cy="-9" r="2.8" fill=${wool} /></g>`;
const ace = (rotate, fill, suit, color) => html`<g transform=${`rotate(${rotate} 100 196)`}><rect x="60" y="46" width="80" height="116" rx="11" fill=${fill} stroke=${INK} stroke-width="4" /><path d=${suit} fill=${color} transform="translate(100 102)" /></g>`;

const pips = (n) => ({ 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] })[n];
const cube = (x, y, r, n, fill, dot) => html`<g transform=${`translate(${x} ${y}) rotate(${r})`}><rect x="-30" y="-30" width="60" height="60" rx="13" fill=${fill} />${pips(n).map(([a, b]) => html`<circle cx=${a * 15} cy=${b * 15} r="6" fill=${dot} />`)}</g>`;
const slab = (x, y, r, fill, inside) => html`<g transform=${`translate(${x} ${y}) rotate(${r})`}><rect x="-34" y="-50" width="68" height="100" rx="12" fill=${fill} stroke=${INK} stroke-width="5" />${inside}</g>`;

const ART = {
  impostor: html`
    ${pawn(38, 104, CREAM, 0.9)}${pawn(162, 104, CREAM, 0.9)}${pawn(70, 134, CREAM, 1.15)}${pawn(134, 134, CREAM, 1.15)}
    ${pawn(100, 158, INK, 1.5)}
    <path d="M66 100q34-16 68 0q2 20-16 20q-12 0-18-10q-6 10-18 10q-18 0-16-20Z" fill="#ffd84a" />
    <circle cx="84" cy="108" r="5" fill=${INK} /><circle cx="116" cy="108" r="5" fill=${INK} />`,
  thread: html`
    <path d="M-10 150C30 60 60 190 100 110S170 20 210 70" fill="none" stroke=${INK} stroke-width="7" stroke-linecap="round" />
    ${[[34, 124, 7, -10, CREAM], [100, 112, 42, 6, "#ffd84a"], [164, 58, 93, -8, "#ff7461"]].map(([x, y, n, r, c]) => html`
      <g transform=${`translate(${x} ${y}) rotate(${r})`}><rect x="-26" y="-34" width="52" height="68" rx="9" fill=${c} /><circle cy="-22" r="4.5" fill=${INK} />
      <text y="16" text-anchor="middle" font-size="30" font-weight="800" fill=${INK}>${n}</text></g>`)}`,
  werewolf: html`
    <circle cx="100" cy="86" r="68" fill="#ffe9a8" /><circle cx="74" cy="62" r="9" fill="#f3d684" /><circle cx="128" cy="52" r="6" fill="#f3d684" />
    <path d="M100 172C66 172 46 146 46 112L40 58L76 84Q100 74 124 84L160 58L154 112C154 146 134 172 100 172Z" fill=${INK} />
    <path d="M66 112l22 9-18 7Z M134 112l-22 9 18 7Z" fill="#ff5f48" /><path d="M88 146h24l-12 12Z" fill="#ff8fd0" />
    <path d="M78 160l6 12 6-9M122 160l-6 12-6-9" fill=${CREAM} />
    <path d="M0 200Q50 168 100 184T200 172V200Z" fill="#262e86" />`,
  likely: html`
    <path d="M48 96L40 44L72 68L100 30L128 68L160 44L152 96Z" fill="#ffd84a" /><rect x="48" y="100" width="104" height="14" rx="5" fill=${INK} />
    <circle cx="40" cy="40" r="7" fill=${CREAM} /><circle cx="100" cy="26" r="7" fill=${CREAM} /><circle cx="160" cy="40" r="7" fill=${CREAM} />
    ${[[40, 200, 24], [100, 204, 0], [160, 200, -24]].map(([x, y, r], i) => html`<g transform=${`translate(${x} ${y}) rotate(${r})`}><rect x="-22" y="-34" width="44" height="60" rx="16" fill=${[CREAM, INK, CREAM][i]} /><rect x="-9" y="-74" width="18" height="60" rx="9" fill=${[CREAM, INK, CREAM][i]} /></g>`)}`,
  loop: html`
    <g fill="none" stroke-linecap="round"><path d="M150 134A64 64 0 1 1 158 82" stroke=${INK} stroke-width="16" /><path d="M124 116A34 34 0 1 1 127 88" stroke=${CREAM} stroke-width="14" /></g>
    <circle cx="96" cy="100" r="9" fill="#ff5f48" />${pawn(168, 142, "#ff5f48", 1.05)}
    <circle cx="162" cy="104" r="3.4" fill=${INK} /><circle cx="174" cy="104" r="3.4" fill=${INK} />`,
  dial: html`
    <path d="M14 146A86 86 0 0 1 186 146Z" fill=${CREAM} /><path d="M100 146L118 62A86 86 0 0 1 146 74Z" fill="#ffd84a" /><path d="M100 146L146 74A86 86 0 0 1 166 91Z" fill="#ff7461" /><path d="M100 146L166 91A86 86 0 0 1 179 112Z" fill="#ffd84a" />
    <path d="M94 146L142 60L108 150Z" fill=${INK} /><circle cx="100" cy="146" r="17" fill=${INK} /><circle cx="100" cy="146" r="6" fill="#9a78ff" /><rect x="14" y="146" width="172" height="12" rx="6" fill=${INK} />`,
  question: html`
    <g transform="rotate(-10 76 92)"><rect x="26" y="34" width="92" height="116" rx="14" fill=${CREAM} /><text x="72" y="122" text-anchor="middle" font-size="92" font-weight="800" fill=${INK}>?</text></g>
    <g transform="rotate(12 130 118)"><rect x="86" y="62" width="92" height="116" rx="14" fill=${INK} /><text x="132" y="150" text-anchor="middle" font-size="92" font-weight="800" fill="#ffd84a" transform="rotate(180 132 120)">?</text></g>`,
  fishbowl: html`
    <path d="M58 58H142C178 78 186 124 164 152C152 168 134 174 100 174S48 168 36 152C14 124 22 78 58 58Z" fill=${CREAM} opacity=".55" />
    <path d="M28 104Q64 92 100 104T172 104C176 124 174 140 164 152C152 168 134 174 100 174S48 168 36 152C26 140 24 124 28 104Z" fill="#1c6fc4" />
    ${[[62, 126, -18], [104, 146, 10], [142, 128, 24], [92, 112, -6]].map(([x, y, r]) => html`<g transform=${`translate(${x} ${y}) rotate(${r})`}><rect x="-20" y="-10" width="40" height="20" rx="3" fill=${CREAM} /><path d="M-12 -2H12M-12 4H4" stroke=${INK} stroke-width="3" /></g>`)}
    <rect x="50" y="48" width="100" height="14" rx="7" fill=${INK} /><g transform="rotate(16 128 34)"><rect x="104" y="20" width="46" height="24" rx="3" fill="#ffd84a" /><path d="M112 29H142M112 36H132" stroke=${INK} stroke-width="3" /></g>`,
  court: html`
    <path d="M112 100H176L166 178H122Z" fill="#ff5f48" />${[118, 129, 140, 151, 162].map((x, i) => html`<rect x=${x} y=${[62, 50, 66, 54, 70][i]} width="8" height="60" rx="2" fill="#ffd84a" transform=${`rotate(${(i - 2) * 5} ${x} 110)`} />`)}
    <path d="M112 100Q144 118 176 100L166 178H122Z" fill="#ff5f48" />
    <g transform="rotate(-38 74 90)"><rect x="66" y="84" width="16" height="104" rx="7" fill=${CREAM} /><rect x="38" y="46" width="72" height="46" rx="8" fill=${INK} /><rect x="30" y="40" width="14" height="58" rx="6" fill="#ffd84a" /><rect x="104" y="40" width="14" height="58" rx="6" fill="#ffd84a" /></g>
    <rect x="20" y="176" width="86" height="12" rx="6" fill=${INK} />`,
  mind: html`
    <path d="M18 34H108Q122 34 122 48V96Q122 110 108 110H58L30 134V110H18Q4 110 4 96V48Q4 34 18 34Z" fill=${CREAM} />
    <path d="M92 86H182Q196 86 196 100V148Q196 162 182 162H172V186L142 162H92Q78 162 78 148V100Q78 86 92 86Z" fill="#ffd84a" />
    <path d="M36 72H88M62 46V98" stroke="#1c8f6c" stroke-width="13" stroke-linecap="round" /><path d="M112 124H164" stroke="#e2374f" stroke-width="13" stroke-linecap="round" />`,
  missions: html`
    <rect x="18" y="58" width="164" height="112" rx="10" fill=${CREAM} /><path d="M18 68L100 128L182 68V68Q182 58 172 58H28Q18 58 18 68Z" fill="#fff" stroke=${INK} stroke-width="6" stroke-linejoin="round" />
    <rect x="18" y="58" width="164" height="112" rx="10" fill="none" stroke=${INK} stroke-width="6" />
    <circle cx="100" cy="122" r="22" fill="#e2374f" /><path d="M88 122H112M100 110V134" stroke=${CREAM} stroke-width="5" transform="rotate(45 100 122)" />
    <path d="M44 34H92V42Q92 58 76 58H66Q50 58 48 42ZM108 34H156L152 42Q150 58 134 58H124Q108 58 108 42Z" fill=${INK} /><path d="M40 34H160" stroke=${INK} stroke-width="7" stroke-linecap="round" />`,
  bet: html`
    <path d="M34 200V168Q18 158 20 130Q22 92 60 92Q96 92 96 128V136L106 152L94 156V172Q94 180 84 180H76V200Z" fill=${CREAM} /><circle cx="76" cy="126" r="5" fill=${INK} />
    <circle cx="98" cy="96" r="6" fill="#ffd84a" /><circle cx="110" cy="82" r="9" fill="#ffd84a" />
    <path d="M112 66Q92 62 96 44Q100 26 120 30Q130 12 150 20Q172 14 178 34Q196 42 188 60Q184 76 164 72Q152 84 138 74Q122 80 112 66Z" fill="#ffd84a" />
    <circle cx="124" cy="48" r="6" fill=${INK} /><circle cx="143" cy="48" r="6" fill=${INK} /><circle cx="162" cy="48" r="6" fill=${INK} />`,
  peas: html`
    <path d="M22 142C40 44 140 14 184 40C182 118 96 190 22 142Z" fill="#2f8f4e" /><path d="M42 138C60 72 128 40 168 50C158 104 98 158 42 138Z" fill="#bdf09a" />
    <circle cx="82" cy="112" r="29" fill="#4fb558" /><circle cx="130" cy="76" r="29" fill="#4fb558" />
    <g fill=${INK}><circle cx="75" cy="107" r="4" /><circle cx="93" cy="107" r="4" /><circle cx="121" cy="71" r="4" /><circle cx="139" cy="71" r="4" /></g>
    <path d="M77 119q7 7 14 0M124 85h12" fill="none" stroke=${INK} stroke-width="4.5" stroke-linecap="round" /><path d="M184 40q-4-20 8-30" fill="none" stroke="#2f8f4e" stroke-width="9" stroke-linecap="round" />`,
  date: html`
    <rect x="34" y="40" width="132" height="130" rx="16" fill=${CREAM} /><path d="M34 78V56Q34 40 50 40H150Q166 40 166 56V78Z" fill="#c7274f" />
    <rect x="62" y="26" width="12" height="30" rx="6" fill=${INK} /><rect x="126" y="26" width="12" height="30" rx="6" fill=${INK} />
    ${[0, 1, 2, 3].flatMap((x) => [0, 1, 2].map((y) => html`<circle cx=${58 + x * 28} cy=${98 + y * 25} r="6" fill="#dccbb4" />`))}
    <path d="M114 152C92 136 88 120 98 112C106 106 113 111 114 118C115 111 122 106 130 112C140 120 136 136 114 152Z" fill="#c7274f" />`,
  meld: html`
    <circle cx="72" cy="104" r="52" fill="#7a3fd0" /><circle cx="128" cy="104" r="52" fill="#ffd84a" /><path d="M100 60A52 52 0 0 1 100 148A52 52 0 0 1 100 60Z" fill=${CREAM} />
    <path d="M104 78L88 108H101L96 132L113 100H100Z" fill=${INK} /><g fill="none" stroke=${INK} stroke-width="6" stroke-linecap="round"><path d="M100 40V24M62 42L54 28M138 42L146 28" /></g>`,
  tall: html`
    <path d="M0 150Q25 136 50 150T100 150T150 150T200 150V200H0Z" fill="#1c6fc4" />
    <path d="M100 116C70 92 30 96 14 120C32 142 72 146 100 122L128 142V96Z" fill="#ff7461" transform="translate(30 -8)" /><circle cx="70" cy="106" r="6" fill=${INK} /><path d="M46 118q12 8 22 4" fill="none" stroke=${INK} stroke-width="4" stroke-linecap="round" />
    <path d="M178 18L176 60Q174 92 148 92" fill="none" stroke=${INK} stroke-width="5" stroke-linecap="round" /><path d="M20 62H150M34 48L18 62L34 76M136 48L152 62L136 76" fill="none" stroke=${CREAM} stroke-width="9" stroke-linecap="round" stroke-linejoin="round" />`,
  wheel: html`
    <g transform="translate(-6 0)">${pawn(50, 144, "#ff5f48", 1.15)}${pawn(92, 144, "#ff5f48", 1.15)}<path d="M71 78C58 68 57 58 63 54C67 51 71 54 71 58C71 54 75 51 79 54C85 58 84 68 71 78Z" fill="#c7274f" /></g>
    ${pawn(152, 146, INK, 1.1)}<circle cx="146" cy="106" r="3.5" fill="#f3dc4b" /><circle cx="158" cy="106" r="3.5" fill="#f3dc4b" />
    <rect x="164" y="74" width="16" height="58" rx="4" fill=${CREAM} /><path d="M172 30C184 48 184 66 172 68C160 66 160 48 172 30Z" fill="#ff7a3c" />`,
  duel: html`
    <path d="M10 46H84V22L128 62L84 102V78H10Z" fill="#ff8fd0" /><path d="M190 122H116V98L72 138L116 178V154H190Z" fill="#2b5bd8" />
    <g font-size="24" font-weight="800" text-anchor="middle"><text x="54" y="70" fill=${INK}>AB</text><text x="148" y="146" fill=${CREAM}>AB</text></g>`,
  dead: html`
    <circle cx="146" cy="52" r="30" fill="#ffe9a8" /><path d="M0 164Q50 144 100 158T200 152V200H0Z" fill="#5c1027" />
    <path d="M46 174V86Q46 40 92 40T138 86V174Z" fill=${CREAM} /><text x="92" y="136" text-anchor="middle" font-size="84" font-weight="800" fill=${INK}>?</text>
    <path d="M128 40q4-22 24-20q12 2 14 12l14 4l-14 4q-2 18-22 20l-18 10l4-16Z" fill=${INK} /><circle cx="156" cy="31" r="3" fill="#ffd84a" />
    <rect x="156" y="136" width="18" height="38" rx="4" fill="#ffd84a" /><path d="M165 106c9 12 9 24 0 26c-9-2-9-14 0-26Z" fill="#ff7a3c" />`,
  auction: html`
    ${[[42, 116, -12, "#fff3dc", 5], [100, 84, 0, "#ffd84a", 7], [158, 52, 12, "#ff5f48", 9]].map(([x, y, r, c, n]) => html`
      <g transform=${`translate(${x} ${y}) rotate(${r})`}><rect x="-7" y="22" width="14" height="116" rx="7" fill=${INK} /><circle r="33" fill=${c} /><text y="15" text-anchor="middle" font-size="44" font-weight="800" fill=${INK}>${n}</text></g>`)}`,
  fibs: html`
    <circle cx="70" cy="108" r="54" fill=${CREAM} /><path d="M22 84Q34 46 74 48Q112 50 120 82Q70 64 22 84Z" fill=${INK} />
    <path d="M96 100L182 86Q194 85 194 97T182 110L96 122Z" fill="#ff7461" /><circle cx="62" cy="102" r="7" fill=${INK} /><circle cx="90" cy="98" r="7" fill=${INK} />
    <path d="M52 134q20 14 40 0" fill="none" stroke=${INK} stroke-width="7" stroke-linecap="round" /><path d="M186 84q-6-20 10-26q6 18-10 26Z" fill="#1c8f6c" />`,
  ballpark: html`
    <path d="M56 54H144V66Q168 78 168 104V158Q168 178 148 178H52Q32 178 32 158V104Q32 78 56 66Z" fill=${CREAM} /><rect x="50" y="34" width="100" height="22" rx="8" fill=${INK} />
    ${[[54, 158], [80, 160], [106, 160], [132, 160], [150, 142], [64, 136], [92, 138], [120, 138], [50, 114], [78, 114], [106, 116], [134, 116], [152, 104]].map(([x, y], i) => html`<circle cx=${x} cy=${y} r="13" fill=${["#ff5f48", "#ffd84a", "#3db9f5", "#7fd35c", "#ff6fb1"][i % 5]} />`)}
    <path d="M48 88Q50 78 62 74" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" />`,
  inside: html`
    <rect x="42" y="18" width="116" height="164" rx="22" fill="#ffd84a" /><path d="M100 46A34 34 0 0 1 118 109L130 158H70L82 109A34 34 0 0 1 100 46Z" fill=${INK} />
    <path d="M70 82Q100 56 130 82Q100 108 70 82Z" fill=${CREAM} /><circle cx="102" cy="82" r="11" fill="#ff5f48" /><circle cx="102" cy="82" r="5" fill=${INK} />`,
  same: html`
    <path d="M0 148Q60 128 110 146T200 140V200H0Z" fill="#6fbf86" />
    ${sheep(66, 78, CREAM, INK, 0.82)}${sheep(152, 86, CREAM, INK, 0.82)}${sheep(158, 152, CREAM, INK, 0.95)}${sheep(72, 146, INK, CREAM, 1.1)}`,
  artist: html`
    <rect x="26" y="26" width="148" height="122" rx="8" fill=${CREAM} /><path d="M52 200L78 148M148 200L122 148" stroke=${INK} stroke-width="11" stroke-linecap="round" />
    <g fill="none" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"><path d="M50 104Q50 62 82 58" stroke="#e8432f" /><path d="M82 58L76 42L94 54H112L126 40L124 60" stroke="#1787d4" /><path d="M124 60Q148 72 142 108" stroke="#1f9d57" /><path d="M142 108Q100 138 50 104" stroke="#8b4fe0" /></g>
    <circle cx="82" cy="84" r="6" fill=${INK} /><circle cx="112" cy="84" r="6" fill=${INK} />
    <g transform="translate(142 108) rotate(-38)"><path d="M0 0L14-11H76Q84-11 84-3V3Q84 11 76 11H14Z" fill="#ffd84a" stroke=${INK} stroke-width="5" stroke-linejoin="round" /><path d="M0 0L9-7V7Z" fill=${INK} /></g>`,
  telephone: html`
    <path d="M62 78C96 128 128 168 118 120S126 66 146 116" fill="none" stroke=${INK} stroke-width="6" stroke-linecap="round" />
    <g transform="rotate(-24 44 66)"><rect x="12" y="34" width="60" height="70" rx="8" fill=${CREAM} /><path d="M12 56H72M12 82H72" stroke=${INK} stroke-width="4" /><rect x="12" y="60" width="60" height="18" fill="#ff5f48" /><ellipse cx="42" cy="34" rx="30" ry="9" fill=${INK} /></g>
    <g transform="rotate(18 158 134)"><rect x="126" y="100" width="60" height="70" rx="8" fill=${CREAM} /><path d="M126 122H186M126 148H186" stroke=${INK} stroke-width="4" /><rect x="126" y="126" width="60" height="18" fill="#ffd84a" /><ellipse cx="156" cy="170" rx="30" ry="9" fill=${INK} /></g>
    <path d="M108 22Q134 14 140 34Q142 48 122 54V64" fill="none" stroke=${INK} stroke-width="10" stroke-linecap="round" /><circle cx="122" cy="82" r="6.5" fill=${INK} />`,
  defuse: html`
    <path d="M126 62Q150 20 178 40" fill="none" stroke="#c9a36a" stroke-width="8" stroke-linecap="round" /><path d="M180 12l5 16 16-6-9 15 14 9-17 3 2 17-13-11-11 13-1-17-17-1 14-10-9-14 16 4Z" fill="#ffb52e" />
    <circle cx="90" cy="118" r="70" fill=${INK} /><path d="M108 44L138 60L126 82L96 66Z" fill=${INK} stroke="#3b3f46" stroke-width="4" /><path d="M42 98Q50 72 74 66" fill="none" stroke="#6b5f78" stroke-width="9" stroke-linecap="round" />
    <rect x="46" y="106" width="88" height="42" rx="8" fill="#ff4d4d" /><text x="90" y="138" text-anchor="middle" font-size="32" font-weight="800" fill=${CREAM}>0:07</text>
    <g fill="none" stroke-width="7" stroke-linecap="round"><path d="M56 148Q52 176 74 172" stroke="#3d8bff" /><path d="M90 148V170" stroke="#ffd23f" /><path d="M124 148Q130 176 106 172" stroke="#35c98a" /></g>`,
  murder: html`
    <circle cx="84" cy="84" r="62" fill="#ffe9a8" /><path d="M126 126L176 178" stroke=${INK} stroke-width="22" stroke-linecap="round" /><circle cx="84" cy="84" r="58" fill=${CREAM} stroke=${INK} stroke-width="13" />
    <path d="M64 58H104Q106 92 84 94Q62 92 64 58ZM84 94V116M70 118H98" fill="none" stroke=${INK} stroke-width="7" stroke-linecap="round" stroke-linejoin="round" /><path d="M66 70H102Q100 90 84 91Q68 90 66 70Z" fill="#c7274f" />
    <path d="M152 34C168 56 168 76 152 78C136 76 136 56 152 34Z" fill="#ff5f7a" /><path d="M36 152C46 166 46 180 36 181C26 180 26 166 36 152Z" fill="#ff5f7a" />`,
  cards: html`
    ${ace(-30, CREAM, "M0 24C-26 6-30-10-20-19C-11-26-2-20 0-12C2-20 11-26 20-19C30-10 26 6 0 24Z", "#e2374f")}
    ${ace(-4, "#ffd84a", "M0-26L20 0L0 26L-20 0Z", "#e2374f")}
    ${ace(22, CREAM, "M0-26C24-6 30 6 20 14C12 20 4 16 3 11L8 26H-8L-3 11C-4 16-12 20-20 14C-30 6-24-6 0-26Z", INK)}`,
  cold: html`
    <path d="M20 58H78L92 74H180Q188 74 188 82V166Q188 176 178 176H22Q12 176 12 166V66Q12 58 20 58Z" fill="#c99b5f" />
    <g transform="rotate(-7 70 84)"><rect x="34" y="34" width="66" height="78" rx="4" fill=${CREAM} /><rect x="41" y="41" width="52" height="48" fill="#8fcbe8" /><circle cx="67" cy="62" r="11" fill=${INK} /><path d="M48 89Q50 74 67 74T86 89Z" fill=${INK} /></g>
    <g transform="rotate(9 136 82)"><rect x="108" y="40" width="56" height="74" rx="4" fill=${CREAM} /><path d="M118 56H154M118 68H154M118 80H142" stroke=${INK} stroke-width="5" stroke-linecap="round" /></g>
    <path d="M8 98H192L182 168Q181 178 170 178H30Q19 178 18 168Z" fill="#e8bd80" /><path d="M66 70Q100 40 136 74" fill="none" stroke="#e2374f" stroke-width="5" /><circle cx="66" cy="70" r="6" fill="#e2374f" /><circle cx="136" cy="74" r="6" fill="#e2374f" />
    <g transform="rotate(-8 100 140)"><rect x="52" y="122" width="96" height="34" rx="5" fill="none" stroke="#c7274f" stroke-width="6" /><text x="100" y="149" text-anchor="middle" font-size="30" font-weight="800" fill="#c7274f">???</text></g>`,
  alibi: html`
    <path d="M6 40Q6 26 20 26H84Q98 26 98 40V74Q98 88 84 88H64L46 108V88H20Q6 88 6 74Z" fill=${CREAM} /><path d="M102 40Q102 26 116 26H180Q194 26 194 40V74Q194 88 180 88H154V108L136 88H116Q102 88 102 74Z" fill="#ffd84a" />
    <path d="M30 58L46 72L74 42" fill="none" stroke="#1c8f6c" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" /><path d="M132 42L164 72M164 42L132 72" stroke="#c7274f" stroke-width="11" stroke-linecap="round" />
    ${pawn(52, 164, INK, 1.25)}${pawn(148, 164, INK, 1.25)}<path d="M78 166H122" stroke=${CREAM} stroke-width="6" stroke-dasharray="9 8" /><circle cx="78" cy="166" r="9" fill="none" stroke=${CREAM} stroke-width="6" /><circle cx="122" cy="166" r="9" fill="none" stroke=${CREAM} stroke-width="6" />`,
  interrogation: html`
    <path d="M100 58L176 200H24Z" fill="#ffe27a" /><path d="M100 -4V28" stroke=${INK} stroke-width="7" /><path d="M64 60Q66 26 100 26T136 60Z" fill=${INK} /><circle cx="100" cy="62" r="11" fill=${CREAM} />
    ${pawn(100, 146, "#c7274f", 1.35)}<rect x="22" y="164" width="156" height="16" rx="6" fill=${INK} /><path d="M40 180V200M160 180V200" stroke=${INK} stroke-width="11" />
    <circle cx="92" cy="100" r="4" fill=${INK} /><circle cx="109" cy="100" r="4" fill=${INK} /><path d="M126 84q9 8 0 14q-9-6 0-14Z" fill="#3db9f5" />`,
  mole: html`
    <path d="M0 146Q50 126 100 140T200 134V200H0Z" fill="#5b3824" />
    <path d="M44 158C40 92 62 52 100 52S160 92 156 158Z" fill=${INK} /><path d="M62 92Q64 82 78 82H122Q136 82 138 92V104Q138 116 124 116Q108 116 103 104H97Q92 116 76 116Q62 116 62 104Z" fill="#ffd84a" /><path d="M71 98H89M111 98H129" stroke=${INK} stroke-width="6" stroke-linecap="round" />
    <ellipse cx="100" cy="126" rx="15" ry="11" fill="#ff8fa8" /><path d="M88 142H112V152Q100 158 88 152Z" fill=${CREAM} /><path d="M100 143V154" stroke=${INK} stroke-width="3" />
    <path d="M28 148q14-16 32-2l-4 18H30ZM172 148q-14-16-32-2l4 18H170Z" fill="#ff8fa8" /><path d="M56 58Q58 22 100 22T144 58Z" fill="#ffc531" /><rect x="46" y="54" width="108" height="11" rx="5" fill="#ffc531" /><circle cx="100" cy="42" r="11" fill=${CREAM} />
    <path d="M0 170Q34 152 66 166T134 164T200 160V200H0Z" fill="#3f2618" />`,
  agenda: html`
    <rect x="34" y="26" width="132" height="152" rx="12" fill=${CREAM} stroke=${INK} stroke-width="6" /><rect x="70" y="14" width="60" height="24" rx="8" fill=${INK} />
    ${[[66, "#1c8f6c"], [96, "#1c8f6c"]].map(([y, c]) => html`<path d=${`M52 ${y}l7 7l13-14`} fill="none" stroke=${c} stroke-width="7" stroke-linecap="round" stroke-linejoin="round" /><path d=${`M86 ${y + 1}H146`} stroke=${INK} stroke-width="7" stroke-linecap="round" />`)}
    <g transform="rotate(-7 100 138)"><rect x="42" y="114" width="122" height="48" rx="8" fill="#ff5f48" /><path d="M70 150C62 150 58 138 66 134C66 124 80 122 84 130H112Q118 130 120 124L124 116L132 122L130 142Q128 150 118 150V156H110V150H84V156H76V150Z" fill=${CREAM} /><circle cx="125" cy="127" r="2.6" fill=${INK} /></g>`,
  double: html`
    <circle cx="150" cy="44" r="22" fill="#ffe9a8" /><path d="M0 158H200V200H0Z" fill="#c7274f" /><path d="M0 158H200V168H0Z" fill="#8e1f3d" />
    ${pawn(46, 128, CREAM, 1.3)}${pawn(154, 128, CREAM, 1.3)}<path d="M24 72H68L62 54Q46 44 30 54ZM14 72H78V80H14Z" fill=${INK} /><path d="M132 72H176L170 54Q154 44 138 54ZM122 72H186V80H122Z" fill=${INK} />
    <path d="M32 84H60V92Q52 98 47 90H45Q40 98 32 92ZM140 84H168V92Q160 98 155 90H153Q148 98 140 92Z" fill=${INK} />
    <rect x="95" y="116" width="10" height="44" rx="3" fill=${CREAM} /><path d="M100 84C109 97 109 110 100 112C91 110 91 97 100 84Z" fill="#ffb52e" /><path d="M66 176h24M110 176h24" stroke=${CREAM} stroke-width="6" stroke-linecap="round" />`,
  quiet: html`
    ${[[50, 108, -14, 12], [100, 92, 0, 47], [150, 108, 14, 86]].map(([x, y, r, n]) => slab(x, y, r, CREAM, html`<text y="15" text-anchor="middle" font-size="42" font-weight="800" fill=${INK}>${n}</text>`))}
    <path d="M78 172Q100 160 122 172Q100 186 78 172Z" fill="#ff8b97" /><rect x="92" y="136" width="17" height="50" rx="8.5" fill="#ffd84a" stroke=${INK} stroke-width="5" />`,
  regift: html`
    <rect x="42" y="84" width="116" height="90" rx="8" fill="#e2374f" /><rect x="34" y="66" width="132" height="30" rx="8" fill="#c7274f" /><rect x="90" y="66" width="20" height="108" fill="#ffd84a" />
    <path d="M100 66C70 66 54 48 66 36C80 26 96 44 100 66C104 44 120 26 134 36C146 48 130 66 100 66Z" fill="none" stroke="#ffd84a" stroke-width="11" stroke-linejoin="round" />
    <path d="M20 118A84 84 0 0 0 60 188" fill="none" stroke=${INK} stroke-width="8" stroke-linecap="round" /><path d="M62 170L64 192L42 190" fill="none" stroke=${INK} stroke-width="8" stroke-linecap="round" stroke-linejoin="round" /><path d="M180 92A84 84 0 0 0 150 20" fill="none" stroke=${INK} stroke-width="8" stroke-linecap="round" /><path d="M150 40L146 16L170 18" fill="none" stroke=${INK} stroke-width="8" stroke-linecap="round" stroke-linejoin="round" />`,
  plate: html`
    <ellipse cx="100" cy="128" rx="88" ry="42" fill=${INK} opacity=".18" /><ellipse cx="100" cy="118" rx="88" ry="42" fill=${CREAM} /><ellipse cx="100" cy="114" rx="60" ry="26" fill="#ecdcbc" />
    <path d="M30 112A34 34 0 0 1 98 112Z" fill="#ffb52e" stroke=${INK} stroke-width="5" stroke-linejoin="round" /><path d="M36 92q8-12 14-4q8-12 15-3q9-10 15 3q8-4 12 6" fill="none" stroke="#1c8f6c" stroke-width="9" stroke-linecap="round" />
    <path d="M104 118L170 100L140 50Z" fill="#ffd84a" stroke=${INK} stroke-width="5" stroke-linejoin="round" /><path d="M136 46L176 100" stroke="#c2703a" stroke-width="13" stroke-linecap="round" /><circle cx="138" cy="84" r="8" fill="#e2374f" /><circle cx="126" cy="104" r="6" fill="#e2374f" /><circle cx="152" cy="94" r="6" fill="#e2374f" />
    <path d="M52 176h96M126 160l24 16l-24 16" fill="none" stroke=${INK} stroke-width="8" stroke-linecap="round" stroke-linejoin="round" />`,
  last: html`
    ${slab(54, 116, -24, "#ffd23f", html`<path d="M0-26L24 18H-24Z" fill=${INK} />`)}${slab(146, 116, 24, "#5aa9ff", html`<path d="M0-28L8-9L28-8L12 5L18 25L0 14L-18 25L-12 5L-28-8L-8-9Z" fill=${INK} />`)}
    ${slab(100, 98, 0, CREAM, html`<text y="16" text-anchor="middle" font-size="46" font-weight="800" fill="#e23b4e">+2</text>`)}<path d="M100 14V32M60 22L68 38M140 22L132 38" stroke="#ffd84a" stroke-width="8" stroke-linecap="round" />`,
  bag: html`
    <path d="M52 92C24 122 22 182 60 184H140C178 182 176 122 148 92Z" fill="#c2703a" /><path d="M46 84Q100 108 154 84L148 100Q100 122 52 100Z" fill="#8a4a22" />
    <path d="M62 88L56 34L82 52Q100 46 118 52L144 34L138 88Q100 106 62 88Z" fill=${INK} /><ellipse cx="82" cy="72" rx="8" ry="9" fill="#ffd84a" /><ellipse cx="118" cy="72" rx="8" ry="9" fill="#ffd84a" /><circle cx="84" cy="73" r="3.4" fill=${INK} /><circle cx="116" cy="73" r="3.4" fill=${INK} /><path d="M95 84h10l-5 6Z" fill="#ff8fa8" />
    <text x="100" y="164" text-anchor="middle" font-size="46" font-weight="800" fill=${CREAM}>?</text>`,
  dice: html`
    <path d="M40 24H124L112 106Q82 118 52 106Z" fill="#8a4a22" /><ellipse cx="82" cy="24" rx="42" ry="10" fill="#c2703a" /><path d="M45 58Q82 70 119 58" fill="none" stroke="#ffd84a" stroke-width="8" />
    ${cube(56, 146, -14, 5, CREAM, INK)}${cube(118, 154, 9, 6, "#ffd84a", INK)}${cube(160, 98, 24, 2, "#ff5f48", CREAM)}`,
  faces: html`
    <g transform="rotate(-10 72 100)"><path d="M26 52Q72 28 118 52Q124 128 72 160Q20 128 26 52Z" fill="#ffc531" stroke=${INK} stroke-width="6" stroke-linejoin="round" /><path d="M42 88q12-14 24 0M78 88q12-14 24 0M50 118q22 24 44 0" fill="none" stroke=${INK} stroke-width="8" stroke-linecap="round" /></g>
    <g transform="rotate(12 134 112)"><path d="M88 66Q134 42 180 66Q186 142 134 174Q82 142 88 66Z" fill=${CREAM} stroke=${INK} stroke-width="6" stroke-linejoin="round" /><path d="M104 96l24 8M164 96l-24 8M114 142q20-20 40 0" fill="none" stroke=${INK} stroke-width="8" stroke-linecap="round" /><circle cx="118" cy="112" r="6" fill=${INK} /><circle cx="150" cy="112" r="6" fill=${INK} /></g>`,
  blind: html`
    <path d="M36 92L100 68L164 92V158L100 184L36 158Z" fill="#c2703a" /><path d="M100 116V184L164 158V92Z" fill="#8a4a22" /><path d="M36 92L100 116L164 92L100 68Z" fill="#e0a06a" /><path d="M60 82L124 107V130" fill="none" stroke="#ffd84a" stroke-width="12" stroke-linejoin="round" />
    <text x="68" y="154" text-anchor="middle" font-size="40" font-weight="800" fill=${CREAM}>?</text>
    <g transform="rotate(24 146 44)"><rect x="118" y="26" width="58" height="30" rx="7" fill=${INK} /><rect x="142" y="56" width="11" height="48" rx="5" fill=${INK} /><rect x="112" y="22" width="11" height="38" rx="5" fill="#ffd84a" /><rect x="171" y="22" width="11" height="38" rx="5" fill="#ffd84a" /></g>`,
  market: html`
    <path d="M28 44H172L186 90H14Z" fill=${CREAM} /><path d="M57 44H86L82 90H42ZM114 44H143L158 90H118Z" fill="#d63a2f" /><path d="M14 90a14 14 0 0 0 28 0a14 14 0 0 0 38 0a14 14 0 0 0 38 0a14 14 0 0 0 40 0a14 14 0 0 0 28 0" fill=${INK} opacity=".22" />
    <rect x="26" y="134" width="148" height="46" rx="8" fill="#8a4a22" /><path d="M26 156H174" stroke="#c2703a" stroke-width="6" /><circle cx="54" cy="124" r="17" fill="#e2374f" /><circle cx="86" cy="124" r="17" fill="#7fb53a" /><circle cx="118" cy="124" r="17" fill="#ff8a3d" /><circle cx="148" cy="124" r="17" fill="#8b4fe0" />`,
  pig: html`
    <path d="M44 78L38 34L82 50ZM156 78L162 34L118 50Z" fill="#e2708f" /><circle cx="100" cy="106" r="66" fill="#ff8fa8" /><circle cx="76" cy="88" r="7" fill=${INK} /><circle cx="124" cy="88" r="7" fill=${INK} />
    <ellipse cx="100" cy="118" rx="30" ry="22" fill="#e2708f" /><ellipse cx="90" cy="118" rx="5" ry="8" fill=${INK} /><ellipse cx="110" cy="118" rx="5" ry="8" fill=${INK} /><path d="M106 122L150 186" stroke=${INK} stroke-width="30" stroke-linecap="round" /><path d="M106 122L150 186" stroke="#ffd2ae" stroke-width="19" stroke-linecap="round" />`,
  stop: html`
    <path d="M66 22H134L178 66V134L134 178H66L22 134V66Z" fill=${CREAM} /><path d="M72 36H128L164 72V128L128 164H72L36 128V72Z" fill="#a81f2b" />
    <text x="100" y="134" text-anchor="middle" font-size="96" font-weight="800" fill=${CREAM}>S</text><g transform="rotate(38 158 158)"><rect x="150" y="112" width="18" height="66" fill="#ffd84a" /><path d="M150 178H168L159 198Z" fill=${INK} /><rect x="150" y="102" width="18" height="13" fill="#ff8fa8" /></g>`,
  bingo: html`
    <rect x="22" y="40" width="112" height="136" rx="12" fill=${CREAM} transform="rotate(-7 78 108)" /><g transform="rotate(-7 78 108)">${[0, 1, 2, 3].flatMap((y) => [0, 1, 2].map((x) => html`<rect x=${34 + x * 32} y=${54 + y * 29} width="25" height="22" rx="5" fill=${x + y === 2 || (x === 0 && y === 3) ? "#e2374f" : "#e3d4b8"} />`))}</g>
    <circle cx="144" cy="132" r="42" fill="#ffd84a" stroke=${INK} stroke-width="6" /><circle cx="144" cy="132" r="25" fill=${CREAM} /><text x="144" y="144" text-anchor="middle" font-size="32" font-weight="800" fill=${INK}>42</text>`,
  field: html`
    ${[0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => (x === 1 && y === 1 ? null : html`<rect x=${22 + x * 54} y=${28 + y * 50} width="48" height="42" rx="9" fill=${["#ff8fd0", CREAM, "#6cc8ff", CREAM, "", "#ff8fd0", "#6cc8ff", CREAM, "#ff8fd0"][y * 3 + x]} />`)))}
    <path d="M100 46V152M47 99H153M63 62L137 136M137 62L63 136" stroke=${INK} stroke-width="11" stroke-linecap="round" /><circle cx="100" cy="99" r="37" fill=${INK} /><circle cx="88" cy="86" r="9" fill=${CREAM} />`,
  echo: html`
    <path d="M18 34H92V86H52L36 106V86H18Z" fill="#6cc8ff" stroke="#6cc8ff" stroke-width="10" stroke-linejoin="round" /><path d="M182 34H108V86H148L164 106V86H182Z" fill="#6cc8ff" stroke="#6cc8ff" stroke-width="10" stroke-linejoin="round" />
    <path d="M36 42L76 80M76 42L36 80M124 42L164 80M164 42L124 80" stroke=${INK} stroke-width="11" stroke-linecap="round" />
    <path d="M52 124H148V174H112L100 192L88 174H52Z" fill="#ffd84a" stroke="#ffd84a" stroke-width="10" stroke-linejoin="round" /><path d="M78 148L94 164L124 134" fill="none" stroke=${INK} stroke-width="12" stroke-linecap="round" stroke-linejoin="round" />`,
  mime: html`
    <path d="M40 186C40 146 66 132 100 132S160 146 160 186Z" fill=${CREAM} /><path d="M46 158H154M42 174H158" stroke=${INK} stroke-width="9" /><circle cx="100" cy="86" r="50" fill=${CREAM} stroke=${INK} stroke-width="5" />
    <path d="M52 66Q60 20 108 24Q156 28 148 66Q100 48 52 66Z" fill="#e2374f" /><path d="M100 26V14" stroke="#e2374f" stroke-width="8" stroke-linecap="round" />
    <path d="M80 72V96M120 72V96" stroke=${INK} stroke-width="5" stroke-linecap="round" /><circle cx="80" cy="84" r="7" fill=${INK} /><circle cx="120" cy="84" r="7" fill=${INK} /><path d="M86 110Q100 122 114 110" fill="none" stroke="#e2374f" stroke-width="7" stroke-linecap="round" />
    <g fill=${CREAM} stroke=${INK} stroke-width="5" stroke-linejoin="round"><path d="M12 132V96a6 6 0 0 1 11 0V84a6 6 0 0 1 11 0V96a6 6 0 0 1 11 0V132Q28 146 12 132Z" /><path d="M188 132V96a6 6 0 0 0-11 0V84a6 6 0 0 0-11 0V96a6 6 0 0 0-11 0V132Q172 146 188 132Z" /></g>`,
  laugh: html`
    <circle cx="100" cy="106" r="70" fill="#ffd84a" stroke=${INK} stroke-width="6" /><path d="M58 92Q70 74 84 92M116 92Q130 74 142 92" fill="none" stroke=${INK} stroke-width="8" stroke-linecap="round" />
    <path d="M56 112H144Q142 160 100 160T56 112Z" fill=${INK} stroke=${INK} stroke-width="5" stroke-linejoin="round" /><path d="M66 115H134V123Q134 128 128 128H72Q66 128 66 123Z" fill=${CREAM} /><path d="M76 150Q100 128 124 150Q114 158 100 158T76 150Z" fill="#ff5f48" />
    <path d="M44 98Q24 122 34 134T56 122Q58 110 44 98ZM156 98Q176 122 166 134T144 122Q142 110 156 98Z" fill="#6cc8ff" stroke=${INK} stroke-width="4" /><path d="M28 34L44 50M100 8V26M172 34L156 50" stroke="#ff9cc4" stroke-width="9" stroke-linecap="round" />`,
  hands: html`
    <g transform="translate(44 122) scale(0.86) rotate(-8)" fill=${CREAM} stroke=${INK} stroke-width="5" stroke-linejoin="round"><path d="M-24 70V20L-40 2a8 8 0 0 1 12-11L-22-3V-44a8 8 0 0 1 16 0V-56a8 8 0 0 1 16 0V-44a8 8 0 0 1 16 0V-26a7 7 0 0 1 14 0V18Q24 34 24 44V70Z" /><path d="M-6-44V-12M10-46V-12M26-30V-10" fill="none" stroke-linecap="round" /></g><g transform="translate(158 122) scale(0.86) rotate(8)" fill=${CREAM} stroke=${INK} stroke-width="5" stroke-linejoin="round"><path d="M-24 70V20L-40 2a8 8 0 0 1 12-11L-22-3V-44a8 8 0 0 1 16 0V-56a8 8 0 0 1 16 0V-44a8 8 0 0 1 16 0V-26a7 7 0 0 1 14 0V18Q24 34 24 44V70Z" /><path d="M-6-44V-12M10-46V-12M26-30V-10" fill="none" stroke-linecap="round" /></g><g transform="translate(100 108) scale(1.12) rotate(0)" fill=${"#ff5f48"} stroke=${INK} stroke-width="5" stroke-linejoin="round"><path d="M-24 70V20L-40 2a8 8 0 0 1 12-11L-22-3V-44a8 8 0 0 1 16 0V-56a8 8 0 0 1 16 0V-44a8 8 0 0 1 16 0V-26a7 7 0 0 1 14 0V18Q24 34 24 44V70Z" /><path d="M-6-44V-12M10-46V-12M26-30V-10" fill="none" stroke-linecap="round" /></g>
    <path d="M90 118Q90 106 101 106T112 117Q112 125 101 130V138" fill="none" stroke=${CREAM} stroke-width="7" stroke-linecap="round" /><circle cx="101" cy="151" r="5" fill=${CREAM} />`,
  gallery: html`
    <path d="M60 44L100 14L140 44" fill="none" stroke=${INK} stroke-width="6" stroke-linejoin="round" /><circle cx="100" cy="14" r="7" fill=${INK} /><rect x="22" y="42" width="156" height="118" rx="6" fill="#ffc531" stroke=${INK} stroke-width="5" /><rect x="38" y="58" width="124" height="86" fill=${CREAM} stroke=${INK} stroke-width="4" />
    <g fill="none" stroke=${INK} stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M66 128V108Q64 90 84 90H112Q124 90 122 108V128M80 110V128M108 110V128" /><circle cx="134" cy="84" r="13" /><path d="M126 72L122 64M142 72L148 64M66 98Q52 96 54 112" /></g>
    <circle cx="131" cy="82" r="2.6" fill=${INK} /><circle cx="140" cy="82" r="2.6" fill=${INK} /><circle cx="56" cy="74" r="8" fill="#ff5f48" /><path d="M44 137H156" stroke="#7fd35c" stroke-width="7" stroke-linecap="round" /><rect x="72" y="170" width="56" height="18" rx="4" fill=${CREAM} stroke=${INK} stroke-width="4" /><path d="M82 179H118" stroke=${INK} stroke-width="4" stroke-linecap="round" />`,
  twist: html`
    <path d="M18 26H122V84H62L40 106V84H18Z" fill=${CREAM} stroke=${INK} stroke-width="5" stroke-linejoin="round" /><path d="M36 46H104M36 64H84" stroke=${INK} stroke-width="7" stroke-linecap="round" />
    <path d="M78 116H182V174H160V194L138 174H78Z" fill="#ff5f48" stroke=${INK} stroke-width="5" stroke-linejoin="round" /><path d="M104 134L118 156M118 134L104 156M142 134L156 156M156 134L142 156" stroke=${CREAM} stroke-width="7" stroke-linecap="round" />
    <path d="M142 38Q178 46 168 88" fill="none" stroke="#ffd84a" stroke-width="10" stroke-linecap="round" /><path d="M150 82L166 102L184 86" fill="none" stroke="#ffd84a" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" /><path d="M58 122Q26 136 44 170" fill="none" stroke="#ffd84a" stroke-width="10" stroke-linecap="round" />`,
  half: html`
    <path d="M100 22A78 78 0 0 0 100 178Z" fill="#7fe08a" stroke=${INK} stroke-width="5" stroke-linejoin="round" transform="translate(-6 0)" /><path d="M100 22A78 78 0 0 1 100 178Z" fill=${CREAM} stroke=${INK} stroke-width="5" stroke-linejoin="round" transform="translate(6 8)" />
    <path d="M36 100L54 120L80 82" fill="none" stroke=${INK} stroke-width="12" stroke-linecap="round" stroke-linejoin="round" /><path d="M126 90L158 122M158 90L126 122" stroke="#e2374f" stroke-width="12" stroke-linecap="round" />`,
  pitch: html`
    <path d="M0 40H200M0 80H200M0 120H200M0 160H200M40 0V200M80 0V200M120 0V200M160 0V200" stroke="#5b87d6" stroke-width="2" />
    <path d="M100 26C66 26 50 50 50 74C50 98 72 106 76 130H124C128 106 150 98 150 74C150 50 134 26 100 26Z" fill="#ffd84a" stroke=${CREAM} stroke-width="6" stroke-linejoin="round" /><path d="M84 128L76 84L100 98L124 84L116 128" fill="none" stroke=${INK} stroke-width="5" stroke-linejoin="round" />
    <path d="M78 138H122V154H78Z" fill=${CREAM} /><path d="M84 160V178H64M116 160V178H136" fill="none" stroke=${CREAM} stroke-width="8" stroke-linecap="round" stroke-linejoin="round" /><path d="M50 74H28V52M150 74H172V96" fill="none" stroke=${CREAM} stroke-width="8" stroke-linecap="round" stroke-linejoin="round" /><circle cx="28" cy="44" r="10" fill="#ff5f48" /><circle cx="172" cy="106" r="10" fill="#7fd35c" />`,
  campfire: html`
    <circle cx="100" cy="116" r="76" fill="#87406f" /><path d="M100 26C112 60 152 76 146 124C142 156 122 168 100 168S58 156 54 124C50 98 72 90 74 64C88 72 92 84 92 92C102 76 106 52 100 26Z" fill="#ff7a3c" />
    <path d="M102 82C108 102 128 112 124 138C121 156 112 164 100 164S78 156 76 138C74 122 88 118 90 104C96 108 98 112 98 118C104 108 105 96 102 82Z" fill="#ffd84a" />
    <g stroke-linecap="round" stroke-width="15"><path d="M46 182L154 158" stroke="#3a1a2c" /><path d="M46 158L154 182" stroke=${INK} /></g>
    <g fill="#ffd84a"><circle cx="42" cy="60" r="4" /><circle cx="160" cy="48" r="5" /><circle cx="140" cy="24" r="3" /><circle cx="60" cy="30" r="3" /></g>`,
};

export const Art = ({ id }) => html`<svg class="art" viewBox="0 0 200 200" aria-hidden="true" font-family="Bricolage, sans-serif">${ART[id]}</svg>`;
// `pop` is the accent on dark screens, for boxes too deep in colour to stand out there.
export const themeStyle = (id) => `--g:${THEMES[id].bg};--g-ink:${THEMES[id].ink};--p:${THEMES[id].pop ?? THEMES[id].bg}`;

export const Logo = () => html`<svg class="logo" viewBox="0 0 64 64" aria-hidden="true">
  <rect x="24" y="5" width="34" height="34" rx="8" fill="#ffc531" transform="rotate(15 41 22)" /><rect x="6" y="22" width="36" height="36" rx="8" fill="#ff5f48" />
  <g fill=${INK}><circle cx="15" cy="31" r="3.6" /><circle cx="33" cy="31" r="3.6" /><circle cx="24" cy="40" r="3.6" /><circle cx="15" cy="49" r="3.6" /><circle cx="33" cy="49" r="3.6" /><circle cx="44" cy="15" r="3" /><circle cx="51" cy="28" r="3" /></g></svg>`;
