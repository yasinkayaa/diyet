import { useMemo, useState } from 'react';
import { Globe, Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { ExtraFoodItem } from '../types';
import {
  lookupLocalCalories,
  searchOpenFoodFactsTr,
  type CalorieMatchResult,
  type OnlineFoodResult,
} from '../utils/calorieLookup';

const QUICK_EXTRA_FOODS = [
  { name: 'Şekerli Türk Kahvesi', kcal: 45 },
  { name: '1 Dilim Tam Buğday Ekmeği', kcal: 70 },
  { name: '10 Çiğ Badem', kcal: 70 },
  { name: '1 Orta Meyve', kcal: 85 },
  { name: 'Sütlü Kahve / Latte', kcal: 115 },
  { name: '1 Avuç Karışık Kuruyemiş', kcal: 170 },
  { name: '1 Dilim Börek / Poğaça', kcal: 255 },
];

interface SmartExtraFoodFormProps {
  extraItems: ExtraFoodItem[];
  onAddExtraFood: (name: string, kcal: number) => void;
  onRemoveExtraFood: (itemId: string) => void;
}

export function SmartExtraFoodForm({
  extraItems,
  onAddExtraFood,
  onRemoveExtraFood,
}: SmartExtraFoodFormProps) {
  const [extraName, setExtraName] = useState('');
  const [manualKcal, setManualKcal] = useState<string | null>(null);
  const [selectedMatchNote, setSelectedMatchNote] = useState<string | null>(null);

  const [onlineResults, setOnlineResults] = useState<OnlineFoodResult[]>([]);
  const [searchingOnline, setSearchingOnline] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [onlineSearched, setOnlineSearched] = useState(false);

  const { bestMatch, suggestions } = useMemo(
    () => lookupLocalCalories(extraName),
    [extraName],
  );

  const displayedKcal =
    manualKcal !== null
      ? manualKcal
      : bestMatch
        ? String(bestMatch.estimatedKcal)
        : '';

  const isAutoFilled = manualKcal === null && bestMatch !== null;

  function handleNameChange(value: string) {
    setExtraName(value);
    setManualKcal(null);
    setSelectedMatchNote(null);
    if (onlineSearched) {
      setOnlineResults([]);
      setOnlineError(null);
      setOnlineSearched(false);
    }
  }

  function handleSelectLocalSuggestion(match: CalorieMatchResult) {
    const label = `${match.quantityLabel} ${match.entry.name}`;
    setExtraName(label);
    setManualKcal(String(match.estimatedKcal));
    setSelectedMatchNote(
      `${match.entry.name} (${match.quantityLabel}) · 100 g ≈ ${match.entry.kcalPer100g} kcal`,
    );
  }

  function handleSelectOnlineResult(item: OnlineFoodResult) {
    const kcal = item.servingKcal ?? item.kcalPer100g;
    const unitNote = item.servingKcal
      ? item.servingLabel || '1 porsiyon'
      : '100 g';
    const fullName = item.brand ? `${item.brand} ${item.name}` : item.name;
    setExtraName(`${fullName} (${unitNote})`);
    setManualKcal(String(kcal));
    setSelectedMatchNote(
      `Open Food Facts TR: ${fullName} · ${unitNote} = ${kcal} kcal (100 g: ${item.kcalPer100g} kcal)`,
    );
    setOnlineResults([]);
    setOnlineSearched(false);
  }

  async function handleOnlineSearch() {
    const q = extraName.trim();
    if (q.length < 2) return;
    setSearchingOnline(true);
    setOnlineError(null);
    setOnlineSearched(true);
    try {
      const found = await searchOpenFoodFactsTr(q);
      setOnlineResults(found);
      if (found.length === 0) {
        setOnlineError(
          'Paketli ürün veritabanında eşleşme bulunamadı. Kaloriyi sağdaki kutuya manuel girebilirsiniz.',
        );
      }
    } catch (err) {
      setOnlineResults([]);
      setOnlineError(
        err instanceof Error
          ? err.message
          : 'İnternet bağlantısı veya ürün servisi şu an yanıt vermiyor.',
      );
    } finally {
      setSearchingOnline(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const kcal = Math.round(Number(displayedKcal));
    const trimmed = extraName.trim() || 'Ek Yiyecek / İçecek';
    if (!Number.isFinite(kcal) || kcal <= 0 || kcal > 3000) return;
    onAddExtraFood(trimmed, kcal);
    setExtraName('');
    setManualKcal(null);
    setSelectedMatchNote(null);
    setOnlineResults([]);
    setOnlineError(null);
    setOnlineSearched(false);
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
      >
        <div className="sm:col-span-6">
          <div className="flex items-center justify-between mb-1 gap-2">
            <label className="block text-xs font-medium text-slate-600">
              Yiyecek veya İçecek Adı
            </label>
            <span className="text-[11px] text-teal-700 inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              Otomatik kalori bulucu
            </span>
          </div>
          <input
            type="text"
            required
            maxLength={90}
            placeholder="Örn. yarım simit, 2 dilim ekmek, 150 g tavuk, 1 latte"
            value={extraName}
            onChange={(e) => handleNameChange(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
          />
        </div>

        <div className="sm:col-span-3">
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-medium text-slate-600">
              Kalori (kcal)
            </label>
            {isAutoFilled && (
              <span className="text-[11px] text-emerald-700 font-medium">
                Otomatik
              </span>
            )}
          </div>
          <input
            type="number"
            required
            min={1}
            max={3000}
            placeholder="Otomatik veya manuel"
            value={displayedKcal}
            onChange={(e) => {
              setManualKcal(e.target.value);
              setSelectedMatchNote(null);
            }}
            className={`w-full px-3 py-2 text-sm font-mono-num border rounded-lg focus:outline-none focus:border-teal-600 ${
              isAutoFilled
                ? 'border-emerald-300 bg-emerald-50/40 text-slate-900'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          />
        </div>

        <div className="sm:col-span-3">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Bugüne Ekle
          </button>
        </div>
      </form>

      {/* Auto-match status & Online Packaged Product Search Trigger */}
      {extraName.trim().length >= 2 && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-slate-700 min-w-0">
              {selectedMatchNote ? (
                <span className="text-emerald-800 font-medium">{selectedMatchNote}</span>
              ) : bestMatch ? (
                <span>
                  Otomatik tahmin:{' '}
                  <strong className="text-slate-900">
                    {bestMatch.entry.name} ({bestMatch.quantityLabel})
                  </strong>{' '}
                  →{' '}
                  <strong className="font-mono-num text-teal-800">
                    ≈{bestMatch.estimatedKcal} kcal
                  </strong>
                  <span className="text-slate-400 ml-1.5">
                    (100 g: {bestMatch.entry.kcalPer100g} kcal)
                  </span>
                </span>
              ) : (
                <span className="text-slate-500">
                  Yerel listede doğrudan eşleşme yok. Markalı/paketli ürün aratabilir veya kaloriyi elle girebilirsiniz.
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={searchingOnline}
              onClick={handleOnlineSearch}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-teal-800 bg-white border border-teal-200 hover:bg-teal-50 rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {searchingOnline ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Globe className="w-3.5 h-3.5" />
              )}
              {searchingOnline ? 'Aranıyor...' : 'Paketli Ürün Ara'}
            </button>
          </div>

          {/* Local clickable suggestions */}
          {suggestions.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/70">
              <span className="text-[11px] text-slate-500 mr-1">Diğer eşleşmeler:</span>
              {suggestions.slice(0, 4).map((sug) => (
                <button
                  key={sug.entry.id}
                  type="button"
                  onClick={() => handleSelectLocalSuggestion(sug)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-white border border-slate-200 hover:border-teal-400 hover:text-teal-800 rounded-md text-slate-700 transition-colors"
                >
                  <span>
                    {sug.entry.name} ({sug.quantityLabel})
                  </span>
                  <span className="font-mono-num text-teal-700 font-medium">
                    {sug.estimatedKcal} kcal
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Online packaged product results (Open Food Facts TR) */}
          {onlineError && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
              {onlineError}
            </p>
          )}

          {onlineResults.length > 0 && (
            <div className="pt-2 border-t border-slate-200/70 space-y-1.5">
              <span className="text-[11px] font-medium text-slate-500 block">
                Paketli Ürün Sonuçları (seçmek için tıklayın)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {onlineResults.map((item) => {
                  const kcal = item.servingKcal ?? item.kcalPer100g;
                  const unit = item.servingKcal
                    ? item.servingLabel || '1 porsiyon'
                    : '100 g';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectOnlineResult(item)}
                      className="text-left px-3 py-2 bg-white border border-slate-200 hover:border-teal-500 hover:bg-teal-50/40 rounded-md flex items-center justify-between gap-2 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-900 truncate">
                          {item.brand ? `${item.brand} · ` : ''}
                          {item.name}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          Baz: {unit} (100 g: {item.kcalPer100g} kcal)
                        </p>
                      </div>
                      <span className="font-mono-num text-xs font-semibold text-teal-800 shrink-0">
                        {kcal} kcal
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Quick-Add Turkish Presets */}
      <div className="space-y-2">
        <span className="text-xs font-medium text-slate-500">Hızlı Ekle</span>
        <div className="flex flex-wrap items-center gap-2">
          {QUICK_EXTRA_FOODS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => onAddExtraFood(preset.name, preset.kcal)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 hover:bg-teal-50 hover:border-teal-300 rounded-lg transition-colors"
            >
              <Plus className="w-3 h-3 text-teal-700" />
              {preset.name}
              <span className="font-mono-num text-slate-400">+{preset.kcal}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Itemized List of Today's Extras */}
      {extraItems.length > 0 && (
        <div className="pt-4 border-t border-slate-100 space-y-2">
          <span className="text-xs font-semibold text-slate-600">
            Bugün Eklenenler ({extraItems.length} kayıt)
          </span>
          <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
            {extraItems.map((item) => (
              <li
                key={item.id}
                className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm bg-slate-50/40"
              >
                <div className="min-w-0">
                  <span className="font-medium text-slate-900">{item.name}</span>
                  <span className="text-xs text-slate-400 ml-2 font-mono-num">
                    {item.timeLabel}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono-num text-xs font-semibold text-amber-700">
                    +{item.kcal} kcal
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveExtraFood(item.id)}
                    aria-label={`${item.name} kaydını sil`}
                    className="p-1 text-slate-400 hover:text-rose-700 rounded transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
