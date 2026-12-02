/** Norske navn på kjøkken fra OSM (`cuisine`). Ren; delt av visningen (fmt.js) og pakketekstene (src/pakker). */
// Norwegian labels for the OSM cuisine values that actually turn up in Oslo.
const CUISINE_NO = {
  italian: 'italiensk', pizza: 'pizza', sushi: 'sushi', japanese: 'japansk',
  chinese: 'kinesisk', thai: 'thai', indian: 'indisk', vietnamese: 'vietnamesisk',
  kebab: 'kebab', burger: 'burger', mexican: 'meksikansk', greek: 'gresk',
  french: 'fransk', spanish: 'spansk', american: 'amerikansk', asian: 'asiatisk',
  seafood: 'sjømat', vegetarian: 'vegetarisk', vegan: 'vegansk',
  coffee_shop: 'kaffebar', sandwich: 'smørbrød', bakery: 'bakeri',
  regional: 'lokal', international: 'internasjonal',
};

export function cuisineLabel(c) {
  if (!c) return null;
  const first = String(c).split(/[;,]/)[0].trim().toLowerCase();
  return CUISINE_NO[first] || first.replace(/_/g, ' ');
}
