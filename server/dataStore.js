import fs from 'node:fs/promises';
import path from 'node:path';

const DEFAULT_DATA_PATH = path.resolve(
  process.env.DEVSTRIDE_DATA_FILE || './data/devstride-state.json'
);

/**
 * Ensure parent directory exists before writing state.
 */
async function ensureDir(filePath) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
}

export async function readState(fallback = null) {
  try {
    const raw = await fs.readFile(DEFAULT_DATA_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      return fallback;
    }
    throw err;
  }
}

export async function writeState(state) {
  await ensureDir(DEFAULT_DATA_PATH);
  const tmpPath = `${DEFAULT_DATA_PATH}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(state, null, 2), 'utf8');
  await fs.rename(tmpPath, DEFAULT_DATA_PATH);
  return state;
}

export async function deleteState() {
  try {
    await fs.unlink(DEFAULT_DATA_PATH);
  } catch (err) {
    if (!err || err.code !== 'ENOENT') throw err;
  }
}
