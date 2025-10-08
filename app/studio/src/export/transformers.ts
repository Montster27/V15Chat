// studio/src/export/transformers.ts

type StudioChoice = {
  id?: string;
  text?: string;
  toId?: string | null;
  requirements?: any[];
  minigameRef?: string;
  miniGameRef?: string;
};

type StudioStorylet = {
  id: string;
  title?: string;
  subtitle?: string;
  content?: string;
  arcId?: string;
  arc?: string;
  choices?: StudioChoice[];
  effects?: any[];
  requirements?: any[];
  tags?: string[];
  clueIds?: string[];
  miniGameRef?: string;
  minigameRef?: string;
};

type StudioClue = {
  id: string;
  name?: string;
  title?: string;
  description?: string;
  writeup?: string;
  category?: string;
  keywords?: string[];
  introduction?: string;
  relatedStorylets?: string[];
  relatedClues?: string[];
  hints?: string[];
  miniGameRef?: string | null;
};

type StudioMinigame = {
  id: string;
  name?: string;
  description?: string;
  template?: string;
  params?: Record<string, any>;
  timeLimit?: number;
  maxAttempts?: number;
  difficulty?: 'easy'|'medium'|'hard';
  relatedStorylets?: string[];
  relatedClues?: string[];
  successStoryletId?: string | null;
  failureStoryletId?: string | null;
  successRewards?: any[];
  failureRewards?: any[];
};

type PlayerChoice = {
  id: string;
  text: string;
  targetStorylet: string | null;
  requirements: any[];
  minigameRef?: string;
};

export type PlayerStorylet = {
  id: string;
  title: string;
  subtitle?: string;
  content: string;
  arc: string | null;
  choices: PlayerChoice[];
  effects: any[];
  requirements: any[];
  tags: string[];
  clueIds?: string[];
  miniGameRef?: string;
};

export type PlayerClue = {
  id: string;
  name: string;
  description: string;
  category: string;
  discoveredAt: string | null;
  relatedStorylets: string[];
  relatedClues: string[];
  hints: string[];
  miniGameRef?: string | null;
};

export type PlayerReward =
  | { type: 'unlock_storylet'; storylet: string }
  | { type: 'set_flag'; flag: string; value: boolean }
  | { type: 'add_clue'; clue: string };

export type PlayerMinigame = {
  id: string;
  name: string;
  description: string;
  type: 'puzzle' | 'navigation' | 'action' | 'cognitive';
  difficulty: 'easy'|'medium'|'hard';
  timeLimit: number;
  maxAttempts: number | null;
  relatedStorylets: string[];
  relatedClues: string[];
  config: Record<string, any>;
  rewards: { success: PlayerReward[]; failure: PlayerReward[] };
};

function mapTemplateToType(tpl?: string): { type: PlayerMinigame['type']; puzzleType?: string; cognitiveType?: string } {
  switch ((tpl || '').toLowerCase()) {
    // Puzzle games
    case 'memory-tiles':
    case 'memory-tile-flip':
    case 'pattern-memory':
    case 'simon':
      return { type: 'puzzle', puzzleType: 'pattern-memory' };
    case 'word-puzzle':
      return { type: 'puzzle', puzzleType: 'word-puzzle' };
    case 'logic-sequence':
    case 'logic-puzzle':
    case 'logic-cracker':
      return { type: 'puzzle', puzzleType: 'logic-sequence' };
    case 'pattern-match':
      return { type: 'puzzle', puzzleType: 'pattern-match' };
    case 'sorting-challenge':
      return { type: 'puzzle', puzzleType: 'sorting-challenge' };

    // Navigation games
    case 'navigation-maze':
      return { type: 'navigation' };

    // Action/Reaction games
    case 'quick-reaction':
    case 'reaction':
      return { type: 'action' };

    // Cognitive assessment games - NEW category
    case 'stroop-test':
      return { type: 'cognitive' as any, cognitiveType: 'stroop-test' };
    case 'trail-making':
      return { type: 'cognitive' as any, cognitiveType: 'trail-making' };
    case 'n-back':
      return { type: 'cognitive' as any, cognitiveType: 'n-back' };

    // Fallback
    default:
      console.warn(`⚠️ Unknown minigame template: "${tpl}" - falling back to pattern-memory`);
      return { type: 'puzzle', puzzleType: 'pattern-memory' };
  }
}

