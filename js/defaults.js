export const uid = () => crypto.randomUUID();

export function emptyVault(kind) {
  const folders = ['Work', 'Reading', 'Personal'].map((name) => ({ id: uid(), name }));
  return {
    kind,
    folders,
    bookmarks: [],
    notes: [],
    prefs: { openMode: 'normal', rememberMode: true, mark: 'amber', lastFolderId: folders[1].id }
  };
}

export function decoyVault() {
  const recipes = { id: uid(), name: 'Recipes' };
  const travel = { id: uid(), name: 'Travel' };
  const now = Date.now();
  const day = 86_400_000;
  const bookmark = (title, url, folder, age) => ({
    id: uid(), title, url, folderId: folder.id, createdAt: now - age * day, visits: 0
  });
  return {
    kind: 'decoy',
    folders: [recipes, travel],
    bookmarks: [
      bookmark('Weeknight dal tadka', 'https://www.indianhealthyrecipes.com/dal-tadka/', recipes, 3),
      bookmark('Banana bread without eggs', 'https://www.bbcgoodfood.com/recipes/collection/banana-bread-recipes', recipes, 9),
      bookmark('Masala chai at home', 'https://www.seriouseats.com/masala-chai-recipe', recipes, 15),
      bookmark('Easy veg biryani', 'https://www.vegrecipesofindia.com/veg-biryani-recipe/', recipes, 22),
      bookmark('Goa in the monsoon', 'https://www.lonelyplanet.com/india/goa', travel, 4),
      bookmark('Coorg homestays', 'https://www.airbnb.co.in/coorg-india/stays', travel, 11),
      bookmark('Mysuru palace timings', 'https://www.mysorepalace.gov.in', travel, 17),
      bookmark('Hampi travel guide', 'https://www.lonelyplanet.com/india/karnataka/hampi', travel, 30),
      bookmark('Train tickets', 'https://www.irctc.co.in', travel, 41)
    ],
    notes: [
      { id: uid(), title: 'Groceries', body: '- [ ] Toor dal\n- [ ] Ghee\n- [ ] Bananas\n- [ ] Cardamom', folderId: recipes.id, updatedAt: now - 2 * day },
      { id: uid(), title: 'Weekend trip ideas', body: 'Coorg or Chikmagalur. Leave Friday evening, back Sunday night.', folderId: travel.id, updatedAt: now - 6 * day }
    ],
    prefs: { openMode: 'normal', rememberMode: true, mark: 'none', lastFolderId: recipes.id }
  };
}
