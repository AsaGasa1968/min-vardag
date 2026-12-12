import type { Activity } from './types'

// Symboler att välja bland, med svenska sökord så att appen kan gissa en passande symbol.
export const ICONS: { icon: string; words: string[] }[] = [
  { icon: '🧺', words: ['tvätt', 'tvätta', 'kläder', 'hänga'] },
  { icon: '🍳', words: ['middag', 'mat', 'lunch', 'frukost', 'koka', 'steka'] },
  { icon: '🍽️', words: ['disk', 'diska', 'äta', 'duka'] },
  { icon: '🧽', words: ['städa', 'kök', 'torka', 'rengör'] },
  { icon: '🛁', words: ['badrum', 'toalett', 'dusch', 'bada'] },
  { icon: '🧹', words: ['dammsug', 'sopa', 'golv'] },
  { icon: '🪶', words: ['damm', 'dammtorka'] },
  { icon: '🛒', words: ['handla', 'affär', 'inköp', 'ica', 'coop'] },
  { icon: '📝', words: ['planera', 'lista', 'skriva', 'matsedel'] },
  { icon: '🧊', words: ['frys', 'frysa', 'kyl'] },
  { icon: '🔧', words: ['laga', 'reparera', 'fixa', 'verktyg'] },
  { icon: '🗑️', words: ['sopor', 'soporna', 'skräp', 'pant', 'återvinn'] },
  { icon: '🛏️', words: ['bädda', 'säng', 'lakan', 'sova'] },
  { icon: '🌱', words: ['blommor', 'vattna', 'växt'] },
  { icon: '🏃', words: ['löp', 'löparkurs', 'spring', 'jogg', 'träning', 'träna'] },
  { icon: '🏋️', words: ['gym', 'styrka'] },
  { icon: '🚶', words: ['promenad', 'gå ut'] },
  { icon: '🚴', words: ['cykel', 'cykla'] },
  { icon: '🏊', words: ['simma', 'sim', 'badhus'] },
  { icon: '🎤', words: ['kör', 'sjunga', 'sång'] },
  { icon: '🎵', words: ['musik', 'spela', 'gitarr', 'piano'] },
  { icon: '🏫', words: ['sbh', 'skola', 'kurs', 'lektion', 'jobb', 'arbete'] },
  { icon: '📚', words: ['läsa', 'läxa', 'plugga', 'bok'] },
  { icon: '💬', words: ['terapi', 'samtal', 'psykolog', 'kurator', 'prata'] },
  { icon: '💊', words: ['medicin', 'tablett'] },
  { icon: '🩺', words: ['läkare', 'doktor', 'vård', 'tandläkare', 'tand'] },
  { icon: '✂️', words: ['frisör', 'klippa'] },
  { icon: '🚌', words: ['buss', 'resa', 'tåg'] },
  { icon: '💳', words: ['räkning', 'betala', 'bank', 'pengar'] },
  { icon: '📞', words: ['ringa', 'telefon'] },
  { icon: '👥', words: ['träffa', 'vän', 'kompis', 'fika', 'familj'] },
  { icon: '🎮', words: ['spel', 'gaming', 'dator'] },
  { icon: '📺', words: ['film', 'tv-', 'serie'] },
  { icon: '🎨', words: ['måla', 'rita', 'pyssla'] },
  { icon: '🐕', words: ['hund', 'katt', 'djur'] },
  { icon: '🪒', words: ['rakapparat', 'rakhyvel', 'raka', 'skägg', 'trimmer'] },
  { icon: '🚿', words: ['duscha', 'tvätta sig', 'hygien'] },
  { icon: '😴', words: ['vila', 'paus'] },
  { icon: '✝️', words: ['kyrka', 'gudstjänst', 'mässa', 'bön'] },
]

export function guessIcon(name: string, category = ''): string {
  const n = name.toLowerCase()
  // Längsta träffen vinner, så att "dammtorka" inte blir dammsuga.
  let best = '', len = 0
  for (const { icon, words } of ICONS) for (const w of words) if (n.includes(w) && w.length > len) { best = icon; len = w.length }
  if (best) return best
  const c = category.toLowerCase()
  if (c.includes('fritid')) return '🎈'
  if (c.includes('terapi')) return '💬'
  if (c.includes('hem')) return '🏠'
  if (c.includes('ärende')) return '🛍️'
  return '📌'
}

// Stjärnan byttes mot ett kors; en redan vald stjärna visas som kors.
export const iconOf = (a: Activity) => (a.icon === '⭐' ? '✝️' : a.icon) || guessIcon(a.name, a.category)
