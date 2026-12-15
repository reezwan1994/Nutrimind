import React, { useState } from 'react';
import {
  UploadCloud,
  FileText,
  Sparkles,
  Check,
  Plus,
  Trash2,
  Edit2,
  Search,
  CheckCircle2,
  XCircle,
  AlertCircle,
  FileSpreadsheet,
  Calendar,
  Layers,
  ArrowRight,
} from 'lucide-react';
import {
  DietPreference,
  FoodItem,
  FoodMappingItem,
  MealCategory,
  MessMenuDay,
  MessMenuMeal,
} from '../../types/nutrition';
import {
  ExtractedDay,
  createExtractedDishItem,
  findOrCreateFoodItem,
  formatScheduleToText,
  parseExcelOrCsvFileWithSchedule,
  parseMenuTextToSchedule,
} from '../../utils/menuParser';

interface UploadMenuViewProps {
  messMenu: Record<string, MessMenuDay>;
  storeItems: FoodItem[];
  foodMappings: FoodMappingItem[];
  onUpdateMessMenu: (newMenu: Record<string, MessMenuDay>) => void;
  onAddStoreItem: (item: FoodItem) => void;
  onUpdateStoreItem: (item: FoodItem) => void;
  onDeleteStoreItem: (id: string) => void;
  onUpdateMappings: (mappings: FoodMappingItem[]) => void;
}

