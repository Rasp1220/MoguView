import { GACHA_ROLES, type GachaRole } from "./gachaRoles";
import { hasIngredients } from "./recipe";
import type { Video } from "./types";
import { searchVideos } from "./videos";

// 人気順の上位この件数からランダムに選ぶ
const POOL_SIZE = 40;
// 1つの役割でこの回数だけ検索に失敗したら諦める
const MAX_FAILURES = 2;

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * 指定した役割の動画を1本ランダムに引く。
 * 料理キーワードをランダムな順に試し、人気順の上位40件から1本選ぶ。
 * 実データで0〜1件しかないキーワードもあるため、見つかるまで全キーワードを試す。
 * 材料が読み取れている動画があれば優先する（そのまま買い物リストに入れられるため）。
 * 検索の失敗は「見つからない」と区別し、続けて失敗したら例外にする（全キーワードぶん待たせない）。
 */
export async function drawVideo(role: GachaRole, excludeIds: Set<string>): Promise<Video | null> {
  const def = GACHA_ROLES.find((r) => r.role === role);
  if (!def) return null;

  let failures = 0;
  let lastError: unknown;
  for (const keyword of shuffle(def.keywords)) {
    let pool: Video[];
    try {
      pool = await searchVideos({ query: keyword, sort: "view_count", limit: POOL_SIZE });
    } catch (e) {
      lastError = e;
      if (++failures >= MAX_FAILURES) throw e;
      continue;
    }
    const candidates = pool.filter((v) => !excludeIds.has(v.videoId));
    if (candidates.length === 0) continue;
    const withRecipe = candidates.filter((v) => hasIngredients(v.recipe));
    const from = withRecipe.length > 0 ? withRecipe : candidates;
    return from[Math.floor(Math.random() * from.length)];
  }
  if (failures > 0) throw lastError;
  return null;
}

/** 複数の役割を同時に引く。同じ動画が重なったときだけ、後の役割を引き直す。 */
export async function drawMenu(
  roles: GachaRole[],
  excludeIds: Set<string>,
): Promise<Partial<Record<GachaRole, Video | null>>> {
  const drawn = await Promise.all(roles.map((role) => drawVideo(role, excludeIds)));
  const used = new Set(excludeIds);
  const results: Partial<Record<GachaRole, Video | null>> = {};
  for (const [i, role] of roles.entries()) {
    let video = drawn[i];
    if (video && used.has(video.videoId)) video = await drawVideo(role, used);
    if (video) used.add(video.videoId);
    results[role] = video;
  }
  return results;
}
