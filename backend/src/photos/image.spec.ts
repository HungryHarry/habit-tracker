import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';
import { processImage } from './image.js';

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
