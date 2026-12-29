// 把規則裡的數字排成 floors/floor-093/design-spec.yaml 的 combat 段落。數值表由它產生，spec.test.mjs 再逐行比對：改了一邊忘了另一邊，就會報錯。
// 傷害是玩家 HP 上限的百分比（這裡的玩家是 100）。guard_ratio：擋住之後還會受到幾成；opening_s：彈開換到幾秒破綻，null 是彈不開。
const tidy = v => (typeof v === 'number' ? +v.toFixed(3) : v),
  cell = v => (typeof v === 'string' ? `"${v}"` : Array.isArray(v) ? `[${v.map(cell).join(', ')}]` : `${tidy(v)}`),
  row = o =>
    `{${Object.entries(o)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => `${k}: ${cell(v)}`)
      .join(', ')}}`,
  list = rows => rows.map(o => `      - ${row(o)}`);

// 打得到的範圍：扇形寫角度，直線寫寬度，繞一圈是 360 度
const area = m => {
  const line = m.shape === 'line' || (!m.shape && (m.width || m.lane)),
    arc = m.shape === 'ring' ? 360 : m.half && m.half * 2;
  return { reach_m: m.reach, arc_deg: line ? undefined : arc || undefined, width_m: line ? (m.width ?? m.lane) * 2 : undefined };
};
const rest = m => ({ opening_s: m.parried ?? null, recover_s: m.recover });

// 只有這幾招才有的數字：反斬 [前兆, 傷害, guard_ratio]、每多一具分身加多少、熄燈幾秒、根紋幾圈與間隔
const EXTRA = {
  stance: M => ({ riposte: [M.riposte.tele, M.riposte.dmg, M.riposte.guard], riposte_opening_s: M.riposte.parried }),
  echo: M => ({ per_clone_pct: M.echo.each }),
  shadow: M => ({ dark_s: M.shadow.dark }),
  embrace: M => ({ rings: M.embrace.rings, ring_gap_s: M.embrace.gap }),
};

