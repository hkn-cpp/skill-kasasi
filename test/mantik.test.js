import test from 'node:test';
import assert from 'node:assert/strict';
import { metniCoz, linkCoz, birlestir, temizle, skilleriBul } from '../public/mantik.js';
import { aciklama, youtubeId, instagramYolu, ogEtiketi } from '../api/onizle.js';
import { turet, sar, cozAnahtar } from '../public/uyelik.js';

test('metinden repo ve video çıkarır', () => {
  const c = metniCoz('Harika! (https://github.com/anthropics/skills/tree/main/skills/pdf). github.com/Anthropics/skills.git\nhttps://youtu.be/dQw4w9WgXcQ?si=abc');
  assert.deepEqual(c.repolar, ['anthropics/skills']);
  assert.deepEqual(c.videolar, ['https://youtu.be/dQw4w9WgXcQ']);
});
test('komut, kısa ad ve düz metin', () => {
  assert.deepEqual(metniCoz('npx skills add obra/superpowers --skill x').repolar, ['obra/superpowers']);
  assert.deepEqual(metniCoz('obra/superpowers').repolar, ['obra/superpowers']);
  assert.equal(metniCoz('pdf okuyan skill').metin, 'pdf okuyan skill');
  assert.equal(linkCoz('https://github.com/topics/ai').tur, 'web');
  assert.equal(linkCoz('javascript:alert(1)'), null);
});
test('birleştirmede yeni olan kazanır, silinen geri gelmez', () => {
  const s = birlestir({ a: { g: 2, silindi: true }, b: { g: 1 } }, { a: { g: 1 }, b: { g: 3, x: 1 }, c: { g: 1 } });
  assert.equal(s.a.silindi, true); assert.equal(s.b.x, 1); assert.ok(s.c);
});
test('dışarıdan gelen kayıt temizlenir', () => {
  const x = temizle({ repo: 'a/b; rm -rf', url: 'javascript:1', baslik: 'x', skiller: ['iyi', 'kötü; rm'], kaynaklar: [{ url: 'javascript:1' }], durum: 'constructor' });
  assert.equal(x.repo, ''); assert.equal(x.url, ''); assert.deepEqual(x.skiller, ['iyi']); assert.deepEqual(x.kaynaklar, []); assert.equal(x.durum, 'denenecek');
});
test('skill adları ve YouTube', () => {
  assert.deepEqual(skilleriBul(['SKILL.md', 'skills/pdf/SKILL.md', 'x/README.md'], 'o/r'), ['pdf', 'r']);
  assert.equal(youtubeId(new URL('https://m.youtube.com/shorts/dQw4w9WgXcQ?x=1')), 'dQw4w9WgXcQ');
  assert.equal(aciklama('"shortDescription":"a \\"b\\"\\nhttps://github.com/o/r/x"'), 'a "b"\nhttps://github.com/o/r/x');
});
test('Instagram linki ve önizleme etiketi', () => {
  assert.equal(instagramYolu(new URL('https://www.instagram.com/kisi/reel/ABC_12-3/?igsh=1')), '/reel/ABC_12-3/');
  assert.equal(instagramYolu(new URL('https://instagram.com.kotu.com/reel/ABC123/')), null);
  assert.equal(ogEtiketi('<meta property="og:title" content="A on Instagram: &quot;x &#x131;&quot;">', 'title'), 'A on Instagram: "x ı"');
});
test('git@ adresi repo sayılır', () => assert.deepEqual(metniCoz('git clone git@github.com:o/r.git').repolar, ['o/r']));
test('kasa anahtarı yalnızca doğru şifreyle açılır', async () => {
  const a = await turet('ali', 'dogru şifre'), b = await turet('ali', 'yanlış');
  assert.match(a.kanit, /^[0-9a-f]{64}$/); assert.notEqual(a.kanit, b.kanit);
  const s = await sar('A'.repeat(32), a.kilit);
  assert.equal(await cozAnahtar(s, a.kilit), 'A'.repeat(32));
  await assert.rejects(cozAnahtar(s, b.kilit));
});
