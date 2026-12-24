/* Два Берега: профиль. Монеты, уровень, облики, задания дня, достижения. Всё хранится только в браузере игрока. */
(function (root) {
  'use strict';
  const DB = root.DB;
  const QP = { games: ['Сыграй 2 матча', 2, 90, 'play'], win: ['Выиграй матч', 1, 120, 'crown'], k: ['Одолей 8 вражеских героев', 8, 120, 'sword'], a: ['Помоги отряду в 10 схватках', 10, 110, 'users-three'], tw: ['Погасите отрядом 5 маяков', 5, 100, 'lighthouse'], cs: ['Добей 70 гребцов и зверей', 70, 100, 'paw-print'], dmg: ['Нанеси 40 000 урона', 40000, 110, 'fire'], heal: ['Вылечи 4 000 здоровья', 4000, 110, 'heart'], boss: ['Одолейте Старого Сома', 1, 130, 'fish'], fresh: ['Сыграй за нового для себя героя', 1, 120, 'shuffle'], brawl: ['Сыграй на одной тропе', 1, 80, 'users'], mvp: ['Стань лучшим в матче', 1, 140, 'star'] };
  const ACH = [
    ['bell', 'Первый звон', 'Разбей вражеский колокол', 'medal', (p, r) => r.win && r.mode === 'full'], ['ten', 'Десять закатов', 'Сыграй 10 матчей', 'clock', p => p.games >= 10], ['shore', 'Весь берег твой', 'Пять героев подряд за одну вспышку', 'lightning', (p, r) => r.multi >= 5], ['som', 'Рыболов', 'Одолейте Старого Сома', 'fish', (p, r) => r.boss > 0], ['clean', 'Сухим из воды', 'Выиграй большой матч без единой смерти', 'drop', (p, r) => r.win && r.d === 0 && r.mode === 'full'], ['kind', 'Добрая душа', '15 помощей за матч', 'hand-heart', (p, r) => r.a >= 15], ['duel', 'Дуэлянт', 'Выиграй бой один на один', 'crosshair', (p, r) => r.win && r.mode === 'duel'], ['hard', 'Против течения', 'Выиграй на тяжёлой сложности', 'waves', (p, r) => r.win && r.diff === 2], ['know', 'Знаток', 'Сыграй за 10 разных героев', 'book-open', p => Object.keys(p.by).length >= 10], ['all', 'Все двадцать', 'Сыграй за каждого героя', 'users-three', p => Object.keys(p.by).length >= 20], ['wear', 'Гардероб', 'Собери 5 обликов', 't-shirt', p => Object.values(p.own).reduce((a, b) => a + b.length, 0) >= 5], ['vet', 'Бывалый', 'Дойди до 10 уровня', 'trophy', p => lvl(p.xp).n >= 10]
  ];
  const RANK = ['Новичок причала', 'Гребец', 'Лодочник', 'Рулевой', 'Кормчий', 'Смотритель маяка', 'Хранитель берега', 'Звонарь'];
  const need = n => 120 + 55 * (n - 1);
  function lvl(xp) { let n = 1; while (xp >= need(n)) xp -= need(n++); return { n, cur: xp, need: need(n), rank: RANK[Math.min(RANK.length - 1, (n - 1) >> 1)] }; }
  const day = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const M = DB.meta = {
    QP, ACH, lvl,
    load(set) { const d = { coins: 300, xp: 0, own: {}, wear: {}, games: 0, wins: 0, k: 0, d: 0, a: 0, mvp: 0, by: {}, ach: {}, q: [], day: '' }; let p = set.pf; if (!p || typeof p !== 'object') p = {}; for (const k in d) if (typeof p[k] !== typeof d[k] || p[k] == null) p[k] = d[k]; set.pf = p; M.daily(p); return p; },
    daily(p) { const t = day(); if (p.day === t && p.q.length === 3) return; p.day = t; let s = 7; for (const c of t) s = (s * 31 + c.charCodeAt(0)) >>> 0; const L = Object.keys(QP), o = []; while (o.length < 3) { s = (s * 1103515245 + 12345) >>> 0; const k = L[(s >>> 8) % L.length]; if (!o.includes(k)) o.push(k); } p.q = o.map(id => ({ id, n: 0, got: 0 })); },
    ready: p => p.q.filter(q => !q.got && q.n >= QP[q.id][1]).length,
    claim(p, i) { const q = p.q[i]; if (!q || q.got || q.n < QP[q.id][1]) return 0; q.got = 1; p.coins += QP[q.id][2]; return QP[q.id][2]; },
    has: (p, h, i) => !i || (p.own[h] || []).includes(i),
    buy(p, h, i) { const S = DB.models.SKINS[h][i]; if (!S || M.has(p, h, i) || p.coins < S.cost) return false; p.coins -= S.cost; (p.own[h] = p.own[h] || []).push(i); p.wear[h] = i; return true; },
    /* Итог матча: награды, задания, достижения */
    report(p, r) {
      M.daily(p); const base = { full: 1, brawl: .65, duel: .5, train: 0 }[r.mode] * [.8, 1, 1.25][r.diff]; if (!base) return { xp: 0, coins: 0, q: [], ach: [], from: lvl(p.xp), to: lvl(p.xp) };
      const xp = Math.round((r.win ? 150 : 85) * base + r.k * 5 + r.a * 3 + (r.mvp ? 30 : 0)), coins = Math.round((r.win ? 110 : 55) * base + (r.mvp ? 25 : 0)), from = lvl(p.xp), fresh = !p.by[r.hero]; p.xp += xp; p.coins += coins; p.games++; p.wins += r.win ? 1 : 0; p.k += r.k; p.d += r.d; p.a += r.a; p.mvp += r.mvp ? 1 : 0; const b = p.by[r.hero] = p.by[r.hero] || { g: 0, w: 0, k: 0, d: 0, a: 0 }; b.g++; b.w += r.win ? 1 : 0; b.k += r.k; b.d += r.d; b.a += r.a; const to = lvl(p.xp); let bonus = 0; if (to.n > from.n) { bonus = 60 * (to.n - from.n); p.coins += bonus; }
      const add = { games: 1, win: r.win ? 1 : 0, k: r.k, a: r.a, tw: r.towers, cs: r.cs, dmg: r.dmg, heal: r.heal, boss: r.boss, fresh: fresh ? 1 : 0, brawl: r.mode === 'brawl' ? 1 : 0, mvp: r.mvp ? 1 : 0 }, q = p.q.map(q => { const was = q.n; if (!q.got) q.n = Math.min(QP[q.id][1], q.n + Math.round(add[q.id] || 0)); return { id: q.id, was, n: q.n, of: QP[q.id][1], got: q.got }; });
      const ach = ACH.filter(a => !p.ach[a[0]] && a[4](p, r)); for (const a of ach) { p.ach[a[0]] = 1; p.coins += 50; } return { xp, coins, bonus, q, ach, from, to };
    }
  };
})(window);
