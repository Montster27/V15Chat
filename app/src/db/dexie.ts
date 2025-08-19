import Dexie from 'dexie';
import type { Arc, Storylet, Clue, MiniGame, ChoiceKind } from '../types';

export class IFDB extends Dexie {
  arcs!: Dexie.Table<Arc, string>;
  storylets!: Dexie.Table<Storylet, string>;
  clues!: Dexie.Table<Clue, string>;
  minigames!: Dexie.Table<MiniGame, string>;

  constructor() {
    super('ifcontentstudio');
    this.version(1).stores({
      arcs: 'id, name, updatedAt',
      storylets: 'id, arcId, title',
      clues: 'id, title',
      minigames: 'id, template'
    });

    // v2: backfill choice kind & new fields
    this.version(2).stores({
      arcs: 'id, name, updatedAt',
      storylets: 'id, arcId, title',
      clues: 'id, title',
      minigames: 'id, template'
    }).upgrade(async (tx) => {
      const storylets = await tx.table('storylets').toArray();
      await Promise.all(storylets.map(async (s: any) => {
        const choices = (s.choices || []).map((c: any) => ({
          id: c.id,
          text: c.text ?? 'Choice',
          kind: (c.kind ?? 'Link') as ChoiceKind,
          toId: c.toId ?? null,
          effect: c.effect ?? undefined,
          clueId: c.clueId ?? null,
          targetArcId: c.targetArcId ?? null,
        }));
        await tx.table('storylets').update(s.id, { choices });
      }));
    });

    // v3: add miniGameRef to storylets
    this.version(3).stores({
      arcs: 'id, name, updatedAt',
      storylets: 'id, arcId, title',
      clues: 'id, title',
      minigames: 'id, template'
    }).upgrade(async (tx) => {
      const tbl = tx.table('storylets');
      const rows = await tbl.toArray();
      await Promise.all(rows.map((r: any) => {
        if (typeof r.miniGameRef === 'undefined') {
          return tbl.update(r.id, { miniGameRef: null });
        }
      }));
    });
  }
}

export const db = new IFDB();