import type { WorkoutSession } from '../types';

export const WARMUP_STEPS = [
  'Yerinde tempolu yürüyüş: 2 dk',
  'Kol çevirme ve omuz açma: 10 tekrar',
  'Kalça ve diz çevirme: 10 tekrar',
  'Kedi-deve hareketi: 10 tekrar',
  'Vücut ağırlığı squat: 10 tekrar',
  'Glute bridge: 10 tekrar',
];

export const COOLDOWN_STEPS = [
  'Yavaş yürüyüş: 2 dk',
  'Ön bacak, arka bacak, göğüs ve omuz esnetmeleri: 20-30 sn her biri',
];

export const WORKOUT_SESSIONS: WorkoutSession[] = [
  {
    code: 'A',
    dayLabel: 'Pazartesi',
    title: 'Antrenman A — Alt Vücut ve Karın',
    focus: 'Bacak, kalça kuvveti ve core stabilizasyonu',
    durationMin: 40,
    estimatedKcal: 260,
    exercises: [
      {
        id: 'goblet_squat',
        name: 'Goblet squat (dambıl veya sırt çantası göğüste)',
        setsReps: '3 × 10-12',
        notes: 'Dizler ayak yönünde, topuklar yerde, göğüs dik',
        targetMuscles: 'Ön bacak · Kalça · Core',
      },
      {
        id: 'rdl',
        name: 'Romanian deadlift (dambıl veya çanta)',
        setsReps: '3 × 10-12',
        notes: 'Sırt düz, kalçayı geriye iterek eğilin, dizler hafif bükük',
        targetMuscles: 'Arka bacak · Kalça · Bel',
      },
      {
        id: 'reverse_lunge',
        name: 'Ters hamle (reverse lunge)',
        setsReps: '3 × 8-10 (her bacak)',
        notes: 'Dengeniz için bir duvara dokunabilirsiniz',
        targetMuscles: 'Ön bacak · Kalça · Denge',
      },
      {
        id: 'glute_bridge',
        name: 'Glute bridge (tek veya iki bacak)',
        setsReps: '3 × 12-15',
        notes: 'Üstte 1 sn sıkın',
        targetMuscles: 'Kalça · Arka bacak',
      },
      {
        id: 'calf_raise',
        name: 'Baldır yükseltme (basamakta veya düzde)',
        setsReps: '3 × 15',
        notes: 'Üstte 1 sn durun',
        targetMuscles: 'Baldır (Gastrocnemius)',
      },
      {
        id: 'plank',
        name: 'Plank',
        setsReps: '3 × 20-40 sn',
        notes: 'Bel çukurlaşmasın',
        targetMuscles: 'Karın · Derin Core · Omuz',
        isometric: true,
      },
    ],
  },
  {
    code: 'B',
    dayLabel: 'Çarşamba',
    title: 'Antrenman B — Üst Vücut',
    focus: 'Göğüs, sırt, omuz, kol ve core kuvveti',
    durationMin: 42,
    estimatedKcal: 240,
    exercises: [
      {
        id: 'pushup',
        name: 'Şınav (duvar → sehpa → diz üstü → tam)',
        setsReps: '3 × 8-12',
        notes: 'Zorlandığınız seviyeden başlayın; vücut düz çizgide',
        targetMuscles: 'Göğüs · Ön Omuz · Arka Kol',
      },
      {
        id: 'single_arm_row',
        name: 'Tek kol dambıl row (sandalyeye dayanarak)',
        setsReps: '3 × 10-12 (her kol)',
        notes: 'Dirseği vücuda yakın çekin, sırtı sıkın',
        targetMuscles: 'Sırt · Kanat · Ön Kol',
      },
      {
        id: 'shoulder_press',
        name: 'Dambıl omuz press (ayakta veya oturarak)',
        setsReps: '3 × 10',
        notes: 'Belini kavislendirmeden',
        targetMuscles: 'Omuz · Arka Kol · Core',
      },
      {
        id: 'triceps_extension',
        name: 'Triceps extension (dambıl başın arkasında)',
        setsReps: '3 × 12',
        notes: 'Dirsekleri sabit tutun',
        targetMuscles: 'Arka Kol (Triceps)',
      },
      {
        id: 'biceps_curl',
        name: 'Biceps curl',
        setsReps: '3 × 12',
        notes: 'Sallanmadan, kontrollü',
        targetMuscles: 'Ön Kol (Biceps)',
      },
      {
        id: 'superman',
        name: 'Superman (yüzüstü sırt kaldırma)',
        setsReps: '3 × 12',
        notes: 'Üstte 1 sn bekleyin',
        targetMuscles: 'Alt Sırt · Kalça · Postür',
      },
      {
        id: 'dead_bug',
        name: 'Dead bug',
        setsReps: '3 × 8 (her taraf)',
        notes: 'Bel yere yapışık kalsın',
        targetMuscles: 'Derin Karın · Core Kontrolü',
      },
    ],
  },
  {
    code: 'C',
    dayLabel: 'Cuma',
    title: 'Antrenman C — Tüm Vücut',
    focus: 'Fonksiyonel tam vücut direnç ve metabolik destek',
    durationMin: 45,
    estimatedKcal: 280,
    exercises: [
      {
        id: 'chair_sit_stand',
        name: 'Sandalyeye otur-kalk (dambıllı)',
        setsReps: '3 × 12',
        notes: 'Sandalyede 1 sn bekleyin, ayağa kalkarken itin',
        targetMuscles: 'Ön Bacak · Kalça · Core',
      },
      {
        id: 'floor_press',
        name: 'Dambıl floor press (yerde yatarak)',
        setsReps: '3 × 10-12',
        notes: 'Dirsekler 45°; şınav zor gelirse bunu seçin',
        targetMuscles: 'Göğüs · Arka Kol · Ön Omuz',
      },
      {
        id: 'step_up',
        name: 'Step-up (sağlam sandalye/basamak)',
        setsReps: '3 × 8-10 (her bacak)',
        notes: 'Bacağın gücüyle çıkın, zıplamayın',
        targetMuscles: 'Kalça · Ön Bacak · Denge',
      },
      {
        id: 'double_arm_row',
        name: 'Çift kol dambıl row (öne eğilerek)',
        setsReps: '3 × 10-12',
        notes: 'Sırt düz, kürek kemiklerini sıkın',
        targetMuscles: 'Üst Sırt · Kanat · Arka Omuz',
      },
      {
        id: 'lateral_raise',
        name: 'Dambıl yan omuz kaldırma',
        setsReps: '3 × 12',
        notes: 'Hafif ağırlık, kontrollü',
        targetMuscles: 'Yan Omuz (Deltoid)',
      },
      {
        id: 'bird_dog',
        name: 'Bird-dog',
        setsReps: '3 × 10 (her taraf)',
        notes: 'Belin sabit kalmasına dikkat edin',
        targetMuscles: 'Core · Alt Sırt · Denge',
      },
      {
        id: 'side_plank',
        name: 'Yan plank',
        setsReps: '3 × 20-30 sn (her taraf)',
        notes: 'Diz üstü yapabilirsiniz',
        targetMuscles: 'Yan Karın (Oblik) · Kalça',
        isometric: true,
      },
    ],
  },
];