export function specLines({ CFG, FINALE, SWORDS, ARMOURS, KIT, SHADE, MIMIC, KINDS, LEAD, BEASTS, GOLEM, BULWARK }) {
  const { boss: B, moves: M, attack: A, guard: G, dodge: D, switch: W, items: I } = CFG,
    name = k => M[k].name ?? M[M[k].of].name,
    phases = k =>
      [0, 1, 2, 3]
        .filter(i => k in B.pick[i] || B.combos[i].flat().includes(k) || CFG.due.some(d => d.bar === i && d.k === k))
        .map(i => i + 1),
    chain = k => {
      const l = [k];
      while (M[l.at(-1)].then) l.push(M[l.at(-1)].then);
      return l.map(x => M[x]);
    },
    plain = Object.keys(M).filter(k => !M[k].of && !M[k].art && !['finale', 'wild'].includes(k)),
    arts = Object.keys(M).filter(k => M[k].art);
  return [
    'combat:',
    '  player:  # 試玩版的玩家，HP 100',
    `    attack: ${row({ combo_damage: A.combo.map(c => c.dmg), combo_s: A.combo.map(c => c.t), reach_m: A.range })}`,
    `    guard: ${row({ parry_window_s: G.parry })}`,
    `    dodge: ${row({ distance_m: D.dist, duration_s: D.t, invincible_s: [D.from, D.to] })}`,
    `    switch: ${row({ window_s: W.window, range_m: W.range, cooldown_s: W.cooldown, heal_pct: W.heal })}`,
    `    potion: ${row({ count: I.potion.n, heal_pct: I.potion.heal * 100, over_s: I.potion.over, use_s: I.potion.t })}`,
    `    crystal: ${row({ count: I.crystal.n, heal_pct: I.crystal.heal * 100, use_s: I.crystal.t })}`,
    '    skills:  # 倍率以普通攻擊的平均一擊為 1',
    ...list(
      Object.entries(CFG.skills).map(([id, s]) => ({ id, name_zh: s.name, duration_s: s.t, hits: s.hits.map(h => [h[0], h[1]]) })),
    ),
    '  boss:  # 三人小隊的試玩版。四個階段依序是血條 10–8、7–5、4–2、1',
    `    hp_by_phase: ${cell(B.hp)}`,
    `    damage_mult_by_phase: ${cell(B.power)}`,
    `    main_root: ${row({ opening_s: CFG.root.time, again_s: CFG.root.again, hp_by_phase: CFG.root.hp.slice(0, 3) })}`,
    `    halo_dim_s: ${B.dim}`,
    `    flower_sleep: ${row({ rescue_s: CFG.sleep.time, root_hp: CFG.sleep.rootHp, power_pct_per_stake: CFG.sleep.power * 100 })}`,
    `    afterimage: ${row({ delay_s: CFG.ghost.delay, damage_ratio: CFG.ghost.dmg })}`,
    `    single_combat: ${row({ phases: CFG.duel.bars.map(b => b + 1), at_hp_pct: CFG.duel.at * 100, time_s: CFG.duel.time, openings: CFG.duel.need })}`,
    `    anti_hero: ${row({ every_s: CFG.hero.every, max_layers: CFG.hero.most, damage_pct: CFG.hero.dmg * 100, gap_pct: CFG.hero.gap * 100, rate_pct: CFG.hero.rate * 100 })}`,
    '    moves:  # hits：連斬的每一劍 [前兆, 傷害, guard_ratio]；dims：打完光環轉暗',
    ...list(
      plain.map(k => {
        const c = chain(k),
          m = c[0],
          end = c.at(-1);
        return {
          id: k, name_zh: name(k), phases: phases(k), telegraph_s: m.tele, ...area(m),
          ...(c.length > 1
            ? { hits: c.map(x => [x.tele, x.dmg, x.guard]) }
            : { damage_pct: m.dmg, guard_ratio: m.guard, knockback_m: m.knock }),
          ...rest(end), dims: end.dim, ...(EXTRA[k]?.(M) ?? {}),
        };
      }),
    ),
    '    arts:  # 四招連擊。strings：每一串 [第一劍在第幾秒, 幾劍, 隔幾秒]；shock：震波 [傷害, 滾到幾公尺]；last：最後一擊 [傷害, guard_ratio, 距離, 角度]',
    ...list(
      arts.map(k => {
        const m = M[k],
          z = { ...m, ...m.last };
        return {
          id: k, name_zh: m.name, phases: phases(k), telegraph_s: m.tele, strings: m.strings, damage_pct: m.dmg, guard_ratio: m.guard,
          ...area(m), last: [z.dmg, z.guard, z.reach, z.half * 2], ...rest(m),
          shock: m.shock && [m.shock.dmg, m.shock.r],
        };
      }),
    ),
    '    must_use:  # 血量剩幾成時一定出一次；出完以前血停在 hold',
    ...list(CFG.due.map(d => ({ id: d.k, phase: d.bar + 1, at_hp_pct: d.at * 100, hold_hp_pct: d.hold * 100 }))),
    '    finale:  # 花落之日。heavy：每組的第四劍',
    `      damage: ${row({ damage_pct: M.finale.dmg, guard_ratio: M.finale.guard, heavy: [M.finale4.dmg, M.finale4.guard] })}`,
    `      beats_s: ${cell(FINALE.beats)}`,
    `      gaps_s: ${cell(FINALE.gap)}`,
    `      thirteenth: ${row({ raise_s: FINALE.raise, caught_opening_s: FINALE.caught })}`,
    `      crack_s: ${FINALE.crack}`,
    `      swords: ${cell(SWORDS)}`,
    '  empty_armours:',
    `    hp: ${cell(ARMOURS.hp)}`,
    '    moves:  # hits：[出手後幾秒, 傷害]',
    ...list(
      KIT.flatMap((kit, i) =>
        kit.moves.map(n => {
          const m = ARMOURS.moves[n];
          return {
            order: i + 1, name_zh: m.move, telegraph_s: m.tele, ...area(m), hits: m.hits ?? [[0, m.dmg]], guard_ratio: m.guard, ...rest(m),
          };
        }),
      ),
    ),
    '  petal_shades:',
    `    telegraph_s: ${row({ first: SHADE.first, copy: SHADE.tele })}`,
    '    moves:',
    ...list(
      Object.values(MIMIC).map(m => ({
        name_zh: m.move, own: !!m.own, telegraph_s: m.tele, ...area(m), hits: m.hits, guard_ratio: m.guard, opening_s: m.parried ?? null,
      })),
    ),
    '  beasts:',
    '    kinds:',
    ...list([
      ...Object.entries(KINDS).map(([id, k]) => ({ id, name_zh: k.name, hp: k.hp, speed_m_s: k.speed, moves: k.moves })),
      { id: 'wolf-lead', name_zh: '帶頭的寄櫻狼', hp: LEAD.hp, speed_m_s: KINDS.wolf.speed, moves: LEAD.moves },
    ]),
    '    moves:',
    ...list(
      Object.entries(BEASTS).map(([id, m]) => ({
        id, name_zh: m.move, telegraph_s: m.tele, ...area(m), hits: m.hits, guard_ratio: m.guard, opening_s: m.parried ?? null,
      })),
    ),
    '  bulwark:',
    `    hp: ${GOLEM.hp}`,
    `    rockfall: ${row({ every_s: GOLEM.rocks.every, warning_s: GOLEM.rocks.warn, damage_pct: GOLEM.rocks.dmg, times_to_yield: GOLEM.rocks.need })}`,
    '    moves:',
    ...list(Object.entries(BULWARK).map(([id, m]) => ({ id, name_zh: m.move, telegraph_s: m.tele, ...area(m), damage_pct: m.hits[0][1] }))),
  ];
}
