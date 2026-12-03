/**
 * Public demo artwork only. No personal photos are bundled in this public repository.
 * Visitors can upload their own pictures locally without sending them to GitHub.
 */
type Postcard = { title: string; subtitle: string; sky: string; twilight: string; highlight: string; motif: string };

const motifs = {
  crescent: '<path d="M330 255c-76 2-133 66-133 142 0 82 67 148 150 148 49 0 92-23 120-60-21 7-37 9-51 9-91 0-165-75-165-166 0-26 6-50 18-73 19-4 39-5 61 0z" fill="#fff4d9" opacity=".9"/>',
  tree: '<path d="M360 243l-145 241h82l-99 128h324l-99-128h82z" fill="#c6ecff"/><path d="M360 218l-22 37h44z" fill="#ffe4af"/><path d="M340 611h40v61h-40z" fill="#f2d3a8"/>',
  snowman: '<circle cx="360" cy="545" r="115" fill="#f9f8ff"/><circle cx="360" cy="384" r="79" fill="#fff"/><path d="M322 317l10-64h83l10 64z" fill="#adcff6"/><rect x="306" y="310" width="116" height="14" rx="7" fill="#adcff6"/><circle cx="336" cy="375" r="7" fill="#48547d"/><circle cx="383" cy="375" r="7" fill="#48547d"/><path d="M359 386l50 15-51 6z" fill="#f5caa0"/><path d="M296 435q65 48 128 0" fill="none" stroke="#ffcadc" stroke-width="25"/>',
  gift: '<rect x="213" y="385" width="294" height="242" rx="23" fill="#f4c5de"/><path d="M335 385h50v242h-50z" fill="#f7e4b2"/><path d="M213 476h294v41H213z" fill="#f7e4b2"/><path d="M356 389c-155-117-158-15-94 0 35 9 60 5 94 0zm0 0c155-117 158-15 94 0-35 9-60 5-94 0z" stroke="#f5e0b5" stroke-width="17" fill="none"/>',
  bells: '<path d="M238 315c-74 85-36 184-99 215h240c-67-52-36-157-102-216z" fill="#f3d69a"/><circle cx="264" cy="555" r="36" fill="#e1a6ad"/><path d="M421 365c-63 69-26 153-81 183h208c-56-43-29-127-88-184z" fill="#d7eaff"/><circle cx="443" cy="567" r="29" fill="#b9bbdd"/>',
  heart: '<path d="M360 601C175 460 200 331 293 331c43 0 68 21 67 53 20-46 54-53 87-53 93 0 118 129-87 270z" fill="#ffd3e5"/><path d="M281 372q31-24 53-9" stroke="#fff7f8" stroke-width="13" stroke-linecap="round" fill="none"/>',
  cat: '<path d="M245 558V382l51-87 68 51 79-50 59 88v175z" fill="#d5dae9"/><circle cx="320" cy="461" r="9" fill="#474767"/><circle cx="427" cy="461" r="9" fill="#474767"/><path d="M365 486l-12 11 12 10 12-10z" fill="#ecabb6"/><path d="M364 508q-27 29-52 5m52-5q27 29 52 5" stroke="#655b79" stroke-width="5" fill="none"/><path d="M309 501l-78-12m77 28l-77 9m185-24l73-11m-73 27l73 10" stroke="#fffaf4" stroke-width="5"/>',
  stocking: '<path d="M264 303h158v230q0 45 55 40l37-9q69-5 69 55 0 68-98 68H356q-95 0-95-99z" fill="#efb7d2"/><rect x="248" y="289" width="190" height="58" rx="22" fill="#fff7ed"/><path d="M261 511h162" stroke="#d9e9ff" stroke-width="15"/>',
  snowglobe: '<circle cx="360" cy="448" r="166" fill="#d7efff" fill-opacity=".7" stroke="#fff7ed" stroke-width="14"/><path d="M255 562l105-148 113 148z" fill="#dbe2f7"/><path d="M297 561l63-87 66 87z" fill="#f7f8ff"/><path d="M225 610h270l30 45H195z" fill="#e5bbd1"/>',
  cocoa: '<path d="M235 384h231v191q0 91-116 91T235 575z" fill="#f7cfdf"/><path d="M465 418h58q90 5 90 78 0 75-89 76h-55" stroke="#f5d7b6" stroke-width="37" fill="none"/><ellipse cx="350" cy="386" rx="113" ry="20" fill="#cbb1a7"/><path d="M295 345q-34-53 0-102m66 108q-39-49 0-105m62 108q-34-53 0-102" stroke="#fff8f3" stroke-opacity=".75" stroke-width="10" fill="none"/>',
  mitten: '<path d="M296 555V376q0-65 57-65t57 65v89q33-56 65-25 28 29-16 91l-67 109H298z" fill="#c7dbff"/><path d="M293 592h113v50H293z" fill="#f6dfb1"/><path d="M355 370v103" stroke="#f1c6d9" stroke-width="14" stroke-linecap="round"/>',
  star: '<path d="M360 250l57 141 153 11-117 101 36 148-129-79-129 79 36-148-117-101 153-11z" fill="#ffe4ad"/><path d="M360 281l42 119 130 12-100 85 28 119-100-67-100 67 28-119-100-85 130-12z" fill="#fff5df" fill-opacity=".38"/>'
} as const;

