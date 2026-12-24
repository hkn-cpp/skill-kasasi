// Tarayıcının GitHub sınırı dolduğunda (okul, iş yeri gibi ortak ağlar) devreye giren önbellekli yedek.
// GITHUB_TOKEN tanımlıysa sınır saatte 5000 istektir.
const basliklar = { accept: 'application/vnd.github+json', 'user-agent': 'SkillKasasi', ...(process.env.GITHUB_TOKEN && { authorization: 'Bearer ' + process.env.GITHUB_TOKEN }) };
const al = yol => fetch('https://api.github.com/repos/' + yol, { headers: basliklar, signal: AbortSignal.timeout(8000) });

export default async function handler(req, res) {
  const ad = String(req.query.ad || '');
  if (!/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[\w.-]{1,100}$/.test(ad) || /\/\.{1,2}$/.test(ad)) return res.status(400).json({ hata: 'gecersiz ad' });
  try {
    const [r, a] = await Promise.all([al(ad), al(ad + '/git/trees/HEAD?recursive=1')]);
    if (r.status === 404) return res.status(404).json({ hata: 'yok' });
    if (!r.ok) return res.status(429).json({ hata: 'sinir' });
    const b = await r.json();
    if (b.private) return res.status(404).json({ hata: 'yok' });
    const tree = a.ok ? (await a.json()).tree.filter(t => /(^|\/)SKILL\.md$|^\.claude-plugin\/marketplace\.json$/.test(t.path)).slice(0, 500).map(t => ({ path: t.path })) : [];
    res.setHeader('Cache-Control', 's-maxage=21600, stale-while-revalidate=86400');
    res.status(200).json({ b: { full_name: b.full_name, html_url: b.html_url, description: b.description, stargazers_count: b.stargazers_count, topics: b.topics }, tree });
  } catch { res.status(502).json({ hata: 'github' }); }
}
