import { NextRequest, NextResponse } from "next/server";
import { drawMenu } from "@/lib/gacha";
import { GACHA_ROLE_IDS, type GachaRole } from "@/lib/gachaRoles";

/**
 * 今日の献立ガチャ。`/api/gacha?roles=main,side,soup&exclude=<videoId>,...`
 * 役割ごとに動画を1本ずつ引いて返す（引けなかった役割は null）。
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const roles = (params.get("roles") ?? GACHA_ROLE_IDS.join(","))
    .split(",")
    .filter((r): r is GachaRole => (GACHA_ROLE_IDS as string[]).includes(r));
  if (roles.length === 0) {
    return NextResponse.json({ error: "roles が正しくありません" }, { status: 400 });
  }
  const exclude = new Set(
    (params.get("exclude") ?? "")
      .split(",")
      .filter((id) => /^[\w-]{1,20}$/.test(id))
      .slice(0, 12),
  );

  try {
    return NextResponse.json({ results: await drawMenu(roles, exclude) });
  } catch (e) {
    console.error("献立ガチャの検索に失敗しました", e);
    return NextResponse.json({ error: "動画の検索に失敗しました" }, { status: 503 });
  }
}
