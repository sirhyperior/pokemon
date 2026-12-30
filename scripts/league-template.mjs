import { readFile } from "node:fs/promises";

export async function leagueTemplate(student) {
  const html = await readFile("src/league.html.template", "utf8");
  if (!student) return html;
  return html
    .replace(/<body data-league( data-top-student)?>/, "<body data-league data-top-student data-demo>")
    .replace("포켓몬스터Pt 기라티나 · 포켓몬리그", "전교 1등 · 사천왕 체험전")
    .replace("사천왕과 챔피언에게 도전하세요.", "전교 1등의 포켓몬 네 마리와 승부하세요.")
    .replace("포켓몬리그 <small", "전교 1등 <small")
    .replace('<button type="button" class="sound" id="shop"', '<button class="sound" id="roster">상대 팀</button>\n        <button type="button" class="sound" id="shop"');
}
