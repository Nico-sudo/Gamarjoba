// Every page below was opened and read while the curriculum was written (December 2026).
// An entry lists a source only if that page showed the same Georgian word or pattern.
const book2 = (n, title) => ({ title: `book2 / 50languages English-Georgian, "${title}"`, url: `https://www.goethe-verlag.com/book2/EN/ENKA/ENKA${String(n).padStart(3, '0')}.HTM`, kind: 'course' });
export const SOURCES = {
  eg50: { title: 'EasyGeorgian, 50 Essential Georgian Phrases (PDF)', url: 'https://easygeorgian-staging.pages.dev/50-Essential-Georgian-Phrases.pdf', kind: 'phrasebook' },
  toast: { title: 'EasyGeorgian, How to give a toast at a Georgian supra', url: 'https://easygeorgian-website.pages.dev/blog/georgian-toasts/', kind: 'culture' },
  mad: { title: 'Madloba.info, What do Georgians say when they clink glasses?', url: 'https://madloba.info/en/faq/holidays-and-traditions/what-georgians-say-when-toasting/', kind: 'culture' },
  dwv: { title: 'Wikivoyage (German), Sprachführer Georgisch', url: 'https://de.wikivoyage.org/wiki/Sprachf%C3%BChrer_Georgisch', kind: 'phrasebook' },
  ph1: { title: 'Pinhok, Georgian phrases you can use immediately', url: 'https://checkout.pinhok.com/kb/georgian/699/20-georgian-phrases-you-can-use-immediately', kind: 'vocabulary' },
  ph2: { title: 'Pinhok, Family members in Georgian', url: 'https://distance.pinhok.com/kb/georgian/702/georgian-family-members', kind: 'vocabulary' },
  ling: { title: 'Ling, Basic Georgian phrases', url: 'https://ling-app.com/blog/basic-georgian-phrases/', kind: 'phrasebook' },
  itk: { title: 'italki article, Greetings and wishes in Georgian', url: 'https://italki.com/en/article/1115/greetings-wishes-in-georgian', kind: 'teacher article' },
  slang: { title: 'Wikipedia, Georgian slang', url: 'https://en.wikipedia.org/wiki/Georgian_slang', kind: 'reference' },
  gram: { title: 'Georgian grammar (PDF, Internet Archive), section on contractions', url: 'https://ia804502.us.archive.org/4/items/georgian_language/georgian_language.pdf', kind: 'grammar' },
  coe: { title: 'Council of Europe, Georgian reference level descriptions A1-B2', url: 'https://rm.coe.int/georgian-reference-level-descriptions-a1-a2-b1-b2-cefr/168077b6f5', kind: 'curriculum standard' },
  gv4: book2(4, 'Family Members'), gv5: book2(5, 'Getting to know others'), gv6: book2(6, 'At school'),
  gv10: book2(10, 'The time'), gv12: book2(12, 'Yesterday, today, tomorrow'), gv14: book2(14, 'Beverages'),
  gv17: book2(17, 'Fruits and food'), gv21: book2(21, 'In the kitchen'), gv22: book2(22, 'Small Talk 1'),
  gv23: book2(23, 'Small Talk 2'), gv24: book2(24, 'Small Talk 3'), gv58: book2(58, 'Feelings'),
  gv65: book2(65, 'Asking questions 2'), gv66: book2(66, 'Negation 1'), gv72: book2(72, 'to like something'),
  gv73: book2(73, 'to want something'), gv74: book2(74, 'to have to do something'), gv76: book2(76, 'asking for something'),
  gv77: book2(77, 'giving reasons 1'), gv91: book2(91, 'Imperative 1'), gv102: book2(102, 'Adverbs'),
};
