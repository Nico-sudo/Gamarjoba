export let data;
export async function loadData() {
  const r = await fetch('data.json'); if (!r.ok) throw new Error('The lessons could not be loaded.');
  data = await r.json();
  data.byId = Object.fromEntries(data.words.map((w) => [w.id, w]));
  data.essential = data.packs.filter((p) => p.essential).flatMap((p) => p.words);
  return data;
}
