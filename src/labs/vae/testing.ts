import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseDigits, parseModel, type Digits, type LoadedModel } from './data';
import { MODEL_NAMES, type ModelName } from './model';

/** Helpers for the tests of this lab: they read public/data/vae/ straight from disk. */
export const dataDir = join(import.meta.dirname, '..', '..', '..', 'public', 'data', 'vae');
export const dataPath = (file: string): string => join(dataDir, `${file}.json`);
export const readJson = (file: string): unknown => JSON.parse(readFileSync(dataPath(file), 'utf8'));

export function loadDigitsFromDisk(): Digits {
  const digits = parseDigits(readJson('digits'));
  if (!digits) throw new Error('digits.json does not parse');
  return digits;
}

export function loadModelFromDisk(name: ModelName): LoadedModel {
  const model = parseModel(readJson(`model-${name}`));
  if (!model) throw new Error(`model-${name}.json does not parse`);
  return model;
}

export const allModels = (): Record<ModelName, LoadedModel> =>
  Object.fromEntries(MODEL_NAMES.map((name) => [name, loadModelFromDisk(name)])) as Record<ModelName, LoadedModel>;