const entries: Postcard[] = [
  ['MOONLIT WISH', 'a little stardust', '#242a62', '#897cbb', '#fee6af', motifs.crescent],
  ['THE MAGIC TREE', 'sparkle & wonder', '#34477f', '#a1c6d9', '#fff6c5', motifs.tree],
  ['FIRST SNOW', 'winter wonderland', '#6579b2', '#bfdaeb', '#ffefcb', motifs.snowman],
  ['A LITTLE GIFT', 'wrapped with love', '#68558e', '#c7a6c9', '#ffe6ad', motifs.gift],
  ['SILVER BELLS', 'make a wish', '#4b5d98', '#a9bbde', '#ffddae', motifs.bells],
  ['WITH LOVE', 'all the little things', '#694a83', '#c99fb6', '#ffe6d0', motifs.heart],
  ['WINTER FRIEND', 'a little surprise', '#4d6a8c', '#a8cadf', '#ffefd7', motifs.cat],
  ['CHRISTMAS EVE', 'warm & whimsical', '#6d527d', '#bc9dc6', '#ffe2a9', motifs.stocking],
  ['SNOW GLOBE', 'somewhere magical', '#456e9b', '#9ac8e7', '#e8f0ff', motifs.snowglobe],
  ['WARM MOMENTS', 'a cozy christmas', '#694d72', '#c194a2', '#ffe1bd', motifs.cocoa],
  ['BLUE DECEMBER', 'tiny joys', '#486795', '#c2d4ed', '#fbe4b6', motifs.mitten],
  ['TWINKLE', 'merry & bright', '#4a4e91', '#a99ccc', '#ffecb9', motifs.star]
].map(([title, subtitle, sky, twilight, highlight, motif]) => ({
  title, subtitle, sky, twilight, highlight, motif
}));

function cardSvg(card: Postcard, index: number): string {
  const specks = Array.from({ length: 35 }, (_, i) => {
    const x = 32 + ((i * 139 + index * 47) % 650);
    const y = 42 + ((i * 177 + index * 83) % 675);
    const r = i % 7 === 0 ? 4 : i % 3 === 0 ? 2.5 : 1.3;
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fff7e9" opacity="' + (0.42 + (i % 4) * 0.11) + '"/>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 900" width="720" height="900">' +
    '<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="' + card.sky + '"/><stop offset="1" stop-color="' + card.twilight + '"/></linearGradient>' +
    '<radialGradient id="aura"><stop stop-color="' + card.highlight + '" stop-opacity=".5"/><stop offset="1" stop-color="' + card.highlight + '" stop-opacity="0"/></radialGradient></defs>' +
    '<rect width="720" height="900" fill="url(#sky)"/>' +
    '<ellipse cx="360" cy="440" rx="300" ry="345" fill="url(#aura)"/>' +
    specks + card.motif +
    '<path d="M0 756Q180 705 340 752T720 733v167H0z" fill="#f7efff" fill-opacity=".15"/>' +
    '<rect x="24" y="24" width="672" height="852" rx="16" fill="none" stroke="#fff4dc" stroke-opacity=".42" stroke-width="3"/>' +
    '<path d="M281 722h158" stroke="#fff7e5" stroke-opacity=".75" stroke-width="2"/>' +
    '<text x="360" y="769" font-family="Georgia,serif" font-size="27" text-anchor="middle" letter-spacing="5" fill="#fff8ec">' + card.title + '</text>' +
    '<text x="360" y="808" font-family="Georgia,serif" font-size="18" font-style="italic" text-anchor="middle" letter-spacing="2" fill="#fff8ec" opacity=".8">' + card.subtitle + '</text>' +
    '</svg>';
}

export const publicChristmasPostcards = entries.map((entry, index) =>
  'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(cardSvg(entry, index))
);
