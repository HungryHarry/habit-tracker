import { BadRequestException } from '@nestjs/common';
import { join } from 'node:path';
import sharp from 'sharp';

export type ImageKind = 'daily' | 'avatar';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const SIZES: Record<ImageKind, { width: number; height: number; fit: 'inside' | 'cover' }> = {
  daily: { width: 1600, height: 1600, fit: 'inside' },
  avatar: { width: 400, height: 400, fit: 'cover' },
};

/**
 * Turns an uploaded image into a small JPEG. Applies the camera rotation and
 * drops all metadata (EXIF, including GPS location).
 */
export async function processImage(input: Buffer, kind: ImageKind): Promise<Buffer> {
  const size = SIZES[kind];
  try {
    return await sharp(input, { failOn: 'error', limitInputPixels: 50_000_000 })
      .rotate()
      .resize({ width: size.width, height: size.height, fit: size.fit, withoutEnlargement: kind === 'daily' })
      .jpeg({ quality: 80, mozjpeg: true })
      .toBuffer();
  } catch {
    throw new BadRequestException({
      code: 'UNSUPPORTED_IMAGE',
      message: 'The file is not a supported image (JPEG, PNG, WebP or AVIF)',
    });
  }
}

/** Bundled so the label looks the same on every server (Inter, SIL Open Font License). */
const FONT_DIR = join(import.meta.dirname, '../../assets/fonts');
const FONT_FILE = join(FONT_DIR, 'Inter-Bold.ttf');
// Fontconfig would otherwise scan every system font on the first label (seconds),
// and servers without a fontconfig setup log errors. Read lazily on first use.
process.env['FONTCONFIG_FILE'] ??= join(FONT_DIR, 'fonts.conf');
const ACCENT = '#9400D3';

/**
 * Measurements of wireframe 9b, where the photo is shown 392 px high:
 * 3 px frame, label 13/18 px with 4/6/3/8 px padding and a 6 px corner.
 * Everything scales with the longer edge of the photo.
 */
const WIREFRAME_EDGE = 392;

/** Daily photo as it is stored: shrunk, cleaned, with an accent frame and a "DAY n" label (F3). */
export async function processDailyPhoto(input: Buffer, dayNumber: number): Promise<Buffer> {
  return frameWithDay(await processImage(input, 'daily'), dayNumber);
}

/** Renders white Inter Bold text, cropped to its visible pixels (that is how libvips returns text). */
async function renderText(text: string, fontSize: number, letterSpacing = 0): Promise<{ data: Buffer; width: number; height: number }> {
  const { data, info } = await sharp({
    text: {
      // At 72 dpi one point is one pixel; Pango sizes are given in 1/1024 pt
      text: `<span foreground="#FFFFFF" size="${fontSize * 1024}" letter_spacing="${Math.round(letterSpacing * 1024)}">${text}</span>`,
      fontfile: FONT_FILE,
      font: 'Inter Bold',
      dpi: 72,
      rgba: true,
    },
  })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/** Room for DAY 1 to DAY 999 without "DAY" moving (wireframe 9c: `width: 3ch` with tabular figures). */
const NUMBER_SLOTS = 3;

/**
 * Draws the frame around the photo and the "DAY n" label into its bottom right corner.
 * The label always has the same width and "DAY" the same position: the digits sit
 * left-aligned in three equally wide slots, like tabular figures.
 */
export async function frameWithDay(photo: Buffer, dayNumber: number): Promise<Buffer> {
  const { width, height } = await sharp(photo).metadata();
  const scale = Math.max(width, height) / WIREFRAME_EDGE;
  const px = (value: number) => Math.max(1, Math.round(value * scale));

  const border = px(3);
  const fontSize = px(13);
  const letterSpacing = 0.5 * scale;
  const digits = String(dayNumber).split('');

  const [day, zero, twoZeros, ...glyphs] = await Promise.all([
    renderText('DAY', fontSize, letterSpacing),
    renderText('0', fontSize),
    renderText('00', fontSize),
    ...digits.map((digit) => renderText(digit, fontSize)),
  ]);
  // Advance of a digit: the second "0" starts exactly one advance after the first
  const slot = twoZeros.width - zero.width + letterSpacing;

  const padLeft = px(8);
  const numberLeft = padLeft + day.width + px(4) + Math.round(letterSpacing);
  const badgeWidth = numberLeft + Math.round(slot * Math.max(NUMBER_SLOTS, digits.length)) + px(6);
  const badgeHeight = px(4) + px(18) + px(3);
  // Line box of 18 px for 13 px Inter: baseline 13.7 px below its top, cap height 0.727 em.
  // Glyphs are centred on the middle of the capitals, so round digits (which overshoot) line up.
  const middle = (4 + 13.7) * scale - (0.727 * fontSize) / 2;
  const radius = px(6);
  const badge = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${badgeWidth}" height="${badgeHeight}">` +
      `<path fill="${ACCENT}" d="M0 ${radius}A${radius} ${radius} 0 0 1 ${radius} 0H${badgeWidth}V${badgeHeight}H0Z"/></svg>`,
  );

  // Inside the frame, flush with its inner edge (like `right: 0; bottom: 0` in the wireframe)
  const left = border + width - badgeWidth;
  const top = border + height - badgeHeight;
  const place = (glyph: { data: Buffer; height: number }, x: number) => ({
    input: glyph.data,
    left: left + Math.round(x),
    top: top + Math.round(middle - glyph.height / 2),
  });

  const framed = await sharp(photo)
    .extend({ top: border, bottom: border, left: border, right: border, background: ACCENT })
    .toBuffer();
  return sharp(framed)
    .composite([
      { input: badge, left, top },
      place(day, padLeft),
      // Each digit centred in its slot, slots filled from the left
      ...glyphs.map((glyph, i) => place(glyph, numberLeft + i * slot + (slot - letterSpacing - glyph.width) / 2)),
    ])
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer();
}
