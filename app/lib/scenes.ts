import {readdir, stat} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

export const root = path.resolve(import.meta.dirname, '../..');

interface Scene {
  cols?: number;
  rows?: number;
  marker: string;
  name?: string;
  steps?: [waitFor: string, send: string][];
  model?: string;
  status?: string[];
  project?: string;
  branch?: string;
  env?: Record<string, string>;
  skipExtension?: boolean;
  before?: Pick<Scene, 'skipExtension' | 'interact'>;
  hideFooter?: boolean;
  keepUsage?: boolean;
  trimTop?: boolean;
  bell?: boolean;
  activeTab?: string;
  setup?: (paths: {home: string; agent: string; cwd: string}) => Promise<string[]> | Promise<void>;
  normalize?: (text: string, previous: string[]) => string;
  interact?: (screen: string[], send: (input: string) => Promise<string[]>) => Promise<void>;
}

export interface Shot extends Scene {
  cols: number;
  rows: number;
  repo: string;
  name: string;
}

export default async (repos: string[]): Promise<Shot[]> => {
  const parent = path.dirname(root);
  const files = new Map<string, string>();

  for (const entry of await readdir(parent, {withFileTypes: true})) {
    if (entry.isDirectory() && /^pi-[a-z0-9-]+$/u.test(entry.name)) {
      const file = path.join(parent, entry.name, 'demo/scene.ts');

      const info = await stat(file, {throwIfNoEntry: false});

      if (info?.isFile()) {
        files.set(entry.name, file);
      }
    }
  }

  const targets = new Set(repos.length > 0 ? repos : files.keys());
  const shots: Shot[] = [];

  for (const repo of targets) {
    const file = files.get(repo);

    if (!file) {
      throw new Error(`Unknown repository: ${repo}`);
    }

    const {default: scenes}: {default: Scene[]} = await import(pathToFileURL(file).href);

    if (!Array.isArray(scenes) || scenes.length === 0) {
      throw new Error(`Expected a non-empty array of scenes in ${file}`);
    }

    const names = new Set<string>();

    for (const scene of scenes) {
      const {name = 'screenshot', cols = 100, rows = 22, marker, activeTab} = scene;

      if (!/^[a-z0-9-]+$/u.test(name) || names.has(name)) {
        throw new Error(`Invalid or duplicate scene name in ${file}: ${name}`);
      }

      if (![cols, rows].every(n => Number.isInteger(n) && n > 0) || !marker) {
        throw new Error(`Expected positive integer dimensions and a marker in ${file}: ${name}`);
      }

      names.add(name);
      shots.push({...scene, repo, name, cols, rows});

      if (activeTab) {
        targets.add(activeTab);
      }
    }
  }

  return shots.toSorted((a, b) => a.repo.localeCompare(b.repo));
};