export const PROGRESSION_PLAN = [
  {
    weeks: 'Hafta 1–2',
    sets: '2 set',
    goal: 'Formu öğrenin; RPE 6-7. Ağırlığı hafif tutun.',
  },
  {
    weeks: 'Hafta 3–4',
    sets: '3 set',
    goal: 'Tekrar aralığının üst sınırına çıkın.',
  },
  {
    weeks: 'Hafta 5–8',
    sets: '3 set',
    goal: 'Tüm setleri üst tekrar sınırında yapabiliyorsanız yükü 1-2 kg artırın (çantaya kitap/su ekleyin), tekrarlar tekrar alt sınıra dönsün.',
  },
  {
    weeks: 'Hafta 9–12',
    sets: '3-4 set',
    goal: "Zor hareketlerde 4. seti ekleyin. Hafta 12'de 1 hafta hafif (yarı hacim) toparlanma haftası yapın.",
  },
];

export const WEEKLY_WALKING_SCHEDULE = [
  { day: 'Pazartesi', dayIndex: 1, stepTarget: 10000, plan: 'Antrenman A + 10.000 adım', workoutCode: 'A' as const },
  { day: 'Salı', dayIndex: 2, stepTarget: 10000, plan: '10.000 adım (yemek sonrası kısa yürüyüşler)', workoutCode: 'rest' as const },
  { day: 'Çarşamba', dayIndex: 3, stepTarget: 10000, plan: 'Antrenman B + 10.000 adım', workoutCode: 'B' as const },
  { day: 'Perşembe', dayIndex: 4, stepTarget: 10000, plan: '10.000 adım + 20-30 dk tempolu yürüyüş (isteğe bağlı)', workoutCode: 'cardio' as const },
  { day: 'Cuma', dayIndex: 5, stepTarget: 10000, plan: 'Antrenman C + 10.000 adım', workoutCode: 'C' as const },
  { day: 'Cumartesi', dayIndex: 6, stepTarget: 10000, plan: '45-60 dk tempolu yürüyüş, bisiklet veya yüzme', workoutCode: 'cardio' as const },
  { day: 'Pazar', dayIndex: 0, stepTarget: 7000, plan: 'Dinlenme (en az 6.000-7.000 adım)', workoutCode: 'rest' as const },
];

