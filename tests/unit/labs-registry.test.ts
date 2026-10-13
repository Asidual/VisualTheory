import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { modulesFileSchema } from '../../src/content/schemas';
import { labIds } from '../../src/labs/registry';
import { contentRoot, readYaml } from '../helpers/content-fs';

const root = resolve(import.meta.dirname, '../..');
const labMount = readFileSync(resolve(root, 'src/components/lesson/LabMount.astro'), 'utf8');

describe('lab registry', () => {
  it('lists unique lab ids, each one a lesson slug of the curriculum', () => {
    expect(new Set(labIds).size).toBe(labIds.length);
    const slugs = new Set(
      modulesFileSchema
        .parse(readYaml(resolve(contentRoot, 'deep-learning', 'modules.yaml')))
        .modules.flatMap((m) => m.lessons.map((l) => l.slug)),
    );
    for (const id of labIds) expect(slugs.has(id), id).toBe(true);
  });

  describe.each(labIds)('%s', (id) => {
    it('has src/labs/<id>/Lab.tsx', () => {
      expect(existsSync(resolve(root, `src/labs/${id}/Lab.tsx`))).toBe(true);
    });

    it('is imported and rendered by LabMount.astro', () => {
      expect(labMount).toContain(`labs/${id}/Lab'`);
      expect(labMount).toContain(`id === '${id}'`);
    });
  });
});
