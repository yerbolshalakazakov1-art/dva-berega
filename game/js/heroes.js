/* Два Берега: герои, умения, предметы. Все персонажи придуманы для этой игры. */
(function (root) {
  'use strict';
  const DB = root.DB = root.DB || {};
  const Math = DB.math, sq = x => x * x; // одинаковая во всех браузерах, см. det.js
  // Урон: база + рост за ранг + доля атаки + доля силы чар
  const D = (b, p, a, m) => (u, r) => b + p * (r - 1) + (a || 0) * u.atk + (m || 0) * u.ap;
  const n = Math.round;

  const H = {};
  const hero = (id, o) => { o.id = id; H[id] = o; };

  hero('zhernov', {
    name: 'Жернов', role: 'Танк', pos: ['top', 'jungle'], line: 'Каменный мельник. Идёт медленно, но с горы его уже не остановить.', color: '#c9b48a', diff: 1,
    b: { hp: 1540, hpL: 172, mp: 420, mpL: 40, atk: 70, atkL: 5.4, arm: 30, armL: 3.2, mr: 24, mrL: 2, as: .74, range: 2.6, ms: 6.9 }, r: 1.05,
    passive: { name: 'Мелет всё', icon: 'windmill', text: 'После умения следующая атака бьёт дополнительно на 4% максимального здоровья Жернова.' },
    skills: [
      { name: 'Помол', icon: 'spiral', aim: 'self', radius: 5, cd: [7, 6.6, 6.2, 5.8, 5.4], mp: 45, ct: .12, dmg: D(165, 58, .6), kind: 'p', ai: 'near', text: (u, r, d) => `Раскручивает жернова: ${d} урона вокруг и замедление на 35%.`,
        cast(s, u, a, r) { s.fx('spin', { u: u.id, x: u.x, z: u.z, r: 5, c: 'stone' }); s.foes(u, u.x, u.z, 5, t => { s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); s.slow(t, .35, 1.5); }); } },
      { name: 'Тяжёлый бок', icon: 'shield-chevron', aim: 'self', radius: 4.5, cd: [11, 10.5, 10, 9.5, 9], mp: 55, ct: 0, dmg: D(120, 45, .3), kind: 'p', ai: 'shield', text: (u, r, d) => `Щит на ${n(200 + 75 * (r - 1) + u.maxhp * .08)} на 4 секунды. Когда спадает, выбивает мучную пыль: ${d} урона рядом.`,
        cast(s, u, a, r) { s.shield(u, 200 + 75 * (r - 1) + u.maxhp * .08, 4); s.fx('shield', { u: u.id, c: 'stone', t: 4 }); s.later(4, () => { if (u.dead) return; s.fx('burst', { x: u.x, z: u.z, r: 4.5, c: 'flour' }); s.foes(u, u.x, u.z, 4.5, t => s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 })); }); } },
      { name: 'Камень с горы', icon: 'mountains', aim: 'dir', range: 15, width: 2.6, cd: [40, 36, 32], mp: 90, ct: .25, ult: 1, dmg: D(260, 130, .7), kind: 'p', ai: 'engage', text: (u, r, d) => `Катится вперёд, сбивая всех на пути: ${d} урона, враги подлетают на 0,9 секунды.`,
        cast(s, u, a, r) { s.dash(u, a.dx, a.dz, 15, 21, { r: 2.6, roll: 1, tough: 1, hit: t => { s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); s.stun(t, .9, 1); s.fx('burst', { x: t.x, z: t.z, r: 2, c: 'stone' }); }, end: () => { s.fx('slam', { x: u.x, z: u.z, r: 4, c: 'stone' }); } }); } }
    ]
  });

  hero('kesson', {
    name: 'Кессон', role: 'Танк', pos: ['top', 'jungle'], line: 'Водолаз, который поднялся со дна и привёл море с собой.', color: '#d98a4b', diff: 2,
    b: { hp: 1500, hpL: 170, mp: 440, mpL: 42, atk: 72, atkL: 5.7, arm: 27, armL: 3, mr: 24, mrL: 2.2, as: .74, range: 2.7, ms: 6.9 }, r: 1,
    passive: { name: 'Медный шлем', icon: 'shield-checkered', text: 'Раз в 9 секунд полностью гасит вражескую атаку.' },
    skills: [
      { name: 'Якорь', icon: 'anchor', aim: 'dir', range: 13, width: 1.1, cd: [11, 10.4, 9.8, 9.2, 8.6], mp: 50, ct: .28, dmg: D(130, 50, .4, .4), kind: 'm', ai: 'shot', text: (u, r, d) => `Бросает якорь. Первый задетый враг получает ${d} урона и подтягивается к Кессону.`,
        cast(s, u, a, r) { s.proj({ src: u, dx: a.dx, dz: a.dz, speed: 27, range: 13, rad: 1.1, vis: 'anchor', hit: t => { s.deal(u, t, this.dmg(u, r), 'm', { skill: 1 }); s.stun(t, .45); s.pull(t, u.x + a.dx * 2, u.z + a.dz * 2, 26); return true; } }); } },
      { name: 'Всплеск', icon: 'drop-half-bottom', aim: 'self', radius: 5.2, cd: [9, 8.6, 8.2, 7.8, 7.4], mp: 50, ct: .15, dmg: D(145, 52, .4, .4), kind: 'm', ai: 'near', text: (u, r, d) => `Удар воды: ${d} урона вокруг, враги подлетают на 0,6 секунды. Щит за каждого задетого героя.`,
        cast(s, u, a, r) { s.fx('splash', { x: u.x, z: u.z, r: 5.2, c: 'water' }); let k = 0; s.foes(u, u.x, u.z, 5.2, t => { s.deal(u, t, this.dmg(u, r), 'm', { skill: 1 }); s.stun(t, .6, 1); if (t.type === 'hero') k++; }); if (k) { s.shield(u, k * (90 + 35 * r), 3); s.fx('shield', { u: u.id, c: 'water', t: 3 }); } } },
      { name: 'Девятый вал', icon: 'waves', aim: 'dir', range: 21, width: 5.5, cd: [42, 38, 34], mp: 100, ct: .35, ult: 1, dmg: D(260, 120, .4, .7), kind: 'm', ai: 'big', text: (u, r, d) => `Поднимает волну: ${d} урона, враги отброшены назад и замедлены на 40%.`,
        cast(s, u, a, r) { s.proj({ src: u, dx: a.dx, dz: a.dz, speed: 17, range: 21, rad: 5, pierce: 1, vis: 'wave', hit: t => { s.deal(u, t, this.dmg(u, r), 'm', { skill: 1 }); s.pull(t, t.x + a.dx * 5, t.z + a.dz * 5, 16); s.slow(t, .4, 1.6); } }); } }
    ]
  });

  hero('kochet', {
    name: 'Кочет', role: 'Боец', pos: ['top', 'jungle'], line: 'Рыцарь с петушиным гребнем. Будит врагов раньше рассвета.', color: '#e2503f', diff: 1,
    b: { hp: 1320, hpL: 132, mp: 380, mpL: 36, atk: 70, atkL: 5.4, arm: 24, armL: 2.8, mr: 22, mrL: 1.8, as: .86, range: 2.8, ms: 7.2 }, r: .9,
    passive: { name: 'Шпоры', icon: 'bird', text: 'Каждая третья атака наносит на 40% больше урона и лечит на 4% максимального здоровья.' },
    skills: [
      { name: 'Наскок', icon: 'caret-double-right', aim: 'dir', range: 7.5, width: 2.2, cd: [8.5, 8, 7.5, 7, 6.5], mp: 40, ct: 0, dmg: D(115, 45, .6), kind: 'p', ai: 'dashin', text: (u, r, d) => `Прыгает вперёд и бьёт алебардой: ${d} урона и замедление на 30%.`,
        cast(s, u, a, r) { s.dash(u, a.dx, a.dz, 7.5, 24, { hop: 1, end: () => { s.fx('slam', { x: u.x, z: u.z, r: 3.2, c: 'red' }); s.foes(u, u.x, u.z, 3.4, t => { s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); s.slow(t, .3, 1.4); }); } }); } },
      { name: 'Вихрь перьев', icon: 'feather', aim: 'self', radius: 4.6, cd: [7.5, 7.1, 6.7, 6.3, 5.9], mp: 45, ct: .1, dmg: D(80, 34, .5), kind: 'p', ai: 'near', text: (u, r, d) => `Два круговых удара по ${d} урона. Лечит на 25% урона по героям.`,
        cast(s, u, a, r) { const hit = () => { if (u.dead) return; s.fx('spin', { u: u.id, x: u.x, z: u.z, r: 4.6, c: 'red' }); s.foes(u, u.x, u.z, 4.6, t => { const d = s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); s.heal(u, u, d * (t.type === 'hero' ? .25 : .05)); }); }; hit(); s.later(.38, hit); } },
      { name: 'Третьи петухи', icon: 'sun-horizon', aim: 'self', radius: 6, cd: [44, 40, 36], mp: 80, ct: .3, ult: 1, dmg: D(120, 60, .4), kind: 'p', ai: 'steroid', text: (u, r, d) => `Крик глушит врагов рядом на 0,7 секунды (${d} урона). На 7 секунд: атака +${20 + 5 * r}%, скорость атаки +35%, бег +20%.`,
        cast(s, u, a, r) { s.fx('shout', { x: u.x, z: u.z, r: 6, c: 'gold' }); s.foes(u, u.x, u.z, 6, t => { s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); s.stun(t, .7); }); s.buff(u, 'rooster', 7, { atkp: .2 + .05 * r, asp: .35, ms: .2, ls: .06 }); } }
    ]
  });

  hero('mol', {
    name: 'Моль', role: 'Убийца', pos: ['jungle', 'top'], line: 'Бумажный плащ, две иглы и ни одного лишнего звука.', color: '#b9a6d9', diff: 3,
    b: { hp: 1160, hpL: 112, mp: 380, mpL: 36, atk: 71, atkL: 6, arm: 20, armL: 2.3, mr: 20, mrL: 1.7, as: .92, range: 2.5, ms: 7.5 }, r: .8,
    passive: { name: 'Из складок', icon: 'butterfly', text: 'После 4 секунд вне боя первая атака наносит на 70% больше урона.' },
    skills: [
      { name: 'Порх', icon: 'wind', aim: 'dir', range: 8, width: 1.8, cd: [8, 7.6, 7.2, 6.8, 6.4], mp: 35, ct: 0, dmg: D(130, 48, .65), kind: 'p', ai: 'dashin', text: (u, r, d) => `Пролетает сквозь врагов: ${d} урона. Убийство или помощь сразу сбрасывает перезарядку.`,
        cast(s, u, a, r) { s.fx('puff', { x: u.x, z: u.z, c: 'violet' }); s.dash(u, a.dx, a.dz, 8, 34, { r: 1.8, ghost: 1, hit: t => s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }) }); } },
      { name: 'Веер игл', icon: 'arrows-out', aim: 'dir', range: 8.5, cone: 56, cd: [6.5, 6.1, 5.7, 5.3, 4.9], mp: 40, ct: .1, dmg: D(120, 42, .5), kind: 'p', ai: 'shot', text: (u, r, d) => `Бросает иглы веером: ${d} урона и замедление на 30%.`,
        cast(s, u, a, r) { s.fx('needles', { x: u.x, z: u.z, dx: a.dx, dz: a.dz, r: 8.5, ang: 56, c: 'violet' }); s.cone(u, a.dx, a.dz, 8.5, 56, t => { s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); s.slow(t, .3, 1.3); }); } },
      { name: 'Тысяча крыл', icon: 'moon-stars', aim: 'unit', range: 11, cd: [36, 32, 28], mp: 80, ct: 0, ult: 1, dmg: D(220, 110, .8), kind: 'p', ai: 'execute', text: (u, r, d) => `Рассыпается стаей и возникает за спиной врага: ${d} урона и ещё 20% недостающего здоровья цели.`,
        cast(s, u, a, r) { const t = a.t; s.fx('moths', { x: u.x, z: u.z, tx: t.x, tz: t.z }); s.status(u, 'gone', .45); s.later(.42, () => { if (u.dead) return; if (t.dead) return; const l = Math.hypot(t.x - u.x, t.z - u.z) || 1; u.x = t.x + (t.x - u.x) / l * 1.6; u.z = t.z + (t.z - u.z) / l * 1.6; DB.map.clampWalk(u, .6); u.warp = 1; s.face(u, t); s.fx('slash', { x: t.x, z: t.z, c: 'violet', big: 1 }); s.deal(u, t, this.dmg(u, r) + (t.maxhp - t.hp) * .2, 'p', { skill: 1 }); if (!t.dead) s.attackCmd(u, t); }); } }
    ]
  });

  hero('luchina', {
    name: 'Лучина', role: 'Маг', pos: ['mid'], line: 'Зажигает фонари на обоих берегах. Иногда вместе с берегом.', color: '#ffb23e', diff: 2,
    b: { hp: 1060, hpL: 96, mp: 580, mpL: 60, atk: 52, atkL: 3, arm: 18, armL: 2, mr: 22, mrL: 1.7, as: .8, range: 8.6, ms: 6.9 }, r: .75, missile: 'ember',
    passive: { name: 'Тлеет', icon: 'campfire', text: 'Умения поджигают героев: за 3 секунды сгорает 5% их максимального здоровья.' },
    skills: [
      { name: 'Искра', icon: 'fire', aim: 'dir', range: 13, width: 1, cd: [5.6, 5.3, 5, 4.7, 4.4], mp: 50, ct: .2, dmg: D(185, 60, 0, .75), kind: 'm', ai: 'shot', text: (u, r, d) => `Огненный шар взрывается при попадании: ${d} урона по области.`,
        cast(s, u, a, r) { const boom = (x, z) => { s.fx('fire', { x, z, r: 3 }); s.foes(u, x, z, 3, t => s.deal(u, t, this.dmg(u, r), 'm', { skill: 1 })); }; s.proj({ src: u, dx: a.dx, dz: a.dz, speed: 24, range: 13, rad: .95, vis: 'fireball', hit: (t, p) => { boom(p.x, p.z); return true; }, end: p => boom(p.x, p.z) }); } },
      { name: 'Круг жара', icon: 'sun', aim: 'point', range: 11, radius: 4, cd: [10.5, 10, 9.5, 9, 8.5], mp: 70, ct: .2, dmg: D(42, 14, 0, .17), kind: 'm', ai: 'zone', text: (u, r, d) => `Раскаляет землю на 3 секунды: ${d} урона каждые полсекунды, замедление на 30%.`,
        cast(s, u, a, r) { s.zone({ src: u, x: a.x, z: a.z, rad: 4, life: 3, every: .5, vis: 'heat', tick: t => { s.deal(u, t, this.dmg(u, r), 'm', { skill: 1, dot: 1 }); s.slow(t, .3, .7); } }); } },
      { name: 'Полдень', icon: 'lighthouse', aim: 'dir', range: 25, width: 3.4, cd: [38, 34, 30], mp: 110, ct: .1, ult: 1, dmg: D(410, 185, 0, 1.2), kind: 'm', ai: 'big', text: (u, r, d) => `Луч полуденного солнца через всю линию: ${d} урона. Сначала появляется полоса, потом удар.`,
        cast(s, u, a, r) { s.line({ src: u, x: u.x, z: u.z, dx: a.dx, dz: a.dz, len: 25, wid: 3.4, delay: .75, vis: 'noon', hit: t => s.deal(u, t, this.dmg(u, r), 'm', { skill: 1 }) }); } }
    ]
  });

  hero('sych', {
    name: 'Сыч', role: 'Маг', pos: ['mid'], line: 'Старый звонарь. Слышит шаги за три лощины и отвечает набатом.', color: '#7fb7c9', diff: 2,
    b: { hp: 1160, hpL: 110, mp: 560, mpL: 58, atk: 53, atkL: 3, arm: 19, armL: 2, mr: 22, mrL: 1.8, as: .78, range: 8.4, ms: 6.8 }, r: .8, missile: 'note',
    passive: { name: 'Отголосок', icon: 'speaker-high', text: 'После умения следующая атака звенит: дополнительный магический урон.' },
    skills: [
      { name: 'Набат', icon: 'bell-ringing', aim: 'point', range: 12, radius: 3.6, cd: [9.5, 9, 8.5, 8, 7.5], mp: 60, ct: .2, dmg: D(165, 55, 0, .68), kind: 'm', ai: 'zone', text: (u, r, d) => `Через мгновение на землю падает колокол: ${d} урона и оглушение на 0,9 секунды.`,
        cast(s, u, a, r) { s.zone({ src: u, x: a.x, z: a.z, rad: 3.6, delay: .7, vis: 'bell', boom: t => { s.deal(u, t, this.dmg(u, r), 'm', { skill: 1 }); s.stun(t, .9); } }); } },
      { name: 'Эхо', icon: 'waveform', aim: 'unit', range: 10.5, cd: [6.2, 5.9, 5.6, 5.3, 5], mp: 50, ct: .15, dmg: D(135, 46, 0, .56), kind: 'm', ai: 'shot', text: (u, r, d) => `Звук скачет между врагами, до 4 прыжков по ${d} урона.`,
        cast(s, u, a, r) { let left = 4; const seen = new Set(); const jump = (from, t) => s.proj({ src: u, x: from.x, z: from.z, target: t, speed: 24, vis: 'echo', hit: () => { seen.add(t.id); s.deal(u, t, this.dmg(u, r), 'm', { skill: 1 }); if (--left <= 0) return true; let b = null, bd = 49; s.foes(u, t.x, t.z, 7, q => { if (seen.has(q.id)) return; const d = sq(q.x - t.x) + sq(q.z - t.z) - (q.type === 'hero' ? 20 : 0); if (d < bd) { bd = d; b = q; } }); if (b) jump(t, b); return true; } }); jump(u, a.t); } },
      { name: 'Благовест', icon: 'circles-three-plus', aim: 'self', radius: 7.5, cd: [42, 38, 34], mp: 110, ct: .25, ult: 1, dmg: D(165, 75, 0, .5), kind: 'm', ai: 'big', text: (u, r, d) => `Три волны звона вокруг Сыча: каждая наносит ${d} урона и замедляет на 40%.`,
        cast(s, u, a, r) { for (let i = 0; i < 3; i++) s.later(i * .6, () => { if (u.dead) return; s.fx('toll', { x: u.x, z: u.z, r: 7.5, c: 'teal', i }); s.foes(u, u.x, u.z, 7.5, t => { s.deal(u, t, this.dmg(u, r), 'm', { skill: 1 }); s.slow(t, .4, .9); }); }); } }
    ]
  });

  hero('ostroga', {
    name: 'Острога', role: 'Стрелок', pos: ['bot'], line: 'Рыбачка с гарпунным ружьём. Крупная рыба её не пугает.', color: '#4fb39a', diff: 1,
    b: { hp: 1110, hpL: 103, mp: 400, mpL: 38, atk: 73, atkL: 6.3, arm: 18, armL: 2.1, mr: 20, mrL: 1.6, as: .86, asL: .02, range: 9.4, ms: 6.9 }, r: .75, missile: 'dart',
    passive: { name: 'Зазубрины', icon: 'fish', text: 'Каждая атака по той же цели бьёт на 4% сильнее, до 20%.' },
    skills: [
      { name: 'Гарпун', icon: 'arrow-line-right', aim: 'dir', range: 15, width: .9, cd: [7.2, 6.8, 6.4, 6, 5.6], mp: 45, ct: .22, dmg: D(140, 48, .75), kind: 'p', ai: 'shot', text: (u, r, d) => `Пробивает всех насквозь: ${d} урона и замедление на 35%.`,
        cast(s, u, a, r) { s.proj({ src: u, dx: a.dx, dz: a.dz, speed: 32, range: 15, rad: .95, pierce: 1, vis: 'harpoon', hit: t => { s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); s.slow(t, .35, 1.2); } }); } },
      { name: 'Отлив', icon: 'arrows-clockwise', aim: 'dir', range: 5.5, cd: [11, 10.4, 9.8, 9.2, 8.6], mp: 40, ct: 0, ai: 'kite', text: (u, r) => `Перекат. На 3 секунды скорость атаки +${40 + 8 * r}%.`,
        cast(s, u, a, r) { s.dash(u, a.dx, a.dz, 5.5, 20, { roll: 1 }); s.buff(u, 'ebb', 3, { asp: .4 + .08 * r }); u.acd = 0; } },
      { name: 'Путина', icon: 'fish-simple', aim: 'self', cd: [42, 38, 34], mp: 90, ct: .1, ult: 1, ai: 'steroid', text: (u, r) => `7 секунд каждый выстрел цепляет ещё двух врагов рядом (70% урона). Атака +${15 + 5 * r}%, дальность +1,5.`,
        cast(s, u, a, r) { s.fx('shout', { x: u.x, z: u.z, r: 4, c: 'teal' }); s.buff(u, 'multi', 7, { atkp: .15 + .05 * r, range: 1.5 }); } }
    ]
  });

  hero('pustelga', {
    name: 'Пустельга', role: 'Стрелок', pos: ['bot'], line: 'Лучница, которая ловит ветер и спускает его с тетивы.', color: '#e8c15a', diff: 2,
    b: { hp: 1060, hpL: 96, mp: 400, mpL: 38, atk: 68, atkL: 6.2, arm: 18, armL: 2, mr: 20, mrL: 1.6, as: .9, asL: .02, range: 9.8, ms: 7 }, r: .72, missile: 'arrow',
    passive: { name: 'Попутный ветер', icon: 'wind', text: 'Каждая пятая атака ускоряет бег на 25% на 2 секунды.' },
    skills: [
      { name: 'Стрела ветра', icon: 'arrow-up-right', aim: 'dir', range: 21, width: 1, cd: [8.2, 7.8, 7.4, 7, 6.6], mp: 50, ct: .32, dmg: D(150, 52, .8), kind: 'p', ai: 'shot', text: (u, r, d) => `Дальний выстрел по первому герою: ${d} урона, вдали до 40% больше.`,
        cast(s, u, a, r) { const x0 = u.x, z0 = u.z; s.proj({ src: u, dx: a.dx, dz: a.dz, speed: 36, range: 21, rad: 1, vis: 'gale', heroOnly: 1, hit: t => { const k = 1 + .4 * Math.min(1, Math.hypot(t.x - x0, t.z - z0) / 18); s.deal(u, t, this.dmg(u, r) * k, 'p', { skill: 1 }); s.fx('burst', { x: t.x, z: t.z, r: 2, c: 'gold' }); return true; } }); } },
      { name: 'Вираж', icon: 'arrow-bend-up-right', aim: 'dir', range: 6.2, cd: [10.5, 10, 9.5, 9, 8.5], mp: 45, ct: 0, dmg: D(55, 25, .45), kind: 'p', ai: 'kite', text: (u, r, d) => `Скользит в сторону и выпускает по стреле в трёх ближайших врагов: ${d} урона.`,
        cast(s, u, a, r) { s.dash(u, a.dx, a.dz, 6.2, 23, { hop: 1, end: () => { const l = []; s.foes(u, u.x, u.z, u.range + 1.5, t => l.push(t)); l.sort((p, q) => (q.type === 'hero') - (p.type === 'hero') || Math.hypot(p.x - u.x, p.z - u.z) - Math.hypot(q.x - u.x, q.z - u.z)); l.slice(0, 3).forEach(t => s.proj({ src: u, target: t, speed: 30, vis: 'arrow', hit: () => { s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); return true; } })); } }); } },
      { name: 'Пике', icon: 'arrows-down-up', aim: 'point', range: 15, radius: 5, cd: [40, 36, 32], mp: 95, ct: .1, ult: 1, dmg: D(105, 48, .4), kind: 'p', ai: 'big', text: (u, r, d) => `Взмывает в небо и осыпает область стрелами: 5 залпов по ${d} урона, замедление на 30%.`,
        cast(s, u, a, r) { s.status(u, 'air', .9); s.fx('puff', { x: u.x, z: u.z, c: 'gold' }); s.zone({ src: u, x: a.x, z: a.z, rad: 5, wait: .45, life: 1.6, every: .32, vis: 'rain', tick: t => { s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); s.slow(t, .3, .6); } }); } }
    ]
  });

  hero('lipa', {
    name: 'Липа', role: 'Поддержка', pos: ['sup'], line: 'Дерево, которому надоело стоять на месте. Лечит, пока не разозлят.', color: '#8fc75a', diff: 1,
    b: { hp: 1190, hpL: 108, mp: 540, mpL: 55, atk: 52, atkL: 3, arm: 21, armL: 2.3, mr: 24, mrL: 2, as: .78, range: 8, ms: 6.9 }, r: .85, missile: 'leaf',
    passive: { name: 'Тень кроны', icon: 'tree', text: 'Союзные герои рядом понемногу восстанавливают здоровье.' },
    skills: [
      { name: 'Корни', icon: 'plant', aim: 'dir', range: 12.5, width: 1.1, cd: [9.5, 9, 8.5, 8, 7.5], mp: 55, ct: .22, dmg: D(120, 42, 0, .5), kind: 'm', ai: 'shot', text: (u, r, d) => `Корень бежит по земле и держит первого врага ${(1.1 + .1 * r).toFixed(1).replace('.', ',')} секунды: ${d} урона.`,
        cast(s, u, a, r) { s.proj({ src: u, dx: a.dx, dz: a.dz, speed: 21, range: 12.5, rad: 1.1, vis: 'root', hit: t => { s.deal(u, t, this.dmg(u, r), 'm', { skill: 1 }); s.status(t, 'root', 1.1 + .1 * r); s.fx('roots', { u: t.id, t: 1.1 + .1 * r }); return true; } }); } },
      { name: 'Липовый цвет', icon: 'flower', aim: 'self', radius: 8, cd: [10, 9.5, 9, 8.5, 8], mp: 75, ct: .15, ai: 'heal', heal: D(120, 45, 0, .5), text: (u, r) => `Лечит союзников вокруг на ${n(120 + 45 * (r - 1) + .5 * u.ap)} и ускоряет их на 20%.`,
        cast(s, u, a, r) { s.fx('bloom', { x: u.x, z: u.z, r: 8 }); s.pals(u, u.x, u.z, 8, t => { s.heal(u, t, this.heal(u, r)); s.buff(t, 'bloom', 1.6, { ms: .2 }); }); } },
      { name: 'Роща', icon: 'tree-evergreen', aim: 'point', range: 8, radius: 7, cd: [48, 44, 40], mp: 120, ct: .25, ult: 1, ai: 'bigheal', heal: D(42, 20, 0, .14), text: (u, r) => `Выращивает рощу на 5 секунд: союзники получают ${n(42 + 20 * (r - 1) + .14 * u.ap)} здоровья каждые полсекунды, враги замедлены на 35%.`,
        cast(s, u, a, r) { s.zone({ src: u, x: a.x, z: a.z, rad: 7, life: 5, every: .5, vis: 'grove', tick: t => s.slow(t, .35, .7), pal: t => s.heal(u, t, this.heal(u, r)) }); } }
    ]
  });

  hero('samovar', {
    name: 'Самовар', role: 'Поддержка', pos: ['sup'], line: 'Ходит, кипит, угощает. Обижать хозяина не советует.', color: '#f0a93a', diff: 1,
    b: { hp: 1450, hpL: 146, mp: 480, mpL: 48, atk: 58, atkL: 3.8, arm: 25, armL: 2.8, mr: 25, mrL: 2.2, as: .76, range: 2.7, ms: 7 }, r: .95,
    passive: { name: 'Угли', icon: 'thermometer-hot', text: 'Обжигает каждого, кто бьёт его вблизи.' },
    skills: [
      { name: 'Кипяток', icon: 'drop', aim: 'dir', range: 7.5, cone: 62, cd: [7.5, 7.1, 6.7, 6.3, 5.9], mp: 45, ct: .2, dmg: D(145, 52, .3, .5), kind: 'm', ai: 'shot', text: (u, r, d) => `Плещет кипятком перед собой: ${d} урона и замедление на 30%.`,
        cast(s, u, a, r) { s.fx('steam', { x: u.x, z: u.z, dx: a.dx, dz: a.dz, r: 7.5, ang: 62 }); s.cone(u, a.dx, a.dz, 7.5, 62, t => { s.deal(u, t, this.dmg(u, r), 'm', { skill: 1 }); s.slow(t, .3, 1.4); }); } },
      { name: 'Чаепитие', icon: 'coffee', aim: 'self', radius: 4, cd: [12, 11.5, 11, 10.5, 10], mp: 60, ct: .15, ai: 'heal', heal: D(110, 40, 0, .35), text: (u, r) => `Расставляет 4 чашки. Каждая лечит союзника на ${n(110 + 40 * (r - 1) + .35 * u.ap)} и ненадолго ускоряет.`,
        cast(s, u, a, r) { for (let i = 0; i < 4; i++) { const g = i * Math.PI / 2 + .6, o = { x: u.x + Math.cos(g) * 3.4, z: u.z + Math.sin(g) * 3.4 }; DB.map.clampWalk(o, .8); s.zone({ src: u, x: o.x, z: o.z, rad: 1.3, life: 8, vis: 'cup', wait: .25, pick: t => { s.heal(u, t, this.heal(u, r)); s.buff(t, 'tea', 1.5, { ms: .15 }); s.fx('sip', { x: o.x, z: o.z }); } }); } } },
      { name: 'Пар столбом', icon: 'cloud', aim: 'self', radius: 7, cd: [48, 44, 40], mp: 110, ct: .2, ult: 1, ai: 'bigheal', text: (u, r) => `Облако пара на 4 секунды: союзники внутри невидимы и получают щит ${n(230 + 115 * (r - 1) + .5 * u.ap)}, враги замедлены на 30%.`,
        cast(s, u, a, r) { s.pals(u, u.x, u.z, 7, t => { s.shield(t, 230 + 115 * (r - 1) + .5 * u.ap, 4); s.fx('shield', { u: t.id, c: 'steam', t: 4 }); }); s.zone({ src: u, x: u.x, z: u.z, rad: 7, life: 4, every: .3, vis: 'cloud', tick: t => s.slow(t, .3, .5), pal: t => s.status(t, 'invis', .45) }); } }
    ]
  });

  /* Краденый заряд: true, если на враге уже висел заряд. За него Мират забирает ману и скорость */
  const steal = (s, u, t) => { const was = (t.chg || 0) > s.t; t.chg = s.t + 4.5; if (was && t.type === 'hero' && s.t >= (u.stealT || 0)) { u.stealT = s.t + .6; u.mp = Math.min(u.maxmp, u.mp + 22); s.buff(u, 'stolen', 1.6, { ms: .14 }); s.fx('steal', { x: t.x, z: t.z, u: u.id }); } return was; };
  hero('molniya', {
    name: 'МиратПохитительМолний', short: 'Мират', role: 'Маг', pos: ['mid', 'bot'], line: 'Молния украдена у тучи, и возврата не будет. Туча уже жаловалась.', color: '#7fe3ff', diff: 2,
    b: { hp: 1220, hpL: 114, mp: 620, mpL: 62, atk: 58, atkL: 3.4, arm: 22, armL: 2.2, mr: 24, mrL: 1.8, as: .86, range: 8.8, ms: 7.1 }, r: .78, missile: 'volt',
    passive: { name: 'Краденый заряд', icon: 'lightning', text: 'Умения оставляют на врагах заряд на 4,5 секунды. По заряженным каждое умение бьёт сильнее, а Мират забирает у заряженного героя 22 маны и бежит на 14% быстрее.' },
    skills: [
      { name: 'Веер разрядов', icon: 'lightning-a', aim: 'dir', range: 8.8, cone: 66, cd: [5.4, 5.1, 4.8, 4.5, 4.2], mp: 44, ct: .16, dmg: D(195, 68, 0, .76), kind: 'm', ai: 'shot', text: (u, r, d) => `Молнии веером расходятся с ладоней: ${d} урона всем впереди. Заряженным на 30% больше, и они замедлены на 35%.`,
        cast(s, u, a, r) { const d = this.dmg(u, r), hit = []; s.cone(u, a.dx, a.dz, 8.8, 66, t => { const c = steal(s, u, t); hit.push([t.x, t.z]); s.deal(u, t, d * (c ? 1.3 : 1), 'm', { skill: 1 }); if (c) s.slow(t, .35, 1.5); }); s.fx('fork', { x: u.x, z: u.z, dx: a.dx, dz: a.dz, r: 8.8, ang: 66, hit }); } },
      { name: 'Молния в банке', icon: 'jar', aim: 'unit', range: 9.2, cd: [10, 9.5, 9, 8.5, 8], mp: 60, ct: .14, dmg: D(165, 56, 0, .62), kind: 'm', ai: 'lock', text: (u, r, d) => `Кидает во врага банку с пойманной молнией: ${d} урона и оглушение на 0,9 секунды. Если цель заряжена, молния перескакивает ещё на двух врагов рядом: 60% урона и оглушение на 0,5 секунды.`,
        cast(s, u, a, r) { const d = this.dmg(u, r), t = a.t; s.proj({ src: u, target: t, speed: 21, vis: 'jar', hit: () => { const c = steal(s, u, t), pts = [[t.x, t.z]]; s.deal(u, t, d, 'm', { skill: 1 }); s.stun(t, .9); if (c) { let k = 0; s.foes(u, t.x, t.z, 6, q => { if (q === t || k > 1) return; k++; pts.push([q.x, q.z]); steal(s, u, q); s.deal(u, q, d * .6, 'm', { skill: 1 }); s.stun(q, .5); }); } s.fx('jar', { x: t.x, z: t.z }); if (pts.length > 1) s.fx('zap', { pts }); return true; } }); } },
      { name: 'Кража грома', icon: 'cloud-lightning', aim: 'unit', range: 9.6, cd: [36, 32, 28], mp: 105, ct: .2, ult: 1, dmg: D(350, 155, 0, 1.05), kind: 'm', ai: 'lock', text: (u, r, d) => `Срывает с неба весь гром на одного врага: ${d} урона. Если цель заряжена, туча бьёт второй раз по всем вокруг неё: ещё ${n((350 + 155 * (r - 1) + 1.05 * u.ap) * .55)} урона.`,
        cast(s, u, a, r) { const d = this.dmg(u, r), t = a.t; s.fx('grom', { u: t.id, x: t.x, z: t.z, t: .3 }); s.later(.3, () => { if (t.dead) return; const c = steal(s, u, t), x = t.x, z = t.z; s.fx('gromhit', { x, z, r: 2.2 }); s.deal(u, t, d, 'm', { skill: 1 }); s.slow(t, .4, .8); if (c) { s.fx('grom', { u: t.dead ? 0 : t.id, x, z, t: .55, big: 1 }); s.later(.55, () => { const X = t.dead ? x : t.x, Z = t.dead ? z : t.z; s.fx('gromhit', { x: X, z: Z, r: 3.4, big: 1 }); s.foes(u, X, Z, 3.4, q => { steal(s, u, q); s.deal(u, q, d * .55, 'm', { skill: 1 }); }); }); } }); } }
    ]
  });

  hero('tuman', {
    name: 'НариманНаложил', short: 'Нариман', role: 'Боец', pos: ['jungle', 'top'], line: 'Наложил камней в печку, наложил жару врагам. Под худи до сих пор горячо.', color: '#f0824a', diff: 2,
    b: { hp: 1330, hpL: 136, mp: 380, mpL: 36, atk: 77, atkL: 6.1, arm: 24, armL: 2.6, mr: 22, mrL: 1.8, as: .88, range: 2.7, ms: 7.1 }, r: .98,
    passive: { name: 'Жар под ногами', icon: 'fire-simple', text: 'Каждая третья атака раскалывает землю. Через миг из трещины бьёт жар: ранит всех рядом и лечит Наримана.' },
    skills: [
      { name: 'Камень с жару', icon: 'shooting-star', aim: 'dir', range: 10.5, width: 1.1, cd: [9, 8.5, 8, 7.5, 7], mp: 45, ct: .16, dmg: D(150, 54, .6), kind: 'p', ai: 'shot', text: (u, r, d) => `Катит раскалённый камень сквозь врагов: ${d} урона. Камень остаётся лежать 3 секунды, жжёт и замедляет на 25%. Подбери его, и перезарядка сократится на 40%.`,
        cast(s, u, a, r) { const d = this.dmg(u, r); s.proj({ src: u, dx: a.dx, dz: a.dz, speed: 25, range: 10.5, rad: 1.1, pierce: 1, vis: 'lava', hit: t => { s.deal(u, t, d, 'p', { skill: 1 }); }, end: p => { const o = { x: p.x, z: p.z }; DB.map.clampWalk(o, .8); s.zone({ src: u, x: o.x, z: o.z, rad: 2.4, life: 3, every: .5, vis: 'embers', tick: t => { s.deal(u, t, d * .1, 'p', { skill: 1, dot: 1 }); s.slow(t, .25, .7); }, own: () => { u.cds[0] *= .6; s.fx('regrab', { u: u.id, x: o.x, z: o.z }); } }); } }); } },
      { name: 'Прыжок с пара', icon: 'arrow-fat-lines-down', aim: 'point', range: 8, radius: 3.3, cd: [12, 11.3, 10.6, 9.9, 9.2], mp: 55, ct: 0, dmg: D(130, 47, .5), kind: 'p', ai: 'dashin', text: (u, r, d) => `Взлетает на струе пара и падает всем весом: ${d} урона вокруг, земля трескается, враги замедлены на 40%.`,
        cast(s, u, a, r) { s.fx('jet', { x: u.x, z: u.z }); s.dash(u, a.dx, a.dz, Math.max(1, Math.hypot(a.x - u.x, a.z - u.z)), 19, { hop: 1.7, end: () => { s.fx('quake', { x: u.x, z: u.z, r: 3.3 }); s.foes(u, u.x, u.z, 3.3, t => { s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); s.slow(t, .4, 1.5); }); } }); } },
      { name: 'Каменка', icon: 'campfire', aim: 'self', radius: 4.4, cd: [44, 40, 36], mp: 90, ct: .2, ult: 1, dmg: D(42, 19, .14), kind: 'p', ai: 'steroid', text: (u, r, d) => `6 секунд раскалён докрасна: жар идёт вместе с ним и наносит ${d} урона каждые полсекунды. Атаки чаще на 30%, вампиризм +20%, а земля трескается уже от каждой второй атаки.`,
        cast(s, u, a, r) { s.fx('quake', { x: u.x, z: u.z, r: 4.4 }); s.buff(u, 'stove', 6, { asp: .3, ls: .2 }); s.zone({ src: u, at: u, x: u.x, z: u.z, rad: 4.4, life: 6, every: .5, vis: 'stove', tick: t => { s.deal(u, t, this.dmg(u, r), 'p', { skill: 1, dot: 1 }); } }); } }
    ]
  });

  hero('sugrob', {
    name: 'Сугроб', role: 'Танк', pos: ['top', 'jungle'], line: 'Намело за одну ночь, а растаять он так и не собрался.', color: '#9fd4f5', diff: 1,
    b: { hp: 1580, hpL: 178, mp: 430, mpL: 41, atk: 74, atkL: 5.6, arm: 28, armL: 3.3, mr: 25, mrL: 2.2, as: .74, range: 2.6, ms: 6.8 }, r: 1.08,
    passive: { name: 'Холодок', icon: 'snowflake', text: 'Кто бьёт Сугроба вблизи, мёрзнет: замедление на 18% на 1,2 секунды.' },
    skills: [
      { name: 'Снежный ком', icon: 'circle', aim: 'dir', range: 13, width: 1.8, cd: [9.5, 9, 8.5, 8, 7.5], mp: 50, ct: .22, dmg: D(160, 58, .5, .35), kind: 'm', ai: 'shot', text: (u, r, d) => `Катит ком, который растёт на ходу: ${d} урона, вдали до 50% больше, и оглушение на 0,6 секунды.`,
        cast(s, u, a, r) { const x0 = u.x, z0 = u.z; s.proj({ src: u, dx: a.dx, dz: a.dz, speed: 16, range: 13, rad: 1.15, vis: 'snowball', hit: t => { const k = 1 + .5 * Math.min(1, Math.hypot(t.x - x0, t.z - z0) / 12); s.deal(u, t, this.dmg(u, r) * k, 'm', { skill: 1 }); s.stun(t, .6); s.fx('burst', { x: t.x, z: t.z, r: 2.6, c: 'ice' }); return true; }, end: p => s.fx('burst', { x: p.x, z: p.z, r: 2, c: 'ice' }) }); } },
      { name: 'Наст', icon: 'cube', aim: 'self', radius: 5, cd: [11.5, 11, 10.5, 10, 9.5], mp: 55, ct: .1, dmg: D(95, 38, .3, .3), kind: 'm', ai: 'shield', text: (u, r, d) => `Покрывается ледяной коркой: щит ${n(180 + 70 * (r - 1) + u.maxhp * .07)} на 4 секунды. Враги рядом получают ${d} урона и замедлены на 35%.`,
        cast(s, u, a, r) { s.shield(u, 180 + 70 * (r - 1) + u.maxhp * .07, 4); s.fx('shield', { u: u.id, c: 'ice', t: 4 }); s.fx('frost', { x: u.x, z: u.z, r: 5 }); s.foes(u, u.x, u.z, 5, t => { s.deal(u, t, this.dmg(u, r), 'm', { skill: 1 }); s.slow(t, .35, 1.6); }); } },
      { name: 'Снегопад', icon: 'cloud-snow', aim: 'self', radius: 7, cd: [46, 42, 38], mp: 100, ct: .3, ult: 1, dmg: D(58, 28, .14, .14), kind: 'm', ai: 'big', text: (u, r, d) => `Метель на 3 секунды: ${d} урона каждые полсекунды и замедление на 40%. Кто остался внутри до конца, замерзает на 1,2 секунды.`,
        cast(s, u, a, r) { const x = u.x, z = u.z; s.zone({ src: u, x, z, rad: 7, life: 3, every: .5, vis: 'snow', tick: t => { s.deal(u, t, this.dmg(u, r), 'm', { skill: 1, dot: 1 }); s.slow(t, .4, .7); } }); s.later(3, () => { s.fx('frost', { x, z, r: 7 }); s.foes(u, x, z, 7, t => { s.stun(t, 1.2); s.fx('freeze', { u: t.id, t: 1.2 }); }); }); } }
    ]
  });

  hero('kopach', {
    name: 'Копач', role: 'Боец', pos: ['jungle', 'top'], line: 'Барсук-рудокоп. Знает короткую дорогу, она всегда под землёй.', color: '#e0a85a', diff: 2,
    b: { hp: 1310, hpL: 134, mp: 380, mpL: 36, atk: 72, atkL: 5.8, arm: 24, armL: 2.7, mr: 22, mrL: 1.8, as: .84, range: 2.7, ms: 7.1 }, r: .92,
    passive: { name: 'Чует трещину', icon: 'paw-print', text: 'По врагам, у которых меньше половины здоровья, бьёт на 14% сильнее.' },
    skills: [
      { name: 'Скол', icon: 'hammer', aim: 'dir', range: 5.6, cone: 96, cd: [6.8, 6.4, 6, 5.6, 5.2], mp: 40, ct: .16, dmg: D(135, 48, .65), kind: 'p', ai: 'shot', text: (u, r, d) => `Широкий удар киркой: ${d} урона и замедление на 25%. Лечит на 20% урона по героям.`,
        cast(s, u, a, r) { s.fx('sweep', { x: u.x, z: u.z, dx: a.dx, dz: a.dz, r: 5.6, ang: 96, c: 'gold' }); s.cone(u, a.dx, a.dz, 5.6, 96, t => { const d = s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); s.slow(t, .25, 1.3); s.heal(u, u, d * (t.type === 'hero' ? .2 : .05)); }); } },
      { name: 'Нора', icon: 'shovel', aim: 'point', range: 9, radius: 3.2, cd: [12, 11.4, 10.8, 10.2, 9.6], mp: 55, ct: 0, dmg: D(130, 46, .55), kind: 'p', ai: 'dashin', text: (u, r, d) => `Уходит под землю и выныривает в выбранном месте: ${d} урона, враги подлетают на 0,6 секунды.`,
        cast(s, u, a, r) { const o = { x: a.x, z: a.z }; DB.map.clampWalk(o, .8); s.fx('dig', { x: u.x, z: u.z, tx: o.x, tz: o.z, t: .55 }); s.status(u, 'gone', .55); s.later(.55, () => { if (u.dead) return; u.x = u.px = o.x; u.z = u.pz = o.z; u.warp = 1; u.path = null; s.fx('slam', { x: u.x, z: u.z, r: 3.2, c: 'stone' }); s.foes(u, u.x, u.z, 3.2, t => { s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); s.stun(t, .6, 1); }); }); } },
      { name: 'Обвал', icon: 'mountains', aim: 'dir', range: 14, width: 4.4, cd: [42, 38, 34], mp: 95, ct: .25, ult: 1, dmg: D(270, 125, .8), kind: 'p', ai: 'big', text: (u, r, d) => `Раскалывает землю: через мгновение из трещины бьют камни. ${d} урона, оглушение на 0,9 секунды.`,
        cast(s, u, a, r) { s.line({ src: u, x: u.x, z: u.z, dx: a.dx, dz: a.dz, len: 14, wid: 4.4, delay: .6, vis: 'rocks', hit: t => { s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); s.stun(t, .9, 1); } }); } }
    ]
  });

  hero('volchok', {
    name: 'Волчок', role: 'Боец', pos: ['top', 'jungle'], line: 'Расписная юла. Остановится, только когда закончится бой.', color: '#f0664a', diff: 2,
    b: { hp: 1270, hpL: 127, mp: 370, mpL: 35, atk: 68, atkL: 5.2, arm: 24, armL: 2.7, mr: 23, mrL: 1.9, as: .9, range: 2.6, ms: 7.3 }, r: .95,
    passive: { name: 'Разгон', icon: 'spinner-ball', text: 'Каждая атака ускоряет следующую на 6%, до 30%. Без ударов завод быстро кончается.' },
    skills: [
      { name: 'Юла', icon: 'tornado', aim: 'self', radius: 4, cd: [9, 8.5, 8, 7.5, 7], mp: 45, ct: .05, dmg: D(46, 17, .28), kind: 'p', ai: 'near', text: (u, r, d) => `Крутится 2 секунды, не теряя хода: 5 ударов по ${d} урона вокруг, бег +20%.`,
        cast(s, u, a, r) { s.buff(u, 'spin', 2, { ms: .2 }); for (let i = 0; i < 5; i++) s.later(i * .42, () => { if (u.dead) return; s.fx('spin', { u: u.id, x: u.x, z: u.z, r: 4, c: i % 2 ? 'gold' : 'red' }); s.foes(u, u.x, u.z, 4, t => s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 })); }); } },
      { name: 'Отскок', icon: 'arrows-left-right', aim: 'dir', range: 7, width: 1.8, cd: [9, 8.6, 8.2, 7.8, 7.4], mp: 40, ct: 0, dmg: D(110, 42, .55), kind: 'p', ai: 'dashin', text: (u, r, d) => `Влетает вперёд: ${d} урона. Задетый герой оглушён на 0,5 секунды, а перезарядка сокращается на 40%.`,
        cast(s, u, a, r) { let got = 0; s.dash(u, a.dx, a.dz, 7, 25, { r: 1.8, hit: t => { s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); if (t.type === 'hero') { s.stun(t, .5); if (!got) { got = 1; u.cds[1] *= .6; } } s.fx('burst', { x: t.x, z: t.z, r: 1.8, c: 'red' }); } }); } },
      { name: 'Полный завод', icon: 'magnet', aim: 'self', radius: 7, cd: [44, 40, 36], mp: 90, ct: .2, ult: 1, dmg: D(105, 50, .35), kind: 'p', ai: 'big', text: (u, r, d) => `Раскручивает вихрь: трижды тянет врагов к себе и наносит по ${d} урона. Щит ${n(150 + 90 * r)} на 3 секунды.`,
        cast(s, u, a, r) { s.shield(u, 150 + 90 * r, 3); s.fx('shield', { u: u.id, c: 'red', t: 3 }); for (let i = 0; i < 3; i++) s.later(.1 + i * .55, () => { if (u.dead) return; s.fx('vortex', { u: u.id, x: u.x, z: u.z, r: 7 }); s.foes(u, u.x, u.z, 7, t => { s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); const l = Math.hypot(t.x - u.x, t.z - u.z) || 1, k = Math.min(3.2, Math.max(0, l - 2)); if (k > .4) s.pull(t, t.x - (t.x - u.x) / l * k, t.z - (t.z - u.z) / l * k, 14); s.slow(t, .3, .8); }); }); } }
    ]
  });

  hero('shchuka', {
    name: 'Щука', role: 'Убийца', pos: ['jungle', 'top'], line: 'Хозяйка омута. Желаний не исполняет, зато кусает быстро.', color: '#8fc06a', diff: 3,
    b: { hp: 1230, hpL: 124, mp: 380, mpL: 36, atk: 75, atkL: 6.3, arm: 23, armL: 2.3, mr: 20, mrL: 1.7, as: .9, range: 2.5, ms: 7.5 }, r: .8,
    passive: { name: 'Чует кровь', icon: 'drop', text: 'По героям, у которых меньше 40% здоровья, бьёт на 15% сильнее. В реке бегает быстрее.' },
    skills: [
      { name: 'Бросок', icon: 'fish', aim: 'dir', range: 8, width: 1.7, cd: [8, 7.6, 7.2, 6.8, 6.4], mp: 35, ct: 0, dmg: D(140, 50, .7), kind: 'p', ai: 'dashin', text: (u, r, d) => `Бросается вперёд, кусая всех на пути: ${d} урона и замедление на 30%.`,
        cast(s, u, a, r) { s.fx('puddle', { x: u.x, z: u.z }); s.dash(u, a.dx, a.dz, 8, 30, { r: 1.7, hop: 1, hit: t => { s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); s.slow(t, .3, 1.2); s.fx('bite', { x: t.x, z: t.z }); } }); } },
      { name: 'Омут', icon: 'waves', aim: 'self', radius: 4, cd: [13, 12.4, 11.8, 11.2, 10.6], mp: 50, ct: 0, ai: 'shield', text: (u, r) => `Ныряет в лужу: 1,6 секунды невидимости, бег +35%, лечит на ${n(60 + 28 * (r - 1) + .25 * u.atk)}. Следующая атака сильнее на ${n(60 + 30 * (r - 1) + .4 * u.atk)}.`,
        cast(s, u, a, r) { s.fx('puddle', { x: u.x, z: u.z }); s.status(u, 'invis', 1.6); s.buff(u, 'pool', 1.6, { ms: .35 }); s.heal(u, u, 60 + 28 * (r - 1) + .25 * u.atk); u.empower = 60 + 30 * (r - 1) + .4 * u.atk; } },
      { name: 'Пасть', icon: 'tooth', aim: 'unit', range: 9, cd: [38, 34, 30], mp: 80, ct: .05, ult: 1, dmg: D(230, 115, .85), kind: 'p', ai: 'execute', text: (u, r, d) => `Прыгает на врага и смыкает челюсти: ${d} урона, ещё 18% недостающего здоровья и оглушение на 0,6 секунды.`,
        cast(s, u, a, r) { const t = a.t, l = Math.hypot(t.x - u.x, t.z - u.z) || 1; s.fx('puddle', { x: u.x, z: u.z }); s.dash(u, (t.x - u.x) / l, (t.z - u.z) / l, Math.max(.5, l - 1.2), 32, { hop: 1, tough: 1, end: () => { if (t.dead || Math.hypot(t.x - u.x, t.z - u.z) > 5) return; s.face(u, t); s.fx('bite', { x: t.x, z: t.z, big: 1 }); s.deal(u, t, this.dmg(u, r) + (t.maxhp - t.hp) * .18, 'p', { skill: 1 }); if (t.dead) u.cds[2] *= .5; else { s.stun(t, .6); s.attackCmd(u, t); } } }); } }
    ]
  });

  hero('pasechnik', {
    name: 'Пасечник', role: 'Маг', pos: ['mid'], line: 'Говорит тихо, гудит громко. Пчёлы понимают с полуслова.', color: '#ffc648', diff: 2,
    b: { hp: 1090, hpL: 99, mp: 570, mpL: 59, atk: 52, atkL: 3, arm: 19, armL: 2, mr: 22, mrL: 1.7, as: .8, range: 8.5, ms: 6.8 }, r: .78, missile: 'bee',
    passive: { name: 'Жало', icon: 'hexagon', text: 'Каждая третья атака жалит: дополнительный магический урон и замедление на 20%.' },
    skills: [
      { name: 'Рой', icon: 'bug', aim: 'dir', range: 13, width: 1.6, cd: [5.8, 5.5, 5.2, 4.9, 4.6], mp: 50, ct: .18, dmg: D(165, 56, 0, .68), kind: 'm', ai: 'shot', text: (u, r, d) => `Рой пролетает сквозь врагов: ${d} урона каждому.`,
        cast(s, u, a, r) { s.proj({ src: u, dx: a.dx, dz: a.dz, speed: 20, range: 13, rad: 1.3, pierce: 1, vis: 'swarm', hit: t => { s.deal(u, t, this.dmg(u, r), 'm', { skill: 1 }); s.fx('sting', { x: t.x, z: t.z }); } }); } },
      { name: 'Улей', icon: 'house-line', aim: 'point', range: 11, radius: 4, cd: [11, 10.5, 10, 9.5, 9], mp: 70, ct: .2, dmg: D(40, 13, 0, .16), kind: 'm', ai: 'zone', text: (u, r, d) => `Ставит улей на 4 секунды: пчёлы жалят всех рядом, ${d} урона каждые полсекунды, замедление на 25%.`,
        cast(s, u, a, r) { s.zone({ src: u, x: a.x, z: a.z, rad: 4, life: 4, every: .5, vis: 'hive', tick: t => { s.deal(u, t, this.dmg(u, r), 'm', { skill: 1, dot: 1 }); s.slow(t, .25, .7); } }); } },
      { name: 'Медосбор', icon: 'jar', aim: 'point', range: 13, radius: 5.2, cd: [42, 38, 34], mp: 110, ct: .25, ult: 1, dmg: D(300, 140, 0, .95), kind: 'm', ai: 'big', text: (u, r, d) => `С неба падает бочка мёда: ${d} урона. Все прилипают на 1,1 секунды, а лужа ещё 3 секунды замедляет на 45%.`,
        cast(s, u, a, r) { s.zone({ src: u, x: a.x, z: a.z, rad: 5.2, delay: .75, vis: 'barrel', boom: t => { s.deal(u, t, this.dmg(u, r), 'm', { skill: 1 }); s.status(t, 'root', 1.1); } }); s.later(.75, () => s.zone({ src: u, x: a.x, z: a.z, rad: 5.2, life: 3, every: .3, vis: 'honey', tick: t => s.slow(t, .45, .5) })); } }
    ]
  });

  hero('shutiha', {
    name: 'Шутиха', role: 'Стрелок', pos: ['bot'], line: 'Мастерица потешных огней. Тишину считает личным оскорблением.', color: '#f27aa0', diff: 2,
    b: { hp: 1080, hpL: 99, mp: 410, mpL: 39, atk: 70, atkL: 6.3, arm: 18, armL: 2, mr: 20, mrL: 1.6, as: .84, asL: .02, range: 9.2, ms: 6.95 }, r: .74, missile: 'rocket',
    passive: { name: 'Искры летят', icon: 'sparkle', text: 'Каждая четвёртая ракета взрывается и задевает соседей цели на 55% урона.' },
    skills: [
      { name: 'Свистулька', icon: 'rocket', aim: 'dir', range: 15, width: 1, cd: [7.4, 7, 6.6, 6.2, 5.8], mp: 45, ct: .24, dmg: D(150, 50, .75), kind: 'p', ai: 'shot', text: (u, r, d) => `Ракета со свистом летит вперёд и рвётся на первом враге: ${d} урона по области.`,
        cast(s, u, a, r) { const boom = p => { s.fx('salute', { x: p.x, z: p.z, r: 3.1 }); s.foes(u, p.x, p.z, 3.1, t => s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 })); }; s.proj({ src: u, dx: a.dx, dz: a.dz, speed: 27, range: 15, rad: .9, vis: 'bigrocket', hit: (t, p) => { boom(p); return true; }, end: boom }); } },
      { name: 'Петарда под ноги', icon: 'bomb', aim: 'dir', range: 5.8, cd: [11, 10.5, 10, 9.5, 9], mp: 45, ct: 0, dmg: D(95, 38, .45), kind: 'p', ai: 'kite', text: (u, r, d) => `Отпрыгивает и оставляет петарду: ${d} урона и замедление на 40%.`,
        cast(s, u, a, r) { s.zone({ src: u, x: u.x, z: u.z, rad: 3.2, delay: .55, vis: 'petard', boom: t => { s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); s.slow(t, .4, 1.5); } }); s.dash(u, a.dx, a.dz, 5.8, 22, { hop: 1 }); } },
      { name: 'Большой салют', icon: 'confetti', aim: 'point', range: 16, radius: 5.4, cd: [42, 38, 34], mp: 95, ct: .3, ult: 1, dmg: D(88, 40, .34), kind: 'p', ai: 'big', text: (u, r, d) => `Семь залпов над выбранным местом: каждый наносит ${d} урона и слепит, замедляя на 30%.`,
        cast(s, u, a, r) { s.fx('launch', { u: u.id }); s.zone({ src: u, x: a.x, z: a.z, rad: 5.4, wait: .55, life: 2, every: .3, vis: 'salute', tick: t => { s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); s.slow(t, .3, .6); } }); } }
    ]
  });

  hero('pryaha', {
    name: 'Пряха', role: 'Поддержка', pos: ['sup'], line: 'Связывает друзей узлами, а врагов связывает по рукам и ногам.', color: '#5fb4c8', diff: 2,
    b: { hp: 1200, hpL: 110, mp: 550, mpL: 56, atk: 53, atkL: 3, arm: 20, armL: 2.2, mr: 24, mrL: 2, as: .8, range: 8.2, ms: 6.9 }, r: .78, missile: 'thread',
    passive: { name: 'Узелок на память', icon: 'yarn', text: 'После каждого умения самый раненый союзник рядом получает небольшой щит.' },
    skills: [
      { name: 'Петля', icon: 'link', aim: 'dir', range: 12.5, width: 1.1, cd: [9.8, 9.3, 8.8, 8.3, 7.8], mp: 55, ct: .2, dmg: D(115, 42, 0, .5), kind: 'm', ai: 'shot', text: (u, r, d) => `Нить обвивает первого врага: ${d} урона, держит на месте ${(1 + .1 * r).toFixed(1).replace('.', ',')} секунды.`,
        cast(s, u, a, r) { s.proj({ src: u, dx: a.dx, dz: a.dz, speed: 25, range: 12.5, rad: 1.1, vis: 'loop', hit: t => { s.deal(u, t, this.dmg(u, r), 'm', { skill: 1 }); s.status(t, 'root', 1 + .1 * r); s.fx('wrap', { u: t.id, t: 1 + .1 * r }); return true; } }); } },
      { name: 'Тёплая вязка', icon: 't-shirt', aim: 'self', radius: 8, cd: [11, 10.5, 10, 9.5, 9], mp: 75, ct: .15, ai: 'heal', heal: D(115, 42, 0, .45), text: (u, r) => `Укутывает союзников вокруг: щит ${n(115 + 42 * (r - 1) + .45 * u.ap)} на 4 секунды и бег +12%.`,
        cast(s, u, a, r) { s.pals(u, u.x, u.z, 8, t => { s.shield(t, this.heal(u, r) * (1 + u.hpow), 4); s.buff(t, 'knit', 2.5, { ms: .12 }); s.fx('shield', { u: t.id, c: 'pink', t: 4 }); if (t !== u) s.fx('knot', { x: u.x, z: u.z, tx: t.x, tz: t.z }); }); } },
      { name: 'Веретено', icon: 'spiral', aim: 'point', range: 11, radius: 5.4, cd: [46, 42, 38], mp: 115, ct: .25, ult: 1, dmg: D(230, 100, 0, .7), kind: 'm', ai: 'big', text: (u, r, d) => `Вонзает в землю веретено: через мгновение нити стягивают врагов в центр. ${d} урона и оглушение на 0,9 секунды.`,
        cast(s, u, a, r) { s.zone({ src: u, x: a.x, z: a.z, rad: 5.4, delay: .8, vis: 'spindle', boom: t => { s.deal(u, t, this.dmg(u, r), 'm', { skill: 1 }); s.stun(t, .9); s.pull(t, a.x + (t.x - a.x) * .15, a.z + (t.z - a.z) * .15, 24); } }); } }
    ]
  });

  hero('guslyar', {
    name: 'Гусляр', role: 'Поддержка', pos: ['sup'], line: 'Медведь, которому на ухо никто не наступал. Играет так, что ноги сами идут.', color: '#e0a060', diff: 1,
    b: { hp: 1230, hpL: 114, mp: 530, mpL: 54, atk: 53, atkL: 3.1, arm: 22, armL: 2.4, mr: 24, mrL: 2, as: .78, range: 7.8, ms: 6.9 }, r: .92, missile: 'tune',
    passive: { name: 'Подпевают', icon: 'music-notes', text: 'Союзные герои рядом бегут на 5% быстрее и быстрее копят ману.' },
    skills: [
      { name: 'Перебор', icon: 'guitar', aim: 'dir', range: 11.5, width: 2.4, cd: [7.2, 6.8, 6.4, 6, 5.6], mp: 50, ct: .18, dmg: D(130, 46, 0, .55), kind: 'm', ai: 'shot', text: (u, r, d) => `Аккорд катится волной сквозь врагов: ${d} урона и замедление на 25%.`,
        cast(s, u, a, r) { s.proj({ src: u, dx: a.dx, dz: a.dz, speed: 19, range: 11.5, rad: 1.7, pierce: 1, vis: 'chord', hit: t => { s.deal(u, t, this.dmg(u, r), 'm', { skill: 1 }); s.slow(t, .25, 1.2); } }); } },
      { name: 'Плясовая', icon: 'person-simple-run', aim: 'self', radius: 8, cd: [12, 11.4, 10.8, 10.2, 9.6], mp: 75, ct: .15, ai: 'heal', heal: D(85, 32, 0, .4), text: (u, r) => `Союзники вокруг пускаются в пляс: лечение ${n(85 + 32 * (r - 1) + .4 * u.ap)}, на 4 секунды бег +22% и скорость атаки +${20 + 4 * r}%.`,
        cast(s, u, a, r) { s.fx('song', { x: u.x, z: u.z, r: 8, c: 'gold' }); s.pals(u, u.x, u.z, 8, t => { s.heal(u, t, this.heal(u, r)); s.buff(t, 'dance', 4, { ms: .22, asp: .2 + .04 * r }); }); } },
      { name: 'Колыбельная', icon: 'moon', aim: 'self', radius: 7.2, cd: [48, 44, 40], mp: 115, ct: .35, ult: 1, dmg: D(150, 70, 0, .5), kind: 'm', ai: 'big', text: (u, r, d) => `Убаюкивает врагов вокруг: ${d} урона и сон на ${(1.3 + .2 * r).toFixed(1).replace('.', ',')} секунды.`,
        cast(s, u, a, r) { s.fx('song', { x: u.x, z: u.z, r: 7.2, c: 'violet' }); s.foes(u, u.x, u.z, 7.2, t => { s.deal(u, t, this.dmg(u, r), 'm', { skill: 1 }); s.stun(t, 1.3 + .2 * r); s.fx('sleep', { u: t.id, t: 1.3 + .2 * r }); }); } }
    ]
  });

  hero('zagrebnaya', {
    name: 'Загребная', role: 'Боец', pos: ['top', 'jungle'], line: 'Задаёт темп всей лодке. Гребцы идут за ней, а враг один на один уже не уйдёт.', color: '#5b86d6', diff: 2,
    b: { hp: 1330, hpL: 133, mp: 400, mpL: 38, atk: 68, atkL: 5.3, arm: 25, armL: 2.8, mr: 22, mrL: 1.9, as: .84, range: 2.6, ms: 7.1 }, r: .85,
    passive: { name: 'Своя команда', icon: 'users-three', text: 'Гребцы рядом с ней бегут на 10% быстрее и бьют на 15% сильнее. За каждого такого гребца, до четырёх, она получает на 3% меньше урона.' },
    skills: [
      { name: 'Круг на лине', icon: 'lifebuoy', aim: 'dir', range: 9.5, width: 1.9, cd: [7.6, 7.2, 6.8, 6.4, 6], mp: 45, ct: .14, dmg: D(105, 40, .5), kind: 'p', ai: 'shot', text: (u, r, d) => `Бросает спасательный круг на верёвке: ${d} урона всем на пути и замедление на 30%. Возвращаясь, круг бьёт ещё раз на 60%.`,
        cast(s, u, a, r) { const d = this.dmg(u, r); s.proj({ src: u, dx: a.dx, dz: a.dz, speed: 25, range: 9.5, rad: 1.25, pierce: 1, vis: 'buoy', hit: t => { s.deal(u, t, d, 'p', { skill: 1 }); s.slow(t, .3, 1.4); }, end: p => { const x = u.x - p.x, z = u.z - p.z, l = Math.hypot(x, z) || 1; if (!u.dead && l < 24) s.proj({ src: u, x: p.x, z: p.z, dx: x / l, dz: z / l, speed: 27, range: l, rad: 1.25, pierce: 1, vis: 'buoy', hit: t => { s.deal(u, t, d * .6, 'p', { skill: 1 }); } }); } }); } },
      { name: 'И раз, и два!', icon: 'megaphone', aim: 'self', radius: 8, cd: [13, 12.4, 11.8, 11.2, 10.6], mp: 60, ct: .1, ai: 'shield', text: (u, r) => `Командует так, что слышно на том берегу. Она и союзники рядом получают щит ${n(80 + 38 * (r - 1) + u.maxhp * .05)} и на 3,5 секунды бег +16% и скорость атаки +${15 + 4 * r}%.`,
        cast(s, u, a, r) { s.fx('shout', { x: u.x, z: u.z, r: 8, c: 'gold' }); s.pals(u, u.x, u.z, 8, t => { s.shield(t, 80 + 38 * (r - 1) + u.maxhp * .05, 3.5); s.buff(t, 'pace', 3.5, { ms: .16, asp: .15 + .04 * r }); s.fx('shield', { u: t.id, c: 'gold', t: 3.5 }); }); } },
      { name: 'Швартовы', icon: 'link', aim: 'unit', only: 'hero', range: 7, cd: [46, 42, 38], mp: 90, ct: .18, ult: 1, dmg: D(130, 80, .6), kind: 'p', ai: 'big', text: (u, r, d) => `Привязывает вражеского героя к себе канатом: ${d} урона, и ${String(2.5 + .5 * r).replace('.', ',')} секунды оба не могут выйти из круга. Урон от остальных героев по ним вдвое меньше. Победив, она восстанавливает 20% здоровья.`,
        cast(s, u, a, r) { const t = a.t; if (!t || t.dead) return; const T = 2.5 + .5 * r, x = (u.x + t.x) / 2, z = (u.z + t.z) / 2; s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); if (t.dead) return s.heal(u, u, u.maxhp * .2); t.dash = null; t.path = null; for (const [p, q] of [[u, t], [t, u]]) p.tie = { id: q.id, x, z, r: 5, t: s.t + T }; s.fx('tie', { u: u.id, to: t.id, x, z, r: 5, t: T }); } }
    ]
  });

  hero('arsentor', {
    name: 'АрсенТОР', role: 'Танк', pos: ['top', 'jungle'], line: 'Гром слышно раньше, чем видно его самого. Тучу носит за спиной, чтобы далеко не ходить.', color: '#f2b04a', diff: 1,
    b: { hp: 1600, hpL: 178, mp: 420, mpL: 40, atk: 74, atkL: 5.6, arm: 28, armL: 3.2, mr: 25, mrL: 2.2, as: .73, range: 2.8, ms: 6.8 }, r: 1.12,
    passive: { name: 'Громоотвод', icon: 'cell-tower', text: 'Каждый пятый удар по нему гремит в ответ: ранит и замедляет всех рядом. Не чаще раза в 3 секунды.' },
    skills: [
      { name: 'Громовой кулак', icon: 'hand-fist', aim: 'dir', range: 7, width: 2, cd: [10, 9.5, 9, 8.5, 8], mp: 50, ct: .08, dmg: D(130, 48, .55), kind: 'p', ai: 'dashin', text: (u, r, d) => `Влетает во врагов кулаком вперёд: ${d} урона и замедление на 30%. Первый задетый герой отлетает назад и оглушён на 0,7 секунды.`,
        cast(s, u, a, r) { let sent = 0; s.dash(u, a.dx, a.dz, 7, 23, { r: 1.8, hit: t => { s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); s.fx('thump', { x: t.x, z: t.z, dx: a.dx, dz: a.dz, big: t.type === 'hero' && !sent }); if (t.type === 'hero' && !sent) { sent = 1; s.stun(t, .7); s.pull(t, t.x + a.dx * 4.2, t.z + a.dz * 4.2, 21); if (u.dash) u.dash.left = Math.min(u.dash.left, .7); } else s.slow(t, .3, 1.3); } }); } },
      { name: 'Хлопок', icon: 'hands-clapping', aim: 'self', radius: 5.6, cd: [11, 10.5, 10, 9.5, 9], mp: 55, ct: .2, dmg: D(110, 42, .35), kind: 'p', ai: 'near', text: (u, r, d) => `Сводит стальные кулаки, и гром стягивает всех рядом к нему: ${d} урона и замедление на 35%. Щит ${n(110 + 45 * (r - 1) + u.maxhp * .05)} на 4 секунды и ещё ${30 + 15 * r} за каждого задетого героя.`,
        cast(s, u, a, r) { let k = 0; s.fx('clap', { u: u.id, x: u.x, z: u.z, r: 5.6 }); s.foes(u, u.x, u.z, 5.6, t => { s.deal(u, t, this.dmg(u, r), 'p', { skill: 1 }); const l = Math.hypot(t.x - u.x, t.z - u.z) || 1, d = Math.min(2.8, l - 1.9); if (d > .3) s.pull(t, t.x - (t.x - u.x) / l * d, t.z - (t.z - u.z) / l * d, 17); s.slow(t, .35, 1.4); if (t.type === 'hero') k++; }); s.shield(u, 110 + 45 * (r - 1) + u.maxhp * .05 + k * (30 + 15 * r), 4); s.fx('shield', { u: u.id, c: 'thunder', t: 4 }); } },
      { name: 'Гром с неба', icon: 'meteor', aim: 'point', range: 12, radius: 5.2, cd: [46, 42, 38], mp: 100, ct: .12, ult: 1, dmg: D(240, 115, .6), kind: 'p', ai: 'engage', text: (u, r, d) => `Уходит в тучу и падает оттуда вместе с громом: ${d} урона, враги подлетают на 1 секунду. Разбитая земля ещё 2,4 секунды бьёт током и замедляет на 30%.`,
        cast(s, u, a, r) { const o = { x: a.x, z: a.z }, d = this.dmg(u, r); DB.map.clampWalk(o, .8); s.fx('skyup', { x: u.x, z: u.z }); s.status(u, 'air', .95); u.path = null; u.order = null; s.zone({ src: u, x: o.x, z: o.z, rad: 5.2, delay: .95, vis: 'thunder', boom: t => { s.deal(u, t, d, 'p', { skill: 1 }); s.stun(t, 1, 1); } }); s.later(.47, () => { if (u.dead) return; u.x = u.px = o.x; u.z = u.pz = o.z; u.warp = 1; }); s.later(.95, () => s.zone({ src: u, x: o.x, z: o.z, rad: 5.2, life: 2.4, every: .6, vis: 'thunderfield', tick: t => { s.deal(u, t, d * .1, 'm', { skill: 1, dot: 1 }); s.slow(t, .3, .8); } })); } }
    ]
  });

  hero('bankaya', {
    name: 'БанкАя', role: 'Поддержка', pos: ['sup'], line: 'Казна у неё за спиной. Врагам выдаёт сдачу сундуками, своим без процентов.', color: '#ffcf4d', diff: 2,
    b: { hp: 1160, hpL: 105, mp: 540, mpL: 55, atk: 53, atkL: 3, arm: 20, armL: 2.1, mr: 24, mrL: 1.9, as: .8, range: 8.2, ms: 6.9 }, r: .78, missile: 'coin',
    passive: { name: 'Процент', icon: 'percent', text: 'Когда её умение попадает во вражеского героя, она и ближайший союзник получают по 8 золота. Не чаще раза в 2 секунды.' },
    skills: [
      { name: 'Горсть золота', icon: 'coins', aim: 'dir', range: 11, cone: 34, cd: [6.6, 6.3, 6, 5.7, 5.4], mp: 50, ct: .16, dmg: D(120, 42, 0, .5), kind: 'm', ai: 'shot', text: (u, r, d) => `Швыряет веером пять тяжёлых монет. Первая бьёт на ${d} урона и замедляет на 25%, каждая следующая по той же цели ещё на 25% от этого. Чем ближе враг, тем больше прилетит.`,
        cast(s, u, a, r) { const d = this.dmg(u, r), got = new Map(), A = Math.atan2(a.dx, a.dz); for (let i = -2; i <= 2; i++) { const q = A + i * .125; s.proj({ src: u, dx: Math.sin(q), dz: Math.cos(q), speed: 27 - Math.abs(i), range: 11, rad: .5, vis: 'gold', hit: t => { const k = got.get(t.id) || 0; got.set(t.id, k + 1); s.deal(u, t, d * (k ? .25 : 1), 'm', { skill: 1 }); if (!k) s.slow(t, .25, 1.2); s.fx('clink', { x: t.x, z: t.z }); return true; } }); } } },
      { name: 'Тяжёлые сундуки', icon: 'treasure-chest', aim: 'dir', range: 11, width: 4.6, cd: [12.5, 12, 11.5, 11, 10.5], mp: 80, ct: .22, dmg: D(120, 42, 0, .46), heal: D(56, 21, 0, .22), kind: 'm', ai: 'shot', text: (u, r, d) => `Кидает один за другим три кованых сундука: ${d} урона, враги подлетают на 0,7 секунды. Сундуки раскрываются и лежат 6 секунд: раненый союзник забирает золото и лечится на ${n((56 + 21 * (r - 1) + .22 * u.ap) * (1 + (u.hpow || 0)))}.`,
        cast(s, u, a, r) { const d = this.dmg(u, r), h = this.heal(u, r), seen = new Set(), x0 = u.x, z0 = u.z; for (let i = 0; i < 3; i++) { const o = { x: x0 + a.dx * (3.2 + i * 3.6), z: z0 + a.dz * (3.2 + i * 3.6) }; DB.map.clampWalk(o, .8); s.later(i * .16, () => { s.zone({ src: u, x: o.x, z: o.z, rad: 2.4, delay: .55, vis: 'chest', from: [x0, z0], boom: t => { if (seen.has(t.id)) return; seen.add(t.id); s.deal(u, t, d, 'm', { skill: 1 }); s.stun(t, .7, 1); } }); s.later(.55, () => s.zone({ src: u, x: o.x, z: o.z, rad: 1.5, life: 6, vis: 'loot', wait: .25, dir: a, pick: t => { s.heal(u, t, h); s.fx('loot', { x: o.x, z: o.z, u: t.id }); } })); }); } } },
      { name: 'Гроза золота', icon: 'gold-storm', aim: 'dir', range: 17, width: 9, cd: [48, 44, 40], mp: 115, ct: .25, ult: 1, dmg: D(52, 24, 0, .18), heal: D(22, 10, 0, .08), kind: 'm', ai: 'big', text: (u, r, d) => `Поднимает золотую тучу, и та летит вперёд, осыпая всё под собой монетами: ${d} урона каждые 0,4 секунды и замедление на 30%. Союзники под тучей лечатся на ${n((22 + 10 * (r - 1) + .08 * u.ap) * (1 + (u.hpow || 0)))} за то же время.`,
        cast(s, u, a, r) { const d = this.dmg(u, r), h = this.heal(u, r); s.fx('goldup', { u: u.id, x: u.x, z: u.z }); s.zone({ src: u, x: u.x + a.dx * 2.5, z: u.z + a.dz * 2.5, vx: a.dx * 4.6, vz: a.dz * 4.6, rad: 4.5, wait: .3, life: 3.2, every: .4, vis: 'goldstorm', tick: t => { s.deal(u, t, d, 'm', { skill: 1 }); s.slow(t, .3, .7); }, pal: t => s.heal(u, t, h) }); } }
    ]
  });

  /* Заговоры: один на выбор перед матчем */
  const Z = {}; const spell = (id, o) => { o.id = id; Z[id] = o; };
  spell('skok', { name: 'Скачок', icon: 'sneaker-move', cd: 80, text: 'Мгновенно переносит вперёд, даже через кромку леса.', aim: 1, cast: (s, u, a) => s.blink(u, a.dx || 0, a.dz || 0) });
  spell('herb', { name: 'Подорожник', icon: 'leaf', cd: 70, text: 'Лечит тебя и самого раненого союзника рядом.', cast(s, u) { const v = 140 + u.lvl * 32; s.heal(u, u, v); let b = null; s.pals(u, u.x, u.z, 9, t => { if (t !== u && (!b || t.hp / t.maxhp < b.hp / b.maxhp)) b = t; }); if (b) { s.heal(u, b, v); s.fx('knot', { x: u.x, z: u.z, tx: b.x, tz: b.z, c: 'leaf' }); } s.fx('bloom', { x: u.x, z: u.z, r: 4 }); return true; } });
  spell('ward', { name: 'Оберег', icon: 'shield-plus', cd: 75, text: 'Щит на 3 секунды и снимает замедление.', cast(s, u) { s.shield(u, 190 + u.lvl * 34, 3); u.st = u.st.filter(q => q.k !== 'slow'); s.fx('shield', { u: u.id, c: 'gold', t: 3 }); s.fx('burst', { x: u.x, z: u.z, r: 3, c: 'gold' }); return true; } });
  spell('hex', { name: 'Сглаз', icon: 'eye', cd: 80, text: 'Ближайший вражеский герой 4 секунды теряет здоровье и медленнее бежит.', cast(s, u) { let b = null, bd = 1e9; for (const h of s.heroes) if (s.canTarget(u, h)) { const d = Math.hypot(h.x - u.x, h.z - u.z); if (d < 9 && d < bd) { bd = d; b = h; } } if (!b) return false; b.hexed = { t: 4, src: u, dps: (110 + u.lvl * 24) / 4 }; s.slow(b, .2, 4); s.fx('hex', { u: b.id, t: 4 }); return true; } });
  spell('wash', { name: 'Умывание', icon: 'drop', cd: 85, text: 'Снимает оглушение, корни и замедление, секунду их не даёт повесить. Срабатывает и под оглушением.', free: 1, cast(s, u) { u.st = u.st.filter(q => q.k !== 'stun' && q.k !== 'slow' && q.k !== 'root'); u.up = 0; if (u.dash && u.dash.pull) u.dash = null; s.status(u, 'clean', 1); s.buff(u, 'wash', 1.5, { ms: .2 }); s.fx('splash', { x: u.x, z: u.z, r: 2.6, c: 'water' }); return true; } });
  spell('wind', { name: 'Ветер в спину', icon: 'wind', cd: 65, text: '5 секунд бег +35%, а первую секунду ещё быстрее.', cast(s, u) { s.buff(u, 'gale', 5, { ms: .35 }); s.buff(u, 'gale1', 1, { ms: .25 }); s.fx('puff', { x: u.x, z: u.z, c: 'steam' }); return true; } });

  // Предметы: одна ступень, шесть ячеек
  const I = {};
  const item = (id, name, icon, cat, cost, s, note) => { I[id] = { id, name, icon, cat, cost, s, note }; };
  item('boots', 'Болотные сапоги', 'boot', 'move', 700, { ms: .14 }, 'Быстрее бегаешь по обоим берегам');
  item('knife', 'Рыбацкий нож', 'knife', 'atk', 1450, { atk: 42, pen: .18 }, 'Режет броню');
  item('vane', 'Ветряк', 'fan', 'atk', 1650, { asp: .32, crit: .18, ms: .04 });
  item('fang', 'Волчий зуб', 'tooth', 'atk', 2200, { atk: 66, crit: .2 });
  item('thread', 'Красная нить', 'needle', 'atk', 1750, { atk: 34, ls: .17 });
  item('thunder', 'Гром-камень', 'lightning', 'atk', 2000, { atk: 28, asp: .24 }, 'Каждая четвёртая атака бьёт молнией ещё трёх врагов');
  item('axe', 'Топор плотогона', 'axe', 'atk', 1850, { atk: 46, hp: 380, cdr: .08 });
  item('lamp', 'Масляная лампа', 'lamp', 'mag', 1400, { ap: 68, mp: 300, cdr: .1 });
  item('shard', 'Осколок полудня', 'diamond', 'mag', 2300, { ap: 128 });
  item('owl', 'Флюгер-сова', 'compass-rose', 'mag', 1800, { ap: 62, mpen: .32 }, 'Чары пробивают защиту');
  item('chime', 'Ледяной колокольчик', 'snowflake', 'mag', 1700, { ap: 58, hp: 320 }, 'Умения замедляют на 15%');
  item('millshield', 'Мельничный щит', 'shield', 'def', 1500, { hp: 420, arm: 46 });
  item('sedge', 'Плащ из осоки', 'hoodie', 'def', 1500, { hp: 420, mr: 46 });
  item('tile', 'Колючая черепица', 'house-line', 'def', 1750, { arm: 62, hp: 180 }, 'Возвращает 18% урона от атак');
  item('oak', 'Сердце дуба', 'heart', 'def', 2100, { hp: 950 }, 'Вне боя лечит на 1,5% в секунду');
  item('belt', 'Тёплый пояс', 'hand-heart', 'def', 1400, { hp: 320, ap: 34, cdr: .14, hpow: .2 }, 'Лечение сильнее на 20%');

  const BUILD = {
    'Танк': ['boots', 'millshield', 'sedge', 'oak', 'tile', 'axe'],
    'Боец': ['boots', 'axe', 'thread', 'knife', 'millshield', 'fang'],
    'Убийца': ['boots', 'knife', 'axe', 'fang', 'thread', 'sedge'],
    'Маг': ['boots', 'lamp', 'shard', 'owl', 'chime', 'belt'],
    'Стрелок': ['boots', 'vane', 'fang', 'thread', 'thunder', 'knife'],
    'Поддержка': ['boots', 'belt', 'millshield', 'sedge', 'chime', 'oak']
  };

  DB.heroes = H; DB.items = I; DB.build = BUILD; DB.spells = Z;
  DB.botSpell = { 'Танк': ['ward', 'skok', 'wind'], 'Боец': ['hex', 'ward', 'wind'], 'Убийца': ['hex', 'skok'], 'Маг': ['skok', 'ward', 'wash'], 'Стрелок': ['skok', 'herb', 'wash'], 'Поддержка': ['herb', 'ward'] };
  DB.modes = { full: { name: 'Два берега', sub: '5 на 5, три линии', icon: 'map-trifold', lanes: [0, 1, 2], text: 'Большая карта, лес, прилив и Старый Сом. Матч минут на десять.' }, brawl: { name: 'Одна тропа', sub: '5 на 5, быстро', icon: 'sword', lanes: [1], text: 'Все на одной линии, старт с четвёртого уровня, драка с первой минуты.' }, duel: { name: 'Один на один', sub: 'до трёх побед', icon: 'crosshair', lanes: [1], text: 'Ты и один соперник. Три победы над героем или колокол.' }, train: { name: 'Тренировка', sub: 'без спешки', icon: 'target', lanes: [1], text: 'Чучело, бездонный кошель и почти никакой перезарядки. Пробуй любого героя.' } };
  DB.skillRank = (u, i) => i === 2 ? (u.lvl < 4 ? 0 : Math.min(3, 1 + Math.floor((u.lvl - 4) / 4))) : i === 1 ? (u.lvl < 2 ? 0 : Math.min(5, 1 + Math.floor((u.lvl - 2) / 3))) : Math.min(5, 1 + Math.floor((u.lvl - 1) / 3));
  if (typeof module !== 'undefined') module.exports = DB;
})(typeof window !== 'undefined' ? window : globalThis);