export const SAFETY_AND_PRACTICAL_NOTES = [
  '97 kg ile eklemleri korumak için zıplamalı hareketlerden (jumping jack, burpee, ip atlama) başlangıçta kaçının. Kilo 85 kg altına inince eklenebilir.',
  'Keskin ağrı, baş dönmesi, göğüs ağrısı veya nefes darlığı hissederseniz durun. Bel, diz veya omuz rahatsızlığınız varsa doktora veya fizyoterapiste danışın.',
  'Menüdeki ≈140-155 g protein bu antrenman düzeni için uygundur. Antrenmandan sonraki 2 saat içinde bir protein kaynağı (yoğurt, yumurta, tavuk, kefir) tüketin.',
  'Gecede 7-8 saat uyku, kas toparlanması ve iştah kontrolü için kritiktir.',
  'Direnç antrenmanı günlerinde (Pazartesi/Çarşamba/Cuma) ikindi öğününü antrenmandan 1-1,5 saat önce yiyin.',
  'Haftada 1 kez sabah tartılın, ayda bir bel çevrenizi ölçün. Kilo sabit görünse bile bel çevresi azalıyorsa kas kazanıp yağ kaybediyorsunuz demektir.',
];

export const NUTRITION_USAGE_NOTES = [
  'Gramajlar: Et, tavuk ve balık çiğ ağırlıktır; bulgur, kinoa, makarna, yulaf ve kuru baklagiller kuru ağırlıktır. Haşlanmış belirtilenler pişmiş ağırlıktır.',
  'İçecekler: Günde 2–2,5 L su, şekersiz çay, bitki çayı ve sade kahve serbesttir (kalorisi hesaba katılmamıştır).',
  'Önceden hazırlık: Baklagilleri bir gece önce ıslatıp haşlayın; kinoa ve bulguru toplu pişirip buzdolabında 3 gün saklayabilirsiniz.',
  'Yemek çeşitliliği: Beğenmediğiniz bir öğünü aynı kalori ve protein düzeyindeki başka bir günün öğünüyle değiştirebilirsiniz.',
];
