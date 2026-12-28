// Reads a content collection from one YAML file and keeps the order of the file. Astro's own
// `file` loader promises no order, and carries on when an entry has no id or the YAML is broken.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Loader } from 'astro/loaders';
import { parse } from 'yaml';

type Entry = Record<string, unknown>;

interface Options {
  /** The file holds one entry with this id instead of a list */
  single?: string;
  /** Checked, but not used: a build without the landing page has no use for its photos */
  skip?: boolean;
  /** More entries than this do not fit the page, and the reason why */
  atMost?: number;
  because?: string;
}

export function entriesOf(
  path: string, text: string, { single, atMost = Infinity, because }: Options = {}
): [string, Entry][] {
  let data: unknown;
  try {
    data = parse(text);
  } catch (error) {
    throw new Error(`${path} is not valid YAML. ${(error as Error).message}`);
  }
  if (single) return [[single, data as Entry]];
  if (!Array.isArray(data)) throw new Error(`${path} must be a list: start each entry with "- id:".`);
  if (!data.length) throw new Error(`${path} has no entries. It needs at least one.`);
  if (data.length > atMost) {
    throw new Error(`${path} has ${data.length} entries, but there is room for ${atMost}: ${because}.`);
  }
  const seen = new Set<string>();
  return data.map((entry: Entry | null, i) => {
    const id = entry?.id;
    if (typeof id !== 'string' || !/^[a-z0-9-]+$/.test(id)) {
      throw new Error(`${path}, entry ${i + 1}: "id" is missing or has more than a-z, 0-9 and "-".`);
    }
    if (seen.has(id)) throw new Error(`${path}: two entries have the id "${id}".`);
    seen.add(id);
    return [id, { ...entry, position: i }];
  });
}

export function yamlLoader(path: string, options?: Options): Loader {
  return {
    name: 'landing-yaml',
    async load({ config, store, parseData, watcher }) {
      const url = new URL(path, config.root);
      const filePath = fileURLToPath(url);
      const sync = async () => {
        const entries = entriesOf(path, await readFile(url, 'utf8'), options);
        const parsed = await Promise.all(
          entries.map(async ([id, data]) => ({ id, data: await parseData({ id, data, filePath }) }))
        );
        store.clear();
        if (options?.skip) return;
        for (const { id, data } of parsed) store.set({ id, data, filePath: path });
      };
      await sync();
      watcher?.add(filePath);
      watcher?.on('change', (changed) => {
        if (changed === filePath) sync().catch((error) => console.error(error.message));
      });
    }
  };
}