export const UploadMenuView: React.FC<UploadMenuViewProps> = ({
  messMenu,
  storeItems,
  foodMappings,
  onUpdateMessMenu,
  onAddStoreItem,
  onUpdateStoreItem,
  onDeleteStoreItem,
  onUpdateMappings,
}) => {
  const [activeTab, setActiveTab] = useState<'mess' | 'store' | 'mapping'>('mess');

  // TAB A: Mess Menu Upload State
  const [menuText, setMenuText] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [isFileReading, setIsFileReading] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [extractedSchedule, setExtractedSchedule] = useState<ExtractedDay[] | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [extractSuccessMsg, setExtractSuccessMsg] = useState('');
  const [publishSuccessMsg, setPublishSuccessMsg] = useState('');

  // Selected Day tab to inspect in Currently Active Menu
  const [viewActiveDay, setViewActiveDay] = useState<string>('Sunday');

  // TAB B: Store Item State
  const [storeSearch, setStoreSearch] = useState('');
  const [storeFilter, setStoreFilter] = useState<'all' | 'Canteen' | 'Fresh & Green'>('all');
  const [dietFilter, setDietFilter] = useState<'all' | DietPreference>('all');
  const [isAddStoreModalOpen, setIsAddStoreModalOpen] = useState(false);
  const [editingStoreItem, setEditingStoreItem] = useState<FoodItem | null>(null);

  // Add/Edit store item form states
  const [formName, setFormName] = useState('');
  const [formStore, setFormStore] = useState<'Canteen' | 'Fresh & Green' | 'Other'>('Canteen');
  const [formCategory, setFormCategory] = useState<FoodItem['category']>('snack');
  const [formServing, setFormServing] = useState('1 serving (100g)');
  const [formPrice, setFormPrice] = useState(20);
  const [formCalories, setFormCalories] = useState(120);
  const [formProtein, setFormProtein] = useState(6.0);
  const [formCarbs, setFormCarbs] = useState(15.0);
  const [formFat, setFormFat] = useState(4.0);
  const [formFibre, setFormFibre] = useState(2.0);
  const [formDiet, setFormDiet] = useState<DietPreference>('vegetarian');
  const [formAllergens, setFormAllergens] = useState('');
  const [formSource, setFormSource] = useState('Product label');
  const [formAvailable, setFormAvailable] = useState(true);

  // TAB C: Food Mapping State
  const [mappingList, setMappingList] = useState<FoodMappingItem[]>(foodMappings);

  /**
   * Handle File Upload (Excel .xlsx, .xls, .csv, .txt)
   */
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsFileReading(true);
    setUploadedFileName(file.name);
    setExtractSuccessMsg('');
    setPublishSuccessMsg('');

    try {
      // Parse file using SheetJS with 2D grid recognition
      const { text, schedule } = await parseExcelOrCsvFileWithSchedule(file);
      setMenuText(text);

      if (schedule.length > 0) {
        setExtractedSchedule(schedule);
        setExtractSuccessMsg(
          `Successfully extracted ${file.name}! Found ${schedule.length} day(s) with menu items. Review preview below.`
        );
      } else if (text.trim()) {
        const fallback = parseMenuTextToSchedule(text);
        if (fallback.length > 0) {
          setExtractedSchedule(fallback);
          setExtractSuccessMsg(
            `Extracted ${fallback.length} day(s) from ${file.name}. Review preview below.`
          );
        } else {
          await triggerBackendExtraction(text);
        }
      } else {
        alert('Could not find readable menu data in file. Please ensure file contains days and meals, or paste text directly.');
      }
    } catch (err: any) {
      console.error('File parsing error:', err);
      alert(`Could not parse file: ${err.message || 'Unknown format'}. Please paste text directly.`);
    } finally {
      setIsFileReading(false);
      e.target.value = '';
    }
  };

  /**
   * Manual trigger: Extract Menu Information from pasted text
   */
  const handleExtractFromText = async () => {
    if (!menuText.trim()) {
      alert('Please enter or paste menu text first.');
      return;
    }

    setIsExtracting(true);
    setExtractSuccessMsg('');
    setPublishSuccessMsg('');

    // First try fast client-side parsing
    const localSchedule = parseMenuTextToSchedule(menuText);
    if (localSchedule.length > 0) {
      setExtractedSchedule(localSchedule);
      setExtractSuccessMsg(
        `Parsed ${localSchedule.length} day(s) from menu text! You can edit dishes below before publishing.`
      );
      setIsExtracting(false);
      return;
    }

    // Otherwise invoke backend with safety timeout
    await triggerBackendExtraction(menuText);
    setIsExtracting(false);
  };

  const triggerBackendExtraction = async (text: string) => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const res = await fetch('/api/gemini/extract-menu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ menuText: text }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      const data = await res.json();

      if (data.success && Array.isArray(data.data) && data.data.length > 0) {
        setExtractedSchedule(data.data);
        setExtractSuccessMsg(
          data.mode === 'gemini-3.8-flash'
            ? 'Menu extracted with Gemini 3.8 Flash! Review preview below.'
            : 'Menu parsed with structured parser. Review preview below.'
        );
      } else {
        // Fallback parser
        const fallback = parseMenuTextToSchedule(text);
        if (fallback.length > 0) {
          setExtractedSchedule(fallback);
          setExtractSuccessMsg('Extraction preview ready. Review preview below.');
        } else {
          alert('Could not find day headings in text. Please ensure days (e.g. Sunday, Monday) and meal categories (Breakfast, Lunch, Dinner) are present.');
        }
      }
    } catch (e) {
      const fallback = parseMenuTextToSchedule(text);
      if (fallback.length > 0) {
        setExtractedSchedule(fallback);
        setExtractSuccessMsg('Extracted schedule from text.');
      } else {
        alert('Server unreachable or timeout. Please check menu text format.');
      }
    }
  };

  /**
   * Publish confirmed menu to the active campus schedule.
   * Only the extracted data will be published. Past data is completely removed.
   */
  const handlePublishMenu = () => {
    if (!extractedSchedule || extractedSchedule.length === 0) {
      alert('No extracted menu schedule to publish.');
      return;
    }

    setIsPublishing(true);

    // ONLY the extracted data will be published!
    // All past mess menu data is completely removed!
    const updatedMenu: Record<string, MessMenuDay> = {};

    extractedSchedule.forEach((dayEntry) => {
      const day = dayEntry.day_of_week;
      const validCategories: MealCategory[] = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];

      const dayMeals: Record<string, MessMenuMeal> = {
        Breakfast: { category: 'Breakfast', name: 'Breakfast Meal', dishes: [], timings: '7:30 AM - 9:30 AM' },
        Lunch: { category: 'Lunch', name: 'Lunch Meal', dishes: [], timings: '12:30 PM - 2:30 PM' },
        Snacks: { category: 'Snacks', name: 'Snacks Meal', dishes: [], timings: '5:00 PM - 6:30 PM' },
        Dinner: { category: 'Dinner', name: 'Dinner Meal', dishes: [], timings: '7:45 PM - 9:45 PM' },
      };

      validCategories.forEach((cat) => {
        const dishNames: string[] = dayEntry.meals[cat] || [];
        // Deduplicate dishes inside each meal so no repetitive items occur
        const seenNames = new Set<string>();
        const uniqueNames: string[] = [];
        dishNames.forEach((d) => {
          const trimmed = d.trim();
          const key = trimmed.toLowerCase();
          if (trimmed && !seenNames.has(key)) {
            seenNames.add(key);
            uniqueNames.push(trimmed);
          }
        });

        if (uniqueNames.length > 0) {
          const dishes = uniqueNames.map((name: string, idx: number) => {
            // Create dedicated food item preserving the EXACT extracted dish name!
            return createExtractedDishItem(name, cat, day, idx, storeItems);
          });

          dayMeals[cat] = {
            category: cat,
            name: `${cat}: ${dishes.map((d) => d.name).join(', ')}`,
            dishes,
            timings:
              cat === 'Breakfast'
                ? '7:30 AM - 9:30 AM'
                : cat === 'Lunch'
                ? '12:30 PM - 2:30 PM'
                : cat === 'Snacks'
                ? '5:00 PM - 6:30 PM'
                : '7:45 PM - 9:45 PM',
          };
        }
      });

      updatedMenu[day] = {
        day_of_week: day,
        meals: dayMeals,
      };
    });

    // Replace the entire mess menu with ONLY the extracted schedule!
    onUpdateMessMenu(updatedMenu);
    setIsPublishing(false);
    const publishedDayNames = extractedSchedule.map((d) => d.day_of_week);
    setPublishSuccessMsg(
      `Menu published successfully! Only the ${extractedSchedule.length} extracted day(s) (${publishedDayNames.join(', ')}) are active. Past menu data has been removed.`
    );
    setViewActiveDay(extractedSchedule[0].day_of_week);

    // Scroll smoothly to published menu section
    setTimeout(() => {
      const section = document.getElementById('published-mess-menu-section');
      if (section) {
        section.scrollIntoView({ behavior: 'smooth' });
      }
    }, 100);
  };

  /**
   * Helper to edit a dish in the extracted preview before publishing
   */
  const handleUpdatePreviewDish = (
    dayIndex: number,
    cat: MealCategory,
    dishIndex: number,
    newVal: string
  ) => {
    if (!extractedSchedule) return;
    const updated = [...extractedSchedule];
    if (!updated[dayIndex].meals[cat]) {
      updated[dayIndex].meals[cat] = [];
    }
    if (newVal.trim()) {
      updated[dayIndex].meals[cat][dishIndex] = newVal.trim();
    } else {
      updated[dayIndex].meals[cat].splice(dishIndex, 1);
    }
    setExtractedSchedule(updated);
  };

  const handleAddPreviewDish = (dayIndex: number, cat: MealCategory) => {
    if (!extractedSchedule) return;
    const dish = prompt(`Add new dish for ${extractedSchedule[dayIndex].day_of_week} ${cat}:`);
    if (dish && dish.trim()) {
      const updated = [...extractedSchedule];
      if (!updated[dayIndex].meals[cat]) {
        updated[dayIndex].meals[cat] = [];
      }
      updated[dayIndex].meals[cat].push(dish.trim());
      setExtractedSchedule(updated);
    }
  };

  // Store Item Save handler
  const handleSaveStoreItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    const allergens = formAllergens
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const item: FoodItem = {
      id: editingStoreItem?.id || `store_custom_${Date.now()}`,
      name: formName.trim(),
      category: formCategory,
      store: formStore,
      standard_serving: formServing,
      nutrition_basis: 'per_serving',
      price_inr: Number(formPrice),
      calories: Number(formCalories),
      protein: Number(formProtein),
      carbs: Number(formCarbs),
      fat: Number(formFat),
      fibre: Number(formFibre),
      diet_type: formDiet,
      allergens,
      source: formSource,
      is_verified: true,
      is_available: formAvailable,
      micronutrients: {
        calcium_mg: 50,
        iron_mg: 1.2,
      },
    };

    if (editingStoreItem) {
      onUpdateStoreItem(item);
    } else {
      onAddStoreItem(item);
    }

    setIsAddStoreModalOpen(false);
    setEditingStoreItem(null);
  };

  const openEditModal = (item: FoodItem) => {
    setEditingStoreItem(item);
    setFormName(item.name);
    setFormStore((item.store as any) || 'Canteen');
    setFormCategory(item.category);
    setFormServing(item.standard_serving);
    setFormPrice(item.price_inr || 0);
    setFormCalories(item.calories);
    setFormProtein(item.protein);
    setFormCarbs(item.carbs);
    setFormFat(item.fat);
    setFormFibre(item.fibre);
    setFormDiet(item.diet_type);
    setFormAllergens(item.allergens.join(', '));
    setFormSource(item.source);
    setFormAvailable(item.is_available !== false);
    setIsAddStoreModalOpen(true);
  };

  const openNewModal = () => {
    setEditingStoreItem(null);
    setFormName('');
    setFormStore('Canteen');
    setFormCategory('snack');
    setFormServing('1 serving (100g)');
    setFormPrice(20);
    setFormCalories(120);
    setFormProtein(6.0);
    setFormCarbs(15.0);
    setFormFat(4.0);
    setFormFibre(2.0);
    setFormDiet('vegetarian');
    setFormAllergens('');
    setFormSource('Product label');
    setFormAvailable(true);
    setIsAddStoreModalOpen(true);
  };

  // Food Mapping status toggle
  const toggleMappingStatus = (id: string, status: 'accepted' | 'rejected') => {
    const updated = mappingList.map((m) =>
      m.id === id ? { ...m, status, is_verified: status === 'accepted' } : m
    );
    setMappingList(updated);
    onUpdateMappings(updated);
  };

  // All 7 days for the active published menu viewer
  const allDaysList = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  return (
    <div className="space-y-6">
      {/* Tab Navigation matching Section 9 */}
      <div className="bg-white rounded-3xl p-6 border border-emerald-100 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-emerald-50">
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">
              Upload Menu & Data Management
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Maintain campus mess schedules, canteen catalogues, and food mappings.
            </p>
          </div>
        </div>

        {/* 3 Tabs */}
        <div className="flex items-center gap-2 pt-4 overflow-x-auto">
          {[
            { id: 'mess', label: 'A. Monthly Mess Menu' },
            { id: 'store', label: 'B. Canteen & Fresh and Green Store Items' },
            { id: 'mapping', label: 'C. Food Mapping Workflow' },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-2 px-4 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-orange-500 text-white shadow-xs'
                    : 'bg-emerald-50 text-slate-700 hover:text-slate-900 hover:bg-emerald-100/50'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB A: Monthly Mess Menu */}
      {activeTab === 'mess' && (
        <div className="space-y-6 animate-in fade-in">
          {/* Section: Upload or Paste Menu */}
          <div className="bg-white rounded-3xl p-6 border border-emerald-100 shadow-2xs space-y-5">
            <div>
              <span className="text-[10px] font-bold text-orange-700 bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200 uppercase tracking-wider">
                6-Step Menu Workflow
              </span>
              <h2 className="text-base font-extrabold text-slate-900 mt-1">
                Upload or Paste Campus Mess Menu
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Upload Excel (.xlsx, .xls), CSV, or paste weekly schedule. The parser extracts all days, meals, and dishes.
              </p>
            </div>

            {/* Workflow Steps Indicator */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-center text-[10px] font-bold">
              {[
                '1. Upload / Paste',
                '2. Extract Info',
                '3. Editable Preview',
                '4. Corrections',
                '5. Confirm',
                '6. Publish',
              ].map((step, idx) => (
                <div
                  key={step}
                  className={`p-2 rounded-xl border ${
                    extractedSchedule
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-slate-50 text-slate-500 border-slate-200'
                  }`}
                >
                  {step}
                </div>
              ))}
            </div>

            {/* File Upload & Paste Box */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-8">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Mess Menu Text (or auto-extracted from Excel)
                  </label>
                  {uploadedFileName && (
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                      File: {uploadedFileName}
                    </span>
                  )}
                </div>
                <textarea
                  rows={8}
                  placeholder={`Sunday
Breakfast: Aloo Pyaaz Paratha, Chutney, Dahi, Boiled Eggs (2)
Lunch: Kadi Pakora, Aloo Jeera, Kali Masoor Dal, Masala Chaas
Snacks: Paani Puri, Imli Pani, Tea
Dinner: Veg Korma, Arhar Dal, Ice Cream, Chicken Biryani, Veg Raita`}
                  value={menuText}
                  onChange={(e) => setMenuText(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs font-mono text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                ></textarea>
              </div>

              <div className="md:col-span-4 flex flex-col justify-between">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Upload Menu Document
                  </label>
                  <label className="flex flex-col items-center justify-center border-2 border-dashed border-emerald-200 hover:border-orange-400 bg-emerald-50/40 hover:bg-orange-50/30 rounded-2xl p-6 text-center cursor-pointer transition-all">
                    <FileSpreadsheet className="w-8 h-8 text-emerald-600 mb-2" />
                    <span className="text-xs font-bold text-slate-800">Choose Excel or CSV File</span>
                    <span className="text-[10px] text-slate-500 mt-0.5">Supports .xlsx, .xls, .csv, .txt</span>
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv,.txt"
                      className="hidden"
                      onChange={handleFileUpload}
                      disabled={isFileReading}
                    />
                  </label>
                  {isFileReading && (
                    <p className="text-xs text-orange-600 font-bold mt-2 text-center">
                      Reading Excel spreadsheet cells...
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleExtractFromText}
                  disabled={isExtracting || isFileReading}
                  className="w-full mt-4 bg-orange-500 hover:bg-orange-600 text-white font-bold py-3.5 px-4 rounded-xl text-xs transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isExtracting ? 'Extracting Menu Schedule...' : 'Extract Menu Information'}</span>
                </button>
              </div>
            </div>

            {extractSuccessMsg && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-800 flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{extractSuccessMsg}</span>
              </div>
            )}

            {publishSuccessMsg && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{publishSuccessMsg}</span>
              </div>
            )}
          </div>

          {/* Editable Preview & Confirm Schedule */}
          {extractedSchedule && extractedSchedule.length > 0 && (
            <div className="bg-white rounded-3xl p-6 border border-emerald-100 shadow-2xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Extracted Schedule Preview (Editable)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Review and edit dishes directly. Click "Confirm & Publish" to update your campus menu.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handlePublishMenu}
                  disabled={isPublishing}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-3 rounded-xl text-xs transition-colors shadow-sm flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                >
                  <Check className="w-4 h-4" />
                  <span>{isPublishing ? 'Publishing...' : 'Confirm & Publish Menu'}</span>
                </button>
              </div>

              <div className="space-y-4">
                {extractedSchedule.map((day, dayIdx) => (
                  <div key={dayIdx} className="p-4 rounded-2xl bg-emerald-50/40 border border-emerald-100">
                    <span className="text-xs font-black text-slate-900 uppercase tracking-wider block mb-2">
                      Day: {day.day_of_week}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {(['Breakfast', 'Lunch', 'Snacks', 'Dinner'] as MealCategory[]).map((mCat) => {
                        const dishes = day.meals[mCat] || [];
                        return (
                          <div key={mCat} className="bg-white p-3 rounded-xl border border-slate-200 flex flex-col justify-between">
                            <div>
                              <div className="flex items-center justify-between mb-1.5">
                                <span className="text-[10px] font-bold text-orange-600 uppercase">
                                  {mCat}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleAddPreviewDish(dayIdx, mCat)}
                                  className="text-[10px] text-emerald-600 hover:text-emerald-700 font-bold flex items-center gap-0.5"
                                >
                                  <Plus className="w-3 h-3" /> Add
                                </button>
                              </div>
                              {dishes.length > 0 ? (
                                <ul className="text-xs text-slate-700 space-y-1">
                                  {dishes.map((dish: string, dIdx: number) => (
                                    <li key={dIdx} className="flex items-center justify-between group">
                                      <input
                                        type="text"
                                        value={dish}
                                        onChange={(e) =>
                                          handleUpdatePreviewDish(dayIdx, mCat, dIdx, e.target.value)
                                        }
                                        className="w-full text-xs font-semibold text-slate-800 bg-transparent hover:bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-orange-500 rounded px-1"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleUpdatePreviewDish(dayIdx, mCat, dIdx, '')}
                                        className="text-slate-300 hover:text-red-500 text-xs px-1"
                                        title="Remove dish"
                                      >
                                        ✕
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-[11px] text-slate-400 italic">No dishes</p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Persistent Display: Currently Published Campus Mess Menu */}
          {(() => {
            const publishedDays = Object.keys(messMenu);
            const activeDay = messMenu[viewActiveDay] ? viewActiveDay : (publishedDays[0] || 'Monday');

            return (
              <div id="published-mess-menu-section" className="bg-white rounded-3xl p-6 border border-emerald-200 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Calendar className="w-5 h-5 text-emerald-600" />
                      <h2 className="text-base font-extrabold text-slate-900">
                        Currently Published Campus Mess Menu
                      </h2>
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                        {publishedDays.length} Day(s) Active in Daily Plan
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      This schedule is permanently saved and used by meal calculations until you publish a new menu. Pasting new text above does not erase this menu.
                    </p>
                  </div>
                </div>

                {/* Day Selector Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {allDaysList.map((d) => {
                    const isSelected = activeDay === d;
                    const dayData = messMenu[d];
                    const isPublished = Boolean(dayData);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setViewActiveDay(d)}
                        className={`py-2 px-3.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                          isSelected
                            ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500/30'
                            : isPublished
                            ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100/70 border border-emerald-200/60'
                            : 'bg-slate-50 text-slate-400 hover:bg-slate-100 border border-slate-200/50'
                        }`}
                      >
                        <span>{d}</span>
                        {dayData ? (
                          <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                            isSelected ? 'bg-white/20 text-white' : 'bg-emerald-200/70 text-emerald-900'
                          }`}>
                            {Object.values(dayData.meals).reduce((acc, m) => acc + m.dishes.length, 0)} items
                          </span>
                        ) : (
                          <span className="text-[10px] opacity-60">(Not set)</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Active Day Menu Card */}
                {messMenu[activeDay] ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                    {(['Breakfast', 'Lunch', 'Snacks', 'Dinner'] as MealCategory[]).map((cat) => {
                      const meal = messMenu[activeDay]?.meals[cat];
                      return (
                        <div
                          key={cat}
                          className="p-4 rounded-2xl bg-emerald-50/40 border border-emerald-100/90 flex flex-col justify-between"
                        >
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-extrabold text-orange-600 uppercase tracking-wider">
                                {cat}
                              </span>
                              <span className="text-[10px] text-slate-400 font-medium">
                                {meal?.timings || 'Campus hours'}
                              </span>
                            </div>
                            <h4 className="text-xs font-bold text-slate-900 mb-2">{meal?.name}</h4>
                            {meal && meal.dishes.length > 0 ? (
                              <ul className="text-xs space-y-1.5">
                                {meal.dishes.map((dish) => (
                                  <li key={dish.id} className="flex items-start gap-1.5 text-slate-700">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0"></span>
                                    <div>
                                      <span className="font-semibold text-slate-800">{dish.name}</span>
                                      <span className="text-[10px] text-slate-500 block">
                                        {dish.calories} kcal • {dish.protein}g protein • {dish.diet_type === 'non_vegetarian' ? 'Non-Veg' : 'Veg'}
                                      </span>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="text-xs text-slate-400 italic">No dishes listed</p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                    No menu published for {activeDay} yet. Click another active day above or upload and publish below.
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* TAB B: Canteen & Fresh & Green Store Items */}
      {activeTab === 'store' && (
        <div className="space-y-6 animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 border border-emerald-100 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Store Items Catalogue
                </h2>
                <p className="text-xs text-slate-500">
                  Campus Canteen & Fresh & Green stock items. Maintained manually without POS dependencies.
                </p>
              </div>

              <button
                type="button"
                onClick={openNewModal}
                className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Add Store Item</span>
              </button>
            </div>

            {/* Filter controls */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Search item name..."
                  value={storeSearch}
                  onChange={(e) => setStoreSearch(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                />
              </div>

              <select
                value={storeFilter}
                onChange={(e) => setStoreFilter(e.target.value as any)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <option value="all">All Stores (Canteen & Fresh)</option>
                <option value="Canteen">Campus Canteen</option>
                <option value="Fresh & Green">Fresh & Green</option>
              </select>

              <select
                value={dietFilter}
                onChange={(e) => setDietFilter(e.target.value as any)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <option value="all">All Dietary Types</option>
                <option value="vegetarian">Vegetarian</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="non_vegetarian">Non-Vegetarian</option>
              </select>
            </div>

            {/* Store Catalogue Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                    <th className="py-3 px-3">Item Name</th>
                    <th className="py-3 px-3">Store</th>
                    <th className="py-3 px-3">Serving</th>
                    <th className="py-3 px-3">Price</th>
                    <th className="py-3 px-3">Calories</th>
                    <th className="py-3 px-3">Protein</th>
                    <th className="py-3 px-3">Carbs / Fat</th>
                    <th className="py-3 px-3">Fibre</th>
                    <th className="py-3 px-3">Diet</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {storeItems
                    .filter((item) => item.store !== 'Mess')
                    .filter((item) => (storeFilter === 'all' ? true : item.store === storeFilter))
                    .filter((item) => (dietFilter === 'all' ? true : item.diet_type === dietFilter))
                    .filter((item) =>
                      storeSearch ? item.name.toLowerCase().includes(storeSearch.toLowerCase()) : true
                    )
                    .map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-3 font-bold text-slate-900">{item.name}</td>
                        <td className="py-3 px-3 text-slate-600 font-medium">{item.store}</td>
                        <td className="py-3 px-3 text-slate-500">{item.standard_serving}</td>
                        <td className="py-3 px-3 font-bold text-orange-600">₹{item.price_inr}</td>
                        <td className="py-3 px-3 font-bold text-slate-900">{item.calories} kcal</td>
                        <td className="py-3 px-3 font-semibold text-emerald-700">{item.protein}g</td>
                        <td className="py-3 px-3 text-slate-500">
                          {item.carbs}g / {item.fat}g
                        </td>
                        <td className="py-3 px-3 text-slate-600">{item.fibre}g</td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              item.diet_type === 'non_vegetarian'
                                ? 'bg-red-50 text-red-600'
                                : item.diet_type === 'eggetarian'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {item.diet_type}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              item.is_available !== false
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {item.is_available !== false ? 'Available' : 'Unavailable'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="p-1.5 text-slate-500 hover:text-orange-600 hover:bg-orange-50 rounded-lg cursor-pointer"
                              title="Edit"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteStoreItem(item.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB C: Food Mapping Workflow */}
      {activeTab === 'mapping' && (
        <div className="space-y-6 animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 border border-emerald-100 shadow-2xs space-y-4">
            <div>
              <span className="text-[10px] font-bold text-orange-700 bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200 uppercase tracking-wider">
                Intelligent Food Matching
              </span>
              <h2 className="text-base font-extrabold text-slate-900 mt-1">
                Menu Dish & Food Records Mapping
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Gemini suggests nutritional links between menu names and known ICMR-NIN verified foods. Authorised review required.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                    <th className="py-3 px-3">Original Dish Name</th>
                    <th className="py-3 px-3">Suggested Food Match</th>
                    <th className="py-3 px-3">Source Dataset</th>
                    <th className="py-3 px-3">Confidence</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {mappingList.map((mapItem) => (
                    <tr key={mapItem.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-3 font-bold text-slate-900">{mapItem.dish_name}</td>
                      <td className="py-3 px-3 text-slate-800 font-semibold">
                        {mapItem.suggested_food_name}
                      </td>
                      <td className="py-3 px-3 text-slate-500">{mapItem.source}</td>
                      <td className="py-3 px-3">
                        <span className="font-bold text-slate-700">
                          {Math.round(mapItem.confidence * 100)}%
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            mapItem.status === 'accepted'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : mapItem.status === 'rejected'
                              ? 'bg-red-50 text-red-600 border border-red-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {mapItem.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleMappingStatus(mapItem.id, 'accepted')}
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg font-bold"
                            title="Accept Mapping"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleMappingStatus(mapItem.id, 'rejected')}
                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg font-bold"
                            title="Reject Mapping"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Store Item Modal */}
      {isAddStoreModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl animate-in fade-in">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingStoreItem ? 'Edit Store Item' : 'Add Store Item'}
              </h3>
              <button
                type="button"
                onClick={() => setIsAddStoreModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveStoreItem} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Item Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Fresh Curd 100g, Boiled Egg"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Store</label>
                  <select
                    value={formStore}
                    onChange={(e) => setFormStore(e.target.value as any)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
                  >
                    <option value="Canteen">Campus Canteen</option>
                    <option value="Fresh & Green">Fresh & Green</option>
                    <option value="Other">Other Counter</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Price (INR)</label>
                  <input
                    type="number"
                    min="0"
                    value={formPrice}
                    onChange={(e) => setFormPrice(parseInt(e.target.value, 10) || 0)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Serving Size</label>
                  <input
                    type="text"
                    value={formServing}
                    onChange={(e) => setFormServing(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Dietary Type</label>
                  <select
                    value={formDiet}
                    onChange={(e) => setFormDiet(e.target.value as any)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
                  >
                    <option value="vegetarian">Vegetarian</option>
                    <option value="eggetarian">Eggetarian</option>
                    <option value="non_vegetarian">Non-Vegetarian</option>
                  </select>
                </div>
              </div>

              {/* Nutrition breakdown */}
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                <span className="text-[10px] font-bold text-slate-500 uppercase block mb-2">
                  Nutrition per serving
                </span>
                <div className="grid grid-cols-5 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-600">Calories</label>
                    <input
                      type="number"
                      value={formCalories}
                      onChange={(e) => setFormCalories(Number(e.target.value))}
                      className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-center font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-600">Protein (g)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={formProtein}
                      onChange={(e) => setFormProtein(Number(e.target.value))}
                      className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-center font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-600">Carbs (g)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={formCarbs}
                      onChange={(e) => setFormCarbs(Number(e.target.value))}
                      className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-center font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-600">Fat (g)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={formFat}
                      onChange={(e) => setFormFat(Number(e.target.value))}
                      className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-center font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-600">Fibre (g)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={formFibre}
                      onChange={(e) => setFormFibre(Number(e.target.value))}
                      className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-center font-bold"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Allergens (comma separated)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Milk/dairy, Peanuts"
                  value={formAllergens}
                  onChange={(e) => setFormAllergens(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="availCheck"
                  checked={formAvailable}
                  onChange={(e) => setFormAvailable(e.target.checked)}
                  className="rounded text-orange-500 focus:ring-orange-500"
                />
                <label htmlFor="availCheck" className="font-semibold text-slate-700">
                  Item is currently in stock & available
                </label>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddStoreModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold"
                >
                  Save Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
