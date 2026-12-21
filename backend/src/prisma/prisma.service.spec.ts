import { schemaFromUrl } from './prisma.service.js';

describe('schemaFromUrl', () => {
  it('returns the schema parameter', () => {
    expect(schemaFromUrl('postgresql://u:p@host/db?sslmode=require&schema=e2e')).toBe('e2e');
  });

  it('returns undefined without a schema parameter or for invalid URLs', () => {
    expect(schemaFromUrl('postgresql://u:p@host/db')).toBeUndefined();
    expect(schemaFromUrl('not a url')).toBeUndefined();
  });
});