function toPlayerChoice(
  s: StudioStorylet,
  c: StudioChoice,
  idx: number,
  arcMap?: Map<string, any>,
  storyletMap?: Map<string, any>
): PlayerChoice {
  // Resolve arc jump to target storylet
  let targetStorylet = c.toId ?? null;

  // Handle ArcJump choices by resolving to the target arc's entry storylet
  if ((c as any).kind === 'ArcJump' && (c as any).targetArcId && arcMap && storyletMap) {
    const targetArcId = (c as any).targetArcId;
    const targetArc = arcMap.get(targetArcId);

    if (targetArc) {
      // Try entryStoryletId first (studio schema)
      targetStorylet = targetArc.entryStoryletId || targetArc.initialStorylet || null;

      // If not found, search for the first storylet in this arc marked as start
      if (!targetStorylet) {
        const arcStorylets = Array.from(storyletMap.values()).filter(
          (sl: any) => (sl.arcId === targetArcId || sl.arc === targetArcId) && sl.start === true
        );
        targetStorylet = arcStorylets[0]?.id || null;
      }

      // If not found, search for storylet with title "Start" or "start"
      if (!targetStorylet) {
        const arcStorylets = Array.from(storyletMap.values()).filter(
          (sl: any) => {
            const matchesArc = sl.arcId === targetArcId || sl.arc === targetArcId;
            const titleIsStart = sl.title?.toLowerCase() === 'start';
            return matchesArc && titleIsStart;
          }
        );
        targetStorylet = arcStorylets[0]?.id || null;
        if (targetStorylet) {
          console.log(`📍 Found entry storylet by title "Start" in arc "${targetArcId}"`);
        }
      }

      // Final fallback: use first storylet in arc
      if (!targetStorylet) {
        const arcStorylets = Array.from(storyletMap.values()).filter(
          (sl: any) => sl.arcId === targetArcId || sl.arc === targetArcId
        );
        targetStorylet = arcStorylets[0]?.id || null;
        if (targetStorylet) {
          console.warn(`⚠️ ArcJump using fallback (first storylet) in arc "${targetArcId}"`);
        }
      }

      console.log(`🔗 Resolving ArcJump: arc "${targetArcId}" → storylet "${targetStorylet}"`);

      if (!targetStorylet) {
        console.warn(`⚠️ ArcJump to arc "${targetArcId}" could not find entry storylet`);
      }
    } else {
      console.warn(`⚠️ ArcJump choice "${c.text}" references unknown arc: ${targetArcId}`);
    }
  }

  return {
    id: c.id ?? `${s.id}-choice-${idx}`,
    text: c.text ?? 'Choose',
    targetStorylet,
    requirements: Array.isArray(c.requirements) ? c.requirements : [],
    ...(c.minigameRef || c.miniGameRef ? { minigameRef: c.minigameRef ?? c.miniGameRef } : {}),
    ...(c.effect ? { effect: c.effect } : {}),
  };
}

export function toPlayerStorylet(
  s: StudioStorylet,
  arcMap?: Map<string, any>,
  storyletMap?: Map<string, any>
): PlayerStorylet {
  return {
    id: s.id,
    title: s.title ?? 'Untitled',
    subtitle: s.subtitle ?? undefined,
    content: s.content ?? '',
    arc: s.arc ?? s.arcId ?? null,
    choices: Array.isArray(s.choices) ? s.choices.map((c, i) => toPlayerChoice(s, c, i, arcMap, storyletMap)) : [],
    effects: Array.isArray(s.effects) ? s.effects : [],
    requirements: Array.isArray(s.requirements) ? s.requirements : [],
    tags: Array.isArray(s.tags) ? s.tags : [],
    ...(Array.isArray(s.clueIds) && s.clueIds.length ? { clueIds: s.clueIds } : {}),
    ...(s.miniGameRef || s.minigameRef ? { miniGameRef: s.miniGameRef ?? s.minigameRef } : {}),
  };
}

export function toPlayerClue(c: StudioClue): PlayerClue {
  const category =
    c.category ??
    (Array.isArray(c.keywords) && c.keywords.length ? c.keywords[0] : 'General');
  const hints =
    Array.isArray(c.hints) && c.hints.length
      ? c.hints
      : (c.introduction ? [c.introduction] : []);
  return {
    id: c.id,
    name: c.name ?? c.title ?? 'Unnamed Clue',
    description: c.description ?? c.writeup ?? '',
    category,
    discoveredAt: null,
    relatedStorylets: Array.isArray(c.relatedStorylets) ? c.relatedStorylets : [],
    relatedClues: Array.isArray(c.relatedClues) ? c.relatedClues : [],
    hints,
    ...(c.miniGameRef ? { miniGameRef: c.miniGameRef } : {}),
  };
}

function toRewardsArray(primaryId?: string | null, extra?: any[]): PlayerReward[] {
  const out: PlayerReward[] = [];
  if (primaryId) out.push({ type: 'unlock_storylet', storylet: primaryId });
  if (Array.isArray(extra)) {
    for (const r of extra) {
      if (!r || typeof r !== 'object') continue;
      if (r.type === 'unlock_storylet' && r.storylet) out.push({ type: 'unlock_storylet', storylet: r.storylet });
      else if (r.type === 'set_flag' && r.flag != null && typeof r.value === 'boolean') out.push({ type: 'set_flag', flag: r.flag, value: r.value });
      else if (r.type === 'add_clue' && r.clue) out.push({ type: 'add_clue', clue: r.clue });
    }
  }
  return out;
}

export function toPlayerMinigame(m: StudioMinigame): PlayerMinigame {
  const { type, puzzleType, cognitiveType } = mapTemplateToType(m.template);
  const params = m.params ?? {};
  const timeLimit = Number(m.timeLimit ?? params.timeLimit ?? 60) || 60;
  const maxAttempts = (m.maxAttempts ?? params.maxAttempts ?? null) as number | null;

  const config: Record<string, any> = { ...params };
  if (puzzleType) config.puzzleType = puzzleType;
  if (cognitiveType) config.cognitiveType = cognitiveType;

  return {
    id: m.id,
    name: m.name ?? 'Mini-game',
    description: m.description ?? '',
    type,
    difficulty: (m.difficulty ?? 'easy') as 'easy'|'medium'|'hard',
    timeLimit,
    maxAttempts,
    relatedStorylets: Array.isArray(m.relatedStorylets) ? m.relatedStorylets : [],
    relatedClues: Array.isArray(m.relatedClues) ? m.relatedClues : [],
    config,
    rewards: {
      success: toRewardsArray(m.successStoryletId, m.successRewards),
      failure: toRewardsArray(m.failureStoryletId, m.failureRewards),
    },
  };
}