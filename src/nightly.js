// Runs from a Sprite automation while everyone sleeps: pins one note to every sweater worn today.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Wardrobe } from './wardrobe.js';
import { pinNote } from './brain.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const wardrobe = new Wardrobe(process.env.NANA_DIR || path.join(HERE, '..', 'wardrobe'));
const worn = wardrobe.all().map((id) => wardrobe.open(id)).filter((s) => s.rows.length >= 2 && Date.now() - (s.seen || 0) < 36 * 3600e3);
let pinned = 0;
for (const s of worn.slice(0, Number(process.env.NANA_NOTES || 40))) {
  try {
    const { note } = { note: await pinNote(s, new Date().toISOString() + ' (UTC)') };
    const fresh = wardrobe.open(s.id); // they may have been talking meanwhile
    if (note && fresh.rows.length === s.rows.length) {
      fresh.note = note;
      wardrobe.save(fresh);
      pinned++;
    }
  } catch (e) {
    console.error(e.message);
  }
}
console.log(`${new Date().toISOString()} pinned ${pinned} of ${worn.length} notes`);
