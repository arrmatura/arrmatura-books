import { COVER_COLORS, type CoverColors } from "../context";
import { wrap } from "./wrap";

/**
 * The cover as SVG markup: type block above, the photograph along the bottom.
 *
 * The photograph keeps its own aspect ratio at full cover width, so how much of the
 * page it covers follows from the image rather than from a number chosen here. Its
 * top fades to nothing against the page, which is why the page is dark: the
 * photograph is, and fading it into a light page would only muddy it.
 */
export function coverSvg(
  title: string,
  subtitle: string,
  author: string,
  photo: string,
  photoAspect: number,
  colors: CoverColors = COVER_COLORS
): string {
  const photoHeight = Math.round(COVER_WIDTH / photoAspect);
  const photoTop = COVER_HEIGHT - photoHeight;
  const titleLines = wrap(title, 16);
  if (!titleLines.length) titleLines.push("");
  const subtitleLines = wrap(subtitle, 44);
  const markup = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${COVER_WIDTH} ${COVER_HEIGHT}" ` +
      `width="${COVER_WIDTH}" height="${COVER_HEIGHT}" role="img" aria-label="${escapeXml(title)}">`,
    "  <defs>",
    `    <linearGradient id="fade" x1="0" y1="${photoTop}" x2="0" ` +
      `y2="${photoTop + Math.round(photoHeight * COVER_FADE)}" gradientUnits="userSpaceOnUse">`,
    '      <stop offset="0" stop-color="#fff" stop-opacity="0"/>',
    '      <stop offset="1" stop-color="#fff" stop-opacity="1"/>',
    "    </linearGradient>",
    `    <mask id="fadeMask"><rect x="0" y="${photoTop}" width="${COVER_WIDTH}" ` +
      `height="${photoHeight}" fill="url(#fade)"/></mask>`,
    "    <style>",
    '      text { font-family: "Times New Roman", Georgia, serif; }',
    `      .title { font-size: 58px; fill: ${colors.ink}; }`,
    `      .subtitle { font-size: 19px; fill: ${colors.muted}; }`,
    `      .author { font-size: 16px; fill: ${colors.ink}; letter-spacing: 3px; text-transform: uppercase; }`,
    "    </style>",
    "  </defs>",
    `  <rect width="${COVER_WIDTH}" height="${COVER_HEIGHT}" fill="${colors.paper}"/>`,
    `  <image href="${photo}" x="0" y="${photoTop}" width="${COVER_WIDTH}" ` +
      `height="${photoHeight}" mask="url(#fadeMask)" preserveAspectRatio="xMidYMid slice"/>`,
    `  <rect x="${COVER_MARGIN}" y="168" width="84" height="3" fill="${colors.accent}"/>`,
  ];
  let last = textLines(markup, titleLines, COVER_MARGIN, 226, 66, "title");
  last = textLines(markup, subtitleLines, COVER_MARGIN, last + 74, 28, "subtitle");
  textLines(markup, [author.toUpperCase()], COVER_MARGIN, last + 66, 0, "author");
  markup.push("</svg>");
  return `${markup.join("\n")}\n`;
}

// A4 proportions in CSS pixels, doubled to 1240x1754 by RASTER_SCALE, which is 150dpi
// on A4. Not larger: the cover image is 1240px wide, exactly this width, and a wider
// cover would only upscale it. It sits flush with the bottom edge at its own aspect ratio, and
// the top of it fades into the page over COVER_FADE of its height.
const COVER_WIDTH = 620;

const COVER_HEIGHT = 877;

const COVER_FADE = 0.45;

const COVER_MARGIN = 70;

/** The characters XML markup cannot carry as text or inside a double-quoted attribute. */
const escapeXml = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/** One <text> element per line. SVG does no line breaking of its own. */
function textLines(markup: string[], lines: string[], x: number, y: number, leading: number, cssClass: string): number {
  lines.forEach((line, index) => {
    markup.push(`  <text class="${cssClass}" x="${x}" y="${y + index * leading}">${escapeXml(line)}</text>`);
  });
  return y + Math.max(lines.length - 1, 0) * leading;
}
