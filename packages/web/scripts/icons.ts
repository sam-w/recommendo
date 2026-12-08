// Writes the app icons, cropped from Recommend-o's artwork, and the favicon:
// `pnpm --filter web icons`. The output is committed; run this again only when the artwork, crop or
// favicon changes.
import { readFileSync } from "node:fs";
import sharp from "sharp";

const SOURCE = "src/lib/assets/recommendo-himself-878.avif";

type Crop = { left: number; top: number; size: number };

/** His turban to his beard, in the 878px-wide source. */
const FACE: Crop = { left: 240, top: 268, size: 412 };
/**
 * The same centre with more of the booth around it, so his face sits inside the circle that
 * maskable icons keep (80% of the width) whatever shape the platform cuts.
 */
const FACE_WITH_ROOM: Crop = { left: 189, top: 216, size: 514 };

const OUTPUTS: { path: string; crop: Crop; size: number }[] = [
  { path: "static/icons/icon-192.png", crop: FACE, size: 192 },
  { path: "static/icons/icon-512.png", crop: FACE, size: 512 },
  { path: "static/icons/maskable-512.png", crop: FACE_WITH_ROOM, size: 512 },
  { path: "static/icons/apple-touch-icon.png", crop: FACE_WITH_ROOM, size: 180 },
];

for (const { path, crop, size } of OUTPUTS) {
  await sharp(SOURCE)
    .extract({ left: crop.left, top: crop.top, width: crop.size, height: crop.size })
    .resize(size, size, { kernel: "lanczos3" })
    // Icons must be opaque: iOS fills transparency with black, Android with white.
    .flatten({ background: "#080607" })
    .png({ palette: true, quality: 90, effort: 10, compressionLevel: 9 })
    .toFile(path);
  console.log(path);
}

/**
 * Rye's capital R, in font units with y pointing down. Sharp can't load web fonts, so the outline
 * is copied here from @fontsource/rye's WOFF.
 */
const RYE_R = {
  width: 1498,
  height: 1600,
  d: [
    "M490 1548Q439 1580 374 1580Q309 1580 258 1548Q207 1580 163.5 1580Q120 1580 92 1572.5",
    "Q64 1565 43 1552Q0 1526 0 1487Q0 1467 11 1452Q33 1469 67 1469Q156 1469 190 1393L190 904",
    "Q190 858 171 836Q141 799 68 763Q136 732 156 708Q190 669 190 620L190 198Q156 121 67 121",
    "Q33 121 11 138Q0 123 0 103.5Q0 84 11.5 67Q23 50 43 38Q89 10 148.5 10Q208 10 258 43",
    "Q310 10 374 10Q438 10 490 43Q603 0 740.5 0Q878 0 971 25Q1064 50 1131 96Q1266 189 1299 355",
    "Q1312 429 1394 467Q1316 511 1292 607Q1243 805 1047 854Q1148 881 1212 965Q1278 1052 1278 1170",
    "L1278 1270Q1278 1414 1371 1456Q1399 1469 1432 1469Q1465 1469 1487 1452Q1498 1467 1498 1486.5",
    "Q1498 1506 1488 1523Q1478 1540 1461 1552Q1425 1580 1377 1580Q1329 1580 1283 1554",
    "Q1199 1600 1126 1563Q1098 1580 1067 1580Q1036 1580 1007.5 1566Q979 1552 957 1520",
    "Q910 1451 910 1308L910 1234Q910 1003 778 934Q734 911 675 911L558 911L558 1398",
    "Q585 1469 661 1469Q695 1469 717 1452Q728 1467 728 1496Q728 1525 696.5 1552.5",
    "Q665 1580 602 1580Q539 1580 490 1548ZM750 133Q558 133 558 282L558 691Q558 743 599 761",
    "Q638 778 714.5 778Q791 778 821.5 769.5Q852 761 874 740Q919 697 919 596L919 304",
    "Q919 179 815 144Q784 133 750 133ZM986 197Q1017 267 1017 421Q1017 686 992 738",
    "Q1047 727 1071 591L1079 550Q1090 485 1143 467Q1104 454 1093 436Q1081 415 1071.5 364.5",
    "Q1062 314 1052 283Q1042 252 1031 234Q1012 202 986 197ZM286 1295Q336 1276 341 1164",
    "Q347 1052 347 854Q347 656 346.5 590.5Q346 525 345 485Q342 367 322.5 342.5Q303 318 286 310",
    "Q286 658 274 706Q260 746 206 763Q266 784 274 814Q286 862 286 1165L286 1295ZM976 1021",
    "Q1016 1066 1016 1131L1016 1263Q1016 1429 1082 1440Q1100 1443 1117 1439Q1081 1383 1081 1321",
    "L1081 1181Q1081 1102 1059 1069Q1021 1013 976 1021Z",
  ].join(""),
};

/** The aged-brass utility's texture, without its outer <svg>, to nest inside the favicon. */
const BRASS_TEXTURE = readFileSync("src/lib/ui/aged-brass.svg", "utf8").replace(
  /^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g,
  "",
);

/** Favicon units: the R's height and the width of one tile of brass texture. */
const LETTER_HEIGHT = 46;
const TEXTURE_SIZE = 160;

const scale = LETTER_HEIGHT / RYE_R.height;
const letterWidth = RYE_R.width * scale;

// An aged-brass R on a Panel's velvet: nap stripes (at twice a Panel's scale) under a burgundy glow
// from the top. Colours are app.css tokens: night-800, burgundy-600, aged-brass-* and brass-600.
const FAVICON = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <defs>
    <pattern id="nap" width="8" height="64" patternUnits="userSpaceOnUse">
      <rect width="2" height="64" fill="#000" fill-opacity="0.12" />
    </pattern>
    <radialGradient id="glow" cx="32" cy="0" r="64" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#9c2440" stop-opacity="0.25" />
      <stop offset="0.7" stop-color="#9c2440" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="brass" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d8b87c" />
      <stop offset="0.55" stop-color="#bc9a5f" />
      <stop offset="1" stop-color="#9d7b45" />
    </linearGradient>
    <clipPath id="letter"><path d="${RYE_R.d}" /></clipPath>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="40" />
    </filter>
  </defs>
  <rect width="64" height="64" rx="12" fill="#171112" />
  <rect width="64" height="64" rx="12" fill="url(#nap)" />
  <rect width="64" height="64" rx="12" fill="url(#glow)" />
  <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="11.25" fill="none" stroke="#ad7d1f" stroke-opacity="0.5" stroke-width="1.5" />
  <g transform="translate(${(64 - letterWidth) / 2} ${(64 - LETTER_HEIGHT) / 2}) scale(${scale})">
    <path d="${RYE_R.d}" transform="translate(0 50)" fill="#000" fill-opacity="0.7" filter="url(#shadow)" />
    <g clip-path="url(#letter)">
      <rect width="${RYE_R.width}" height="${RYE_R.height}" fill="url(#brass)" />
      <svg width="${TEXTURE_SIZE / scale}" height="${TEXTURE_SIZE / scale}" viewBox="0 0 400 400">${BRASS_TEXTURE}</svg>
    </g>
    <path d="${RYE_R.d}" fill="none" stroke="#785a30" stroke-width="24" />
  </g>
</svg>`;

// Rendered at 8x and scaled down, for smoother edges than rendering at size.
await sharp(Buffer.from(FAVICON), { density: 72 * 8 })
  .resize(64, 64, { kernel: "lanczos3" })
  .png({ palette: true, quality: 90, effort: 10, compressionLevel: 9 })
  .toFile("src/lib/assets/favicon.png");
console.log("src/lib/assets/favicon.png");
