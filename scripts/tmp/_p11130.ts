const { playWeek, startCareer } = await import('../lib/savegen')
const g = startCareer('m', 4242)
let n = 0
while (!(g.season === 1 && g.week >= 37) && n++ < 120) playWeek(g)
const p = g.players[11130]
console.log(g.season, g.week, JSON.stringify({ name: p?.name, age: p?.age, acad: p?.acad, youth: p?.youth, club: p?.clubId, loanFrom: p?.loanFrom, loanAcad: p?.loanAcad, trait: p?.trait, fa: (p as any)?.fa, from: (p as any)?.origin }))
