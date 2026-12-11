import {createGoldslotCatalog} from '@/goldslot.mjs';
import {createSlotHandler} from '@/slot-api.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const catalogKey = Symbol.for('betnext.goldslot.catalog');

export async function GET(request) {
  if (!globalThis[catalogKey]) globalThis[catalogKey] = createGoldslotCatalog();
  return createSlotHandler(globalThis[catalogKey])(request);
}
