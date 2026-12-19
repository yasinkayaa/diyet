export interface FoodCatalogEntry {
  id: string;
  name: string;
  aliases: string[];
  defaultUnit: string;
  kcalPerUnit: number;
  gramsPerUnit: number;
  kcalPer100g: number;
}

export interface CalorieMatchResult {
  entry: FoodCatalogEntry;
  estimatedKcal: number;
  quantityLabel: string;
  confidence: 'exact' | 'partial';
}

export interface OnlineFoodResult {
  id: string;
  name: string;
  brand: string;
  kcalPer100g: number;
  servingKcal: number | null;
  servingLabel: string | null;
}

export function normalizeTr(input: string): string {
  return input
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9.,\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const TURKISH_FOOD_DB: FoodCatalogEntry[] = [
  // Kahvaltılık & Fırın
  { id: 'simit', name: 'Simit', aliases: ['susamli simit', 'sokak simidi'], defaultUnit: 'adet', kcalPerUnit: 280, gramsPerUnit: 100, kcalPer100g: 280 },
  { id: 'pogaca', name: 'Poğaça (peynirli/sade)', aliases: ['pogaca', 'peynirli pogaca', 'sade pogaca', 'patatesli pogaca'], defaultUnit: 'adet', kcalPerUnit: 255, gramsPerUnit: 75, kcalPer100g: 340 },
  { id: 'acma', name: 'Açma', aliases: ['acma', 'zeytinli acma'], defaultUnit: 'adet', kcalPerUnit: 320, gramsPerUnit: 90, kcalPer100g: 355 },
  { id: 'borek', name: 'Su / Tepsi Böreği', aliases: ['borek', 'su boregi', 'sigara boregi', 'kol boregi', 'kiymali borek', 'peynirli borek'], defaultUnit: 'dilim', kcalPerUnit: 260, gramsPerUnit: 100, kcalPer100g: 260 },
  { id: 'gozleme', name: 'Gözleme', aliases: ['gozleme', 'peynirli gozleme', 'patatesli gozleme'], defaultUnit: 'adet', kcalPerUnit: 380, gramsPerUnit: 160, kcalPer100g: 238 },
  { id: 'ekmek_tam', name: 'Tam Buğday Ekmeği', aliases: ['tam bugday ekmek', 'tam bugday', 'kepekli ekmek', 'cavdar ekmegi'], defaultUnit: 'dilim', kcalPerUnit: 70, gramsPerUnit: 28, kcalPer100g: 250 },
  { id: 'ekmek_beyaz', name: 'Beyaz Ekmek', aliases: ['ekmek', 'beyaz ekmek', 'somun ekmek', 'francala'], defaultUnit: 'dilim', kcalPerUnit: 78, gramsPerUnit: 30, kcalPer100g: 260 },
  { id: 'lavas', name: 'Lavaş Ekmeği', aliases: ['lavas', 'tortilla'], defaultUnit: 'adet', kcalPerUnit: 175, gramsPerUnit: 65, kcalPer100g: 270 },
  { id: 'tost_kasar', name: 'Kaşarlı Tost', aliases: ['tost', 'kasarli tost', 'karisik tost'], defaultUnit: 'adet', kcalPerUnit: 330, gramsPerUnit: 130, kcalPer100g: 254 },
  { id: 'yumurta', name: 'Haşlanmış Yumurta', aliases: ['yumurta', 'haslanmis yumurta', 'omlet'], defaultUnit: 'adet', kcalPerUnit: 75, gramsPerUnit: 55, kcalPer100g: 145 },
  { id: 'menemen', name: 'Menemen', aliases: ['menemen'], defaultUnit: 'porsiyon', kcalPerUnit: 230, gramsPerUnit: 200, kcalPer100g: 115 },
  { id: 'peynir_beyaz', name: 'Beyaz Peynir', aliases: ['beyaz peynir', 'peynir'], defaultUnit: 'dilim', kcalPerUnit: 85, gramsPerUnit: 30, kcalPer100g: 280 },
  { id: 'peynir_kasar', name: 'Kaşar Peyniri', aliases: ['kasar', 'kasar peynir', 'eski kasar'], defaultUnit: 'dilim', kcalPerUnit: 105, gramsPerUnit: 30, kcalPer100g: 350 },
  { id: 'zeytin', name: 'Siyah / Yeşil Zeytin', aliases: ['zeytin', 'siyah zeytin', 'yesil zeytin'], defaultUnit: 'adet', kcalPerUnit: 7, gramsPerUnit: 4, kcalPer100g: 175 },
  { id: 'bal', name: 'Bal', aliases: ['bal', 'cicek bali'], defaultUnit: 'tatli kasigi', kcalPerUnit: 22, gramsPerUnit: 7, kcalPer100g: 305 },
  { id: 'recel', name: 'Reçel / Marmelat', aliases: ['recel', 'cilek receli', 'visne receli'], defaultUnit: 'tatli kasigi', kcalPerUnit: 25, gramsPerUnit: 10, kcalPer100g: 250 },
  { id: 'fistik_ezmesi', name: 'Fıstık Ezmesi', aliases: ['fistik ezmesi', 'yer fistigi ezmesi'], defaultUnit: 'yemek kasigi', kcalPerUnit: 95, gramsPerUnit: 16, kcalPer100g: 590 },
  { id: 'tahin_pekmez', name: 'Tahin Pekmez', aliases: ['tahin', 'pekmez', 'tahin pekmez'], defaultUnit: 'yemek kasigi', kcalPerUnit: 75, gramsPerUnit: 15, kcalPer100g: 495 },
  { id: 'tereyagi', name: 'Tereyağı', aliases: ['tereyagi', 'tereyag'], defaultUnit: 'tatli kasigi', kcalPerUnit: 36, gramsPerUnit: 5, kcalPer100g: 720 },
  { id: 'zeytinyagi', name: 'Zeytinyağı', aliases: ['zeytinyagi', 'sivi yag'], defaultUnit: 'yemek kasigi', kcalPerUnit: 90, gramsPerUnit: 10, kcalPer100g: 884 },
  { id: 'yulaf', name: 'Yulaf Ezmesi', aliases: ['yulaf', 'yulaf ezmesi'], defaultUnit: 'yemek kasigi', kcalPerUnit: 38, gramsPerUnit: 10, kcalPer100g: 380 },

  // Süt Ürünleri & İçecekler
  { id: 'turk_kahvesi_sade', name: 'Sade Türk Kahvesi', aliases: ['sade turk kahvesi', 'turk kahvesi', 'sade kahve', 'filtre kahve', 'americano', 'espresso'], defaultUnit: 'fincan', kcalPerUnit: 5, gramsPerUnit: 70, kcalPer100g: 7 },
  { id: 'turk_kahvesi_sekerli', name: 'Şekerli Türk Kahvesi', aliases: ['sekerli turk kahvesi', 'orta turk kahvesi', 'orta kahve', 'sekerli kahve'], defaultUnit: 'fincan', kcalPerUnit: 45, gramsPerUnit: 75, kcalPer100g: 60 },
  { id: 'latte', name: 'Sütlü Kahve / Latte / Cappuccino', aliases: ['latte', 'sutlu kahve', 'cappuccino', 'flat white', 'iced latte', 'nescafe', '3u1 arada'], defaultUnit: 'bardak', kcalPerUnit: 115, gramsPerUnit: 250, kcalPer100g: 46 },
  { id: 'mocha', name: 'Mocha / Aromalı Kahve', aliases: ['mocha', 'white mocha', 'caramel macchiato', 'frappe'], defaultUnit: 'bardak', kcalPerUnit: 240, gramsPerUnit: 300, kcalPer100g: 80 },
  { id: 'cay_sekerli', name: 'Şekerli Çay', aliases: ['sekerli cay', 'cay'], defaultUnit: 'bardak', kcalPerUnit: 20, gramsPerUnit: 120, kcalPer100g: 17 },
  { id: 'ayran', name: 'Ayran', aliases: ['ayran'], defaultUnit: 'bardak', kcalPerUnit: 75, gramsPerUnit: 200, kcalPer100g: 38 },
  { id: 'sut', name: 'Yarım Yağlı Süt', aliases: ['sut', 'yarim yagli sut'], defaultUnit: 'bardak', kcalPerUnit: 100, gramsPerUnit: 200, kcalPer100g: 50 },
  { id: 'kefir', name: 'Kefir', aliases: ['kefir'], defaultUnit: 'bardak', kcalPerUnit: 105, gramsPerUnit: 200, kcalPer100g: 52 },
  { id: 'yogurt', name: 'Yoğurt', aliases: ['yogurt', 'suzme yogurt'], defaultUnit: 'kase', kcalPerUnit: 95, gramsPerUnit: 150, kcalPer100g: 63 },
  { id: 'kola', name: 'Kola / Gazlı İçecek', aliases: ['kola', 'coca cola', 'pepsi', 'fanta', 'sprite', 'gazoz', 'ice tea', 'soguk cay'], defaultUnit: 'bardak', kcalPerUnit: 105, gramsPerUnit: 250, kcalPer100g: 42 },
  { id: 'meyve_suyu', name: 'Meyve Suyu / Portakal Suyu', aliases: ['meyve suyu', 'portakal suyu', 'limonata', 'visne suyu', 'seftali suyu'], defaultUnit: 'bardak', kcalPerUnit: 110, gramsPerUnit: 250, kcalPer100g: 44 },
  { id: 'maden_suyu_meyveli', name: 'Meyveli Soda', aliases: ['meyveli soda', 'limonlu soda', 'churchill'], defaultUnit: 'sise', kcalPerUnit: 75, gramsPerUnit: 200, kcalPer100g: 38 },
  { id: 'salep', name: 'Salep / Sıcak Çikolata', aliases: ['salep', 'sicak cikolata', 'boza'], defaultUnit: 'fincan', kcalPerUnit: 195, gramsPerUnit: 200, kcalPer100g: 98 },
  { id: 'bira', name: 'Bira', aliases: ['bira'], defaultUnit: 'sise', kcalPerUnit: 215, gramsPerUnit: 500, kcalPer100g: 43 },
  { id: 'sarap', name: 'Şarap', aliases: ['sarap', 'kirmizi sarap', 'beyaz sarap'], defaultUnit: 'kadeh', kcalPerUnit: 125, gramsPerUnit: 150, kcalPer100g: 83 },
  { id: 'raki', name: 'Rakı (Tek)', aliases: ['raki'], defaultUnit: 'kadeh', kcalPerUnit: 115, gramsPerUnit: 45, kcalPer100g: 255 },

  // Ana Yemekler & Fast Food
  { id: 'mercimek_corba', name: 'Mercimek Çorbası', aliases: ['mercimek corbasi', 'corba', 'ezogelin', 'domates corbasi', 'yayla corbasi', 'tarhana'], defaultUnit: 'kase', kcalPerUnit: 145, gramsPerUnit: 250, kcalPer100g: 58 },
  { id: 'pilav_pirinc', name: 'Pirinç Pilavı', aliases: ['pirinc pilavi', 'pilav'], defaultUnit: 'porsiyon', kcalPerUnit: 260, gramsPerUnit: 150, kcalPer100g: 173 },
  { id: 'pilav_bulgur', name: 'Bulgur Pilavı', aliases: ['bulgur pilavi', 'bulgur'], defaultUnit: 'porsiyon', kcalPerUnit: 215, gramsPerUnit: 150, kcalPer100g: 143 },
  { id: 'makarna', name: 'Makarna', aliases: ['makarna', 'spagetti', 'eriste', 'manti'], defaultUnit: 'porsiyon', kcalPerUnit: 290, gramsPerUnit: 180, kcalPer100g: 161 },
  { id: 'lahmacun', name: 'Lahmacun', aliases: ['lahmacun'], defaultUnit: 'adet', kcalPerUnit: 280, gramsPerUnit: 130, kcalPer100g: 215 },
  { id: 'pide', name: 'Pide (Kıymalı / Kaşarlı)', aliases: ['pide', 'kiymali pide', 'kasarli pide', 'kusbasili pide'], defaultUnit: 'porsiyon', kcalPerUnit: 580, gramsPerUnit: 250, kcalPer100g: 232 },
  { id: 'pizza', name: 'Pizza', aliases: ['pizza', 'karisik pizza', 'margarita'], defaultUnit: 'dilim', kcalPerUnit: 265, gramsPerUnit: 100, kcalPer100g: 265 },
  { id: 'hamburger', name: 'Hamburger / Cheeseburger', aliases: ['hamburger', 'burger', 'cheeseburger'], defaultUnit: 'adet', kcalPerUnit: 490, gramsPerUnit: 210, kcalPer100g: 233 },
  { id: 'patates_kizartma', name: 'Patates Kızartması', aliases: ['patates kizartmasi', 'kizarmis patates', 'fries'], defaultUnit: 'porsiyon', kcalPerUnit: 310, gramsPerUnit: 100, kcalPer100g: 310 },
  { id: 'tavuk_doner', name: 'Tavuk Döner Dürüm', aliases: ['tavuk doner', 'doner durum', 'hatay durum', 'tavuk durum'], defaultUnit: 'adet', kcalPerUnit: 520, gramsPerUnit: 250, kcalPer100g: 208 },
  { id: 'et_doner', name: 'Et Döner / İskender', aliases: ['et doner', 'iskender', 'doner'], defaultUnit: 'porsiyon', kcalPerUnit: 640, gramsPerUnit: 280, kcalPer100g: 229 },
  { id: 'adana_kebap', name: 'Adana / Urfa Kebap', aliases: ['adana', 'adana kebap', 'urfa kebap', 'kebap'], defaultUnit: 'porsiyon', kcalPerUnit: 480, gramsPerUnit: 200, kcalPer100g: 240 },
  { id: 'kofte', name: 'Izgara Köfte', aliases: ['kofte', 'izgara kofte', 'anne koftesi'], defaultUnit: 'adet', kcalPerUnit: 68, gramsPerUnit: 30, kcalPer100g: 225 },
  { id: 'cig_kofte', name: 'Çiğ Köfte Dürüm', aliases: ['cig kofte', 'cigkofte', 'cig kofte durum'], defaultUnit: 'adet', kcalPerUnit: 360, gramsPerUnit: 200, kcalPer100g: 180 },
  { id: 'tavuk_gogsu', name: 'Izgara Tavuk Göğsü', aliases: ['tavuk gogsu', 'izgara tavuk', 'tavuk sis', 'tavuk'], defaultUnit: 'porsiyon', kcalPerUnit: 245, gramsPerUnit: 150, kcalPer100g: 165 },
  { id: 'somon', name: 'Somon / Balık', aliases: ['somon', 'levrek', 'cupra', 'hamsi', 'balik', 'ton baligi'], defaultUnit: 'porsiyon', kcalPerUnit: 280, gramsPerUnit: 150, kcalPer100g: 186 },
  { id: 'kuru_fasulye', name: 'Kuru Fasulye / Nohut Yemeği', aliases: ['kuru fasulye', 'nohut', 'barbunya'], defaultUnit: 'porsiyon', kcalPerUnit: 260, gramsPerUnit: 220, kcalPer100g: 118 },
  { id: 'sarma', name: 'Zeytinyağlı Yaprak Sarma / Dolma', aliases: ['sarma', 'yaprak sarma', 'biber dolmasi', 'dolma'], defaultUnit: 'adet', kcalPerUnit: 32, gramsPerUnit: 20, kcalPer100g: 160 },
  { id: 'kisir', name: 'Kısır', aliases: ['kisir'], defaultUnit: 'kase', kcalPerUnit: 230, gramsPerUnit: 150, kcalPer100g: 153 },
  { id: 'mercimek_kofte', name: 'Mercimek Köftesi', aliases: ['mercimek koftesi'], defaultUnit: 'adet', kcalPerUnit: 42, gramsPerUnit: 30, kcalPer100g: 140 },

  // Meyveler
  { id: 'elma', name: 'Elma', aliases: ['elma', 'yesil elma', 'kirmizi elma'], defaultUnit: 'adet', kcalPerUnit: 80, gramsPerUnit: 150, kcalPer100g: 52 },
  { id: 'muz', name: 'Muz', aliases: ['muz'], defaultUnit: 'adet', kcalPerUnit: 105, gramsPerUnit: 115, kcalPer100g: 89 },
  { id: 'portakal', name: 'Portakal', aliases: ['portakal'], defaultUnit: 'adet', kcalPerUnit: 70, gramsPerUnit: 150, kcalPer100g: 47 },
  { id: 'mandalina', name: 'Mandalina', aliases: ['mandalina'], defaultUnit: 'adet', kcalPerUnit: 45, gramsPerUnit: 85, kcalPer100g: 53 },
  { id: 'armut', name: 'Armut', aliases: ['armut'], defaultUnit: 'adet', kcalPerUnit: 95, gramsPerUnit: 165, kcalPer100g: 57 },
  { id: 'kivi', name: 'Kivi', aliases: ['kivi'], defaultUnit: 'adet', kcalPerUnit: 45, gramsPerUnit: 75, kcalPer100g: 61 },
  { id: 'cilek', name: 'Çilek', aliases: ['cilek'], defaultUnit: 'kase', kcalPerUnit: 50, gramsPerUnit: 150, kcalPer100g: 33 },
  { id: 'uzum', name: 'Üzüm', aliases: ['uzum', 'siyah uzum'], defaultUnit: 'salkim', kcalPerUnit: 105, gramsPerUnit: 150, kcalPer100g: 69 },
  { id: 'karpuz', name: 'Karpuz / Kavun', aliases: ['karpuz', 'kavun'], defaultUnit: 'dilim', kcalPerUnit: 65, gramsPerUnit: 200, kcalPer100g: 32 },
  { id: 'avokado', name: 'Avokado', aliases: ['avokado'], defaultUnit: 'adet', kcalPerUnit: 240, gramsPerUnit: 150, kcalPer100g: 160 },
  { id: 'hurma', name: 'Hurma', aliases: ['hurma', 'medine hurmasi'], defaultUnit: 'adet', kcalPerUnit: 28, gramsPerUnit: 10, kcalPer100g: 280 },
  { id: 'kuru_kayisi', name: 'Kuru Kayısı / İncir', aliases: ['kuru kayisi', 'kayisi', 'kuru incir', 'incir'], defaultUnit: 'adet', kcalPerUnit: 22, gramsPerUnit: 9, kcalPer100g: 245 },

  // Kuruyemişler
  { id: 'badem', name: 'Çiğ Badem', aliases: ['badem', 'cig badem', 'kavrulmus badem'], defaultUnit: 'avuc', kcalPerUnit: 170, gramsPerUnit: 28, kcalPer100g: 595 },
  { id: 'findik', name: 'Fındık', aliases: ['findik', 'cig findik'], defaultUnit: 'avuc', kcalPerUnit: 185, gramsPerUnit: 28, kcalPer100g: 645 },
  { id: 'ceviz', name: 'Ceviz İçi', aliases: ['ceviz', 'ceviz ici'], defaultUnit: 'adet', kcalPerUnit: 33, gramsPerUnit: 5, kcalPer100g: 654 },
  { id: 'antep_fistigi', name: 'Antep Fıstığı / Kaju / Yer Fıstığı', aliases: ['antep fistigi', 'fistik', 'kaju', 'yer fistigi', 'karisik kuruyemis', 'kuruyemis'], defaultUnit: 'avuc', kcalPerUnit: 170, gramsPerUnit: 30, kcalPer100g: 570 },
  { id: 'leblebi', name: 'Leblebi', aliases: ['leblebi', 'sari leblebi', 'beyaz leblebi'], defaultUnit: 'avuc', kcalPerUnit: 105, gramsPerUnit: 30, kcalPer100g: 355 },
  { id: 'cekirdek', name: 'Ay Çekirdeği / Kabak Çekirdeği', aliases: ['cekirdek', 'ay cekirdegi', 'kabak cekirdegi'], defaultUnit: 'avuc', kcalPerUnit: 175, gramsPerUnit: 30, kcalPer100g: 584 },

  // Tatlılar & Atıştırmalıklar
  { id: 'bitter_cikolata', name: 'Bitter Çikolata', aliases: ['bitter cikolata', 'bitter'], defaultUnit: 'kare', kcalPerUnit: 28, gramsPerUnit: 5, kcalPer100g: 560 },
  { id: 'sutlu_cikolata', name: 'Sütlü Çikolata', aliases: ['cikolata', 'sutlu cikolata'], defaultUnit: 'kare', kcalPerUnit: 30, gramsPerUnit: 5.5, kcalPer100g: 545 },
  { id: 'gofret', name: 'Çikolatalı Gofret / Bar', aliases: ['gofret', 'cikolatali gofret', 'canga', 'snickers', 'browni', 'albeni', 'metro', 'karam'], defaultUnit: 'paket', kcalPerUnit: 215, gramsPerUnit: 40, kcalPer100g: 535 },
  { id: 'biskuvi', name: 'Bisküvi / Kraker', aliases: ['biskuvi', 'kraker', 'cubuk kraker', 'burcak', 'petibor', 'cizi'], defaultUnit: 'paket', kcalPerUnit: 185, gramsPerUnit: 42, kcalPer100g: 440 },
  { id: 'cips', name: 'Patates / Mısır Cipsi', aliases: ['cips', 'lays', 'doritos', 'ruffles', 'pringles', 'patlamis misir'], defaultUnit: 'kase', kcalPerUnit: 265, gramsPerUnit: 50, kcalPer100g: 530 },
  { id: 'kek', name: 'Ev Keki / Kurabiye', aliases: ['kek', 'kurabiye', 'brownie', 'muffin', 'pasta'], defaultUnit: 'dilim', kcalPerUnit: 235, gramsPerUnit: 65, kcalPer100g: 360 },
  { id: 'baklava', name: 'Baklava', aliases: ['baklava', 'fistikli baklava', 'cevizli baklava', 'soguk baklava'], defaultUnit: 'dilim', kcalPerUnit: 165, gramsPerUnit: 40, kcalPer100g: 415 },
  { id: 'kunefe', name: 'Künefe / Kadayıf', aliases: ['kunefe', 'kadayif', 'tulumba', 'lokma'], defaultUnit: 'porsiyon', kcalPerUnit: 410, gramsPerUnit: 120, kcalPer100g: 342 },
  { id: 'sutlac', name: 'Sütlaç / Muhallebi / Kazandibi', aliases: ['sutlac', 'muhallebi', 'kazandibi', 'magnolia', 'puding', 'trilece', 'profiterol'], defaultUnit: 'kase', kcalPerUnit: 265, gramsPerUnit: 170, kcalPer100g: 156 },
  { id: 'dondurma', name: 'Dondurma', aliases: ['dondurma', 'maras dondurmasi', 'magnum', 'cornetto'], defaultUnit: 'top', kcalPerUnit: 110, gramsPerUnit: 55, kcalPer100g: 200 },
  { id: 'protein_bar', name: 'Protein Bar', aliases: ['protein bar', 'granola bar', 'yulaf bar'], defaultUnit: 'adet', kcalPerUnit: 195, gramsPerUnit: 50, kcalPer100g: 390 },
];

interface ParsedQuantity {
  multiplier: number;
  unitType: 'grams' | 'unit';
  grams?: number;
  label: string;
  cleanedQuery: string;
}

function parseTurkishQuantity(raw: string): ParsedQuantity {
  const norm = normalizeTr(raw);
  let cleaned = norm;
  let qty = 1;
  let hasExplicitQty = false;

  // Handle Turkish fraction words
  if (/\byarim\b/.test(cleaned)) {
    qty = 0.5;
    hasExplicitQty = true;
    cleaned = cleaned.replace(/\byarim\b/g, ' ');
  } else if (/\bceyrek\b/.test(cleaned)) {
    qty = 0.25;
    hasExplicitQty = true;
    cleaned = cleaned.replace(/\bceyrek\b/g, ' ');
  } else if (/\bbucuk\b/.test(cleaned)) {
    const m = cleaned.match(/(\d+)\s+bucuk/);
    if (m) {
      qty = Number(m[1]) + 0.5;
      cleaned = cleaned.replace(m[0], ' ');
    } else {
      qty = 1.5;
      cleaned = cleaned.replace(/\bbucuk\b/g, ' ');
    }
    hasExplicitQty = true;
  }

  // Handle explicit grams or ml: e.g. "150 g", "200gr", "250 ml"
  const gramMatch = cleaned.match(/(\d+(?:[.,]\d+)?)\s*(g|gr|gram|ml)\b/);
  if (gramMatch) {
    const val = Number(gramMatch[1].replace(',', '.'));
    if (Number.isFinite(val) && val > 0 && val <= 3000) {
      cleaned = cleaned.replace(gramMatch[0], ' ').replace(/\s+/g, ' ').trim();
      return {
        multiplier: val / 100,
        unitType: 'grams',
        grams: val,
        label: `${val} ${gramMatch[2] === 'ml' ? 'ml' : 'g'}`,
        cleanedQuery: cleaned,
      };
    }
  }

  // Handle numeric prefix like "2 dilim", "3 adet", "1.5 kase", "10 badem"
  if (!hasExplicitQty) {
    const numMatch = cleaned.match(/(?:^|\s)(\d+(?:[.,]\d+)?)\b/);
    if (numMatch) {
      const val = Number(numMatch[1].replace(',', '.'));
      if (Number.isFinite(val) && val > 0 && val <= 50) {
        qty = val;
        hasExplicitQty = true;
        cleaned = cleaned.replace(numMatch[0], ' ');
      }
    }
  }

  // Detect unit words
  const unitMap: Array<{ re: RegExp; label: string; factor?: number }> = [
    { re: /\b(tatli kasigi|tk)\b/, label: 'tatlı kaşığı' },
    { re: /\b(yemek kasigi|yk|kasik)\b/, label: 'yemek kaşığı' },
    { re: /\b(dilim)\b/, label: 'dilim' },
    { re: /\b(adet|tane)\b/, label: 'adet' },
    { re: /\b(porsiyon|tabak)\b/, label: 'porsiyon' },
    { re: /\b(kase)\b/, label: 'kase' },
    { re: /\b(bardak|su bardagi|cay bardagi)\b/, label: 'bardak' },
    { re: /\b(fincan)\b/, label: 'fincan' },
    { re: /\b(avuc)\b/, label: 'avuç' },
    { re: /\b(kare|parca)\b/, label: 'kare' },
    { re: /\b(paket|kutu)\b/, label: 'paket' },
    { re: /\b(sise|kadeh)\b/, label: 'adet' },
    { re: /\b(top)\b/, label: 'top' },
  ];

  let detectedUnit = '';
  for (const u of unitMap) {
    if (u.re.test(cleaned)) {
      detectedUnit = u.label;
      cleaned = cleaned.replace(u.re, ' ');
      break;
    }
  }

  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  const formattedQty = Number.isInteger(qty) ? String(qty) : qty.toString().replace('.', ',');

  return {
    multiplier: qty,
    unitType: 'unit',
    label: detectedUnit ? `${formattedQty} ${detectedUnit}` : `${formattedQty}`,
    cleanedQuery: cleaned,
  };
}

function scoreEntry(entry: FoodCatalogEntry, query: string): number {
  if (!query || query.length < 2) return 0;
  const haystacks = [normalizeTr(entry.name), ...entry.aliases.map(normalizeTr)];

  let best = 0;
  for (const h of haystacks) {
    if (h === query) return 100;
    if (h.includes(query)) {
      best = Math.max(best, 85 - Math.min(20, Math.abs(h.length - query.length)));
    } else if (query.includes(h) && h.length >= 3) {
      best = Math.max(best, 78);
    } else {
      const qTokens = query.split(' ').filter((w) => w.length >= 2);
      const hTokens = h.split(' ');
      if (qTokens.length > 0) {
        const matched = qTokens.filter((qt) =>
          hTokens.some((ht) => ht.startsWith(qt) || ht.includes(qt)),
        );
        if (matched.length === qTokens.length) {
          best = Math.max(best, 70);
        } else if (matched.length > 0) {
          best = Math.max(best, Math.round((matched.length / qTokens.length) * 55));
        }
      }
    }
  }
  return best;
}

export function lookupLocalCalories(rawInput: string): {
  bestMatch: CalorieMatchResult | null;
  suggestions: CalorieMatchResult[];
} {
  if (!rawInput.trim() || rawInput.trim().length < 2) {
    return { bestMatch: null, suggestions: [] };
  }

  const parsed = parseTurkishQuantity(rawInput);
  const query = parsed.cleanedQuery || normalizeTr(rawInput);
  if (query.length < 2) {
    return { bestMatch: null, suggestions: [] };
  }

  const scored = TURKISH_FOOD_DB.map((entry) => ({
    entry,
    score: scoreEntry(entry, query),
  }))
    .filter((item) => item.score >= 35)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const results: CalorieMatchResult[] = scored.map(({ entry, score }) => {
    let estimatedKcal: number;
    let quantityLabel: string;

    if (parsed.unitType === 'grams' && parsed.grams) {
      estimatedKcal = Math.max(1, Math.round((entry.kcalPer100g * parsed.grams) / 100));
      quantityLabel = parsed.label;
    } else {
      // Special case: user typed "10 badem" or "12 findik" when defaultUnit is "avuc" (~20 nuts)
      const isNutCount =
        entry.defaultUnit === 'avuc' &&
        parsed.multiplier >= 4 &&
        !parsed.label.includes('avuç');
      if (isNutCount) {
        estimatedKcal = Math.max(1, Math.round((entry.kcalPerUnit / 20) * parsed.multiplier));
        quantityLabel = `${parsed.multiplier} adet`;
      } else {
        estimatedKcal = Math.max(1, Math.round(entry.kcalPerUnit * parsed.multiplier));
        quantityLabel = parsed.label.includes(' ')
          ? parsed.label
          : `${parsed.label} ${entry.defaultUnit}`;
      }
    }

    return {
      entry,
      estimatedKcal,
      quantityLabel,
      confidence: score >= 65 ? 'exact' : 'partial',
    };
  });

  return {
    bestMatch: results[0] ?? null,
    suggestions: results,
  };
}

/**
 * Queries the free, open Open Food Facts Turkey API for branded/packaged supermarket items
 * (e.g. "Ülker Gofret", "Eti Form", "Sütaş Ayran") without requiring any API key.
 */
export async function searchOpenFoodFactsTr(query: string): Promise<OnlineFoodResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const url = `https://tr.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
    trimmed,
  )}&search_simple=1&action=process&json=1&page_size=6&fields=code,product_name,brands,nutriments,serving_size`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error('Çevrimiçi ürün araması şu an yanıt vermiyor.');
  }

  const data = (await res.json()) as {
    products?: Array<{
      code?: string;
      product_name?: string;
      brands?: string;
      serving_size?: string;
      nutriments?: Record<string, number | string | undefined>;
    }>;
  };

  const results: OnlineFoodResult[] = [];
  for (const p of data.products ?? []) {
    const name = (p.product_name || '').trim();
    if (!name) continue;
    const n = p.nutriments ?? {};
    const kcal100 = Number(n['energy-kcal_100g'] ?? n['energy-kcal'] ?? 0);
    if (!Number.isFinite(kcal100) || kcal100 <= 0) continue;

    const kcalServingRaw = Number(n['energy-kcal_serving'] ?? 0);
    const servingKcal =
      Number.isFinite(kcalServingRaw) && kcalServingRaw > 0
        ? Math.round(kcalServingRaw)
        : null;

    results.push({
      id: p.code || `${name}_${results.length}`,
      name,
      brand: (p.brands || '').split(',')[0].trim(),
      kcalPer100g: Math.round(kcal100),
      servingKcal,
      servingLabel: p.serving_size?.trim() || null,
    });
  }

  return results;
}
