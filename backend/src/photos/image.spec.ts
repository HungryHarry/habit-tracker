import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';
import { processDailyPhoto, processImage } from './image.js';

async function makeImage(width: number, height: number, withGps = false): Promise<Buffer> {
  const image = sharp({ create: { width, height, channels: 3, background: '#9400d3' } }).jpeg();
  return withGps
    ? image.withExif({ IFD0: { Make: 'TestCam' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '52/1 31/1 0/1' } }).toBuffer()
    : image.toBuffer();
}

describe('processImage', () => {
  it('shrinks daily photos to at most 1600 px and keeps the ratio', async () => {
    const output = await processImage(await makeImage(4000, 3000), 'daily');
    const meta = await sharp(output).metadata();
    expect(meta).toMatchObject({ format: 'jpeg', width: 1600, height: 1200 });
  });

  it('does not enlarge small daily photos', async () => {
    const meta = await sharp(await processImage(await makeImage(800, 600), 'daily')).metadata();
    expect(meta).toMatchObject({ width: 800, height: 600 });
  });

  it('crops avatars to a 400 px square', async () => {
    const meta = await sharp(await processImage(await makeImage(1200, 800), 'avatar')).metadata();
    expect(meta).toMatchObject({ width: 400, height: 400 });
  });

  it('removes EXIF data such as the GPS location', async () => {
    const input = await makeImage(600, 400, true);
    expect((await sharp(input).metadata()).exif).toBeDefined();
    const meta = await sharp(await processImage(input, 'daily')).metadata();
    expect(meta.exif).toBeUndefined();
  });

  it('rejects files that are not images', async () => {
    await expect(processImage(Buffer.from('not an image'), 'daily')).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('processDailyPhoto', () => {
  async function pixel(image: Buffer, x: number, y: number): Promise<number[]> {
    const { data, info } = await sharp(image).raw().toBuffer({ resolveWithObject: true });
    const offset = (y * info.width + x) * info.channels;
    return [...data.subarray(offset, offset + 3)];
  }
  const isAccent = ([r, g, b]: number[]) => Math.abs(r - 0x94) < 12 && g < 16 && Math.abs(b - 0xd3) < 12;
  const isGrey = ([r, g, b]: number[]) => [r, g, b].every((c) => Math.abs(c - 0x80) < 12);

  async function grey(width: number, height: number): Promise<Buffer> {
    return sharp({ create: { width, height, channels: 3, background: '#808080' } }).jpeg().toBuffer();
  }

  it('adds an accent frame scaled to the photo (3 px at 392 px)', async () => {
    const output = await processDailyPhoto(await grey(900, 1600), 2);
    // 1600 / 392 * 3 = 12 px on every side
    expect(await sharp(output).metadata()).toMatchObject({ format: 'jpeg', width: 924, height: 1624 });
    expect(isAccent(await pixel(output, 5, 800))).toBe(true);
    expect(isAccent(await pixel(output, 462, 5))).toBe(true);
    expect(isGrey(await pixel(output, 462, 800))).toBe(true);
  });

  it('puts the DAY label into the bottom right corner', async () => {
    const output = await processDailyPhoto(await grey(1600, 1200), 7);
    const { data, info } = await sharp(output).raw().toBuffer({ resolveWithObject: true });
    // Label area: bottom right, roughly 100 x 100 px at this size
    let white = 0;
    for (let y = info.height - 100; y < info.height - 12; y++) {
      for (let x = info.width - 200; x < info.width - 12; x++) {
        const o = (y * info.width + x) * info.channels;
        if (data[o] > 230 && data[o + 1] > 230 && data[o + 2] > 230) white++;
      }
    }
    expect(white).toBeGreaterThan(500);
    expect(isAccent(await pixel(output, info.width - 20, info.height - 20))).toBe(true);
    expect(isGrey(await pixel(output, 20 + 12, info.height - 30))).toBe(true);
  });

  it('still rejects files that are not images', async () => {
    await expect(processDailyPhoto(Buffer.from('nope'), 1)).rejects.toBeInstanceOf(BadRequestException);
  });
});
