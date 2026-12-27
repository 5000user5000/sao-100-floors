// 走過去也看得見。只轉鏡頭，不轉人，也不算做過走近才有的小事。
const LINES = {
  stile: ['一段石牆，沒有圍住什麼。兩邊都有踏板，可以翻過去。', '下雨了，牆的兩邊一樣濕。'],
  cairn: ['一疊石頭，疊得比你高。上面夾著一條布。', '下著雨，石頭一顆都沒有滑下來。'],
  cart: ['一輛壞掉的車。掉下來的輪子，就靠在旁邊。', '壞掉的車停在雨裡，還沒有人來修。'],
  spring: ['石頭圍成的水槽，水是滿的。', '雨落進水槽裡。水本來就是滿的。'],
  pole: ['木桿上綁著四條布，四種顏色。', '下雨了，那幾條布還在飄。'],
  doorway: ['只剩一個門框，房子不見了。', '雨從門的這一邊，下到那一邊。'],
  camp: ['有人在這裡生過火。', '下雨，沒有人。給人坐的兩根木頭還在。'],
  shrine: ['小石龕裡點著一盞燈。', '下著雨，裡面的燈還亮著。'],
  chair: ['一張椅子，背對著路。', '椅子濕了，今天沒有人坐。'],
};

const STANDOFF = '狼走到泥塘邊就停了。母豬站著，牠不敢再往前。';

function ahead(player, spot) {
  const dx = spot.x - player.x;
  if (Math.abs(dx) > 24) return false;
  const dy = spot.y - player.y;
  const d2 = dx * dx + dy * dy;
  return d2 > 100 && d2 <= 576 && dx * Math.cos(player.heading) + dy * Math.sin(player.heading) > 0;
}

export function glanceAt(spots, { fight, fauna, isTouch, say, hud, view }) {
  const canLook = () => !(hud.messageSeconds > 0) && !hud.waiting?.line && !fight.move && !fight.slide && (isTouch || !fight.isDrawn) && !fight.isBusy && !fauna.isThreatening;
  // 鏡頭正看著背後（回頭看牠）：轉二十五度也看不到前面的東西，先不出
  const isInFront = ({ yaw }, spot, player) => yaw === undefined || (spot.x - player.x) * Math.cos(yaw) + (spot.y - player.y) * Math.sin(yaw) > 0;
  const left = spots.filter(spot => Object.hasOwn(LINES, spot.kind));
  let hasSeen = false;
  return (player, now) => {
    if (player.seat || player.isDown || player.isDrinking) return null;
    const scene = fauna.pond?.passing; // 路過時塘邊那一幕（mud-pond.js）：遠一點也出，一次對峙說一次
    if (!scene) hasSeen = false;
    else if (!hasSeen && canLook() && isInFront(view, scene, player))
      return {
        text: '看一眼',
        canLook,
        act() {
          if (hasSeen || !canLook()) return;
          hasSeen = true;
          if (!fight.isStill) view.lookAside(scene);
          say('', STANDOFF, 4);
        },
      };
    for (const spot of left) {
      if (!ahead(player, spot) || !isInFront(view, spot, player)) continue;
      if (!canLook()) return null;
      return {
        text: '看一眼',
        canLook,
        act() {
          const i = left.indexOf(spot);
          if (i < 0 || !canLook() || !ahead(player, spot)) return;
          left.splice(i, 1);
          if (!fight.isStill) view.lookAside(spot);
          say('', LINES[spot.kind][now.isRaining ? 1 : 0], 4);
        },
      };
    }
    return null;
  };
}
