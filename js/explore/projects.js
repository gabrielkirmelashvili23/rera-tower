// The one building this explorer opens: Rera Tower, floors 4 to 17, twenty homes on each.
import { tr } from '../homes.js';
const IDS = Array.from({ length: 14 }, (_, i) => String(i + 4));
export const PROJECT = { name: 'Rera Tower', slug: 'rera', block: 'R', open: IDS, levels: IDS.map((id) => ({ id, y: 0, h: 3.3 })), blocks: { R: {} }, number: (level, id) => String(11 + (level - 4) * 20 + (+id - 1)), data: 'data/floor-rera.json', inv: 'data/inventory-rera.json',
  single: true, tall: true, tower: true, mid: [1, 1], shade: 44,
  ceiling: [tr('3 m ceiling', 'ჭერი 3 მ'), tr('No ceiling height is published. 3 m is our assumption.', 'ჭერის სიმაღლე გამოქვეყნებული არ არის. 3 მ ჩვენი დაშვებაა.'), tr('Our assumption', 'ჩვენი დაშვება')],
  glass: [tr('Floor-to-ceiling glass', 'ვიტრაჟი იატაკიდან ჭერამდე'), tr('The published plan shows where the glass line is. How it divides into windows and doors is our assumption.', 'გეგმაზე ჩანს, სად გადის ვიტრაჟი. ფანჯრებად და კარებად დაყოფა ჩვენი დაშვებაა.'), tr('Published floor picture', 'გამოქვეყნებული გეგმა')],
  outside: tr('Streets and building heights outside are real map data. House fronts are generated.', 'ქუჩები და შენობების სიმაღლე რუკის ნამდვილი მონაცემებია. სახლების ფასადები გენერირებულია.'), balcony: tr('Real streets and hills, generated house fronts', 'ნამდვილი ქუჩები და მთები, გენერირებული ფასადები') };
