// UI text. The question itself comes in the pack's language; the frame around it follows it.
const strings = {
  ar: {
    died: 'سقطتَ! أجب لتكسب مكافأة',
    rested: 'استراحة! سؤال سريع',
    generic: 'سؤال',
    true: 'صح',
    false: 'خطأ',
    correct: 'أحسنت! إجابة صحيحة',
    wrong: 'ليست صحيحة، لا بأس',
    rightAnswer: 'الإجابة الصحيحة',
    learnMore: 'تعلّم أكثر',
    listen: 'استمع مرة أخرى',
    reward: 'المكافأة',
    later: 'لاحقاً',
    continue: 'متابعة',
    keys: 'اضغط رقم الإجابة على لوحة المفاتيح، أو انقر',
    xp: 'نقطة خبرة',
    'currency.grant': 'جيو',
    'health.restore': 'صحة',
    applied: 'وصلت إلى اللعبة ✓',
    failed: 'لم تصل إلى اللعبة',
    rejected: 'رفضتها اللعبة',
    streak: 'متتالية',
    area: 'منطقة جديدة! سؤال سريع',
    boss: 'استعد للزعيم! سؤال أولاً',
    timer: 'وقت سؤال سريع',
    warmUp: 'إحماء: مراجعة سريعة قبل اللعب',
    'study-break': 'استراحة دراسة',
    breakTitle: 'استراحة دراسة ⏸',
    'break.right-answers': 'أجب {done}/{needed} إجابات صحيحة لتعود للعب',
    'break.questions': 'أجب {done}/{needed} أسئلة لتعود للعب',
    'break.minutes': 'ادرس {done}/{needed} دقائق ثم تعود للعب',
    breakSkip: 'إنهاء الاستراحة',
    breakOver: 'انتهت الاستراحة، استمتع باللعب!',
    timeUp: 'انتهى الوقت',
    hint: 'تلميح',
    hintsLeft: 'تلميحات متبقية',
    hintCost: 'الإجابة بعد التلميح تكسب نصف المكافأة',
    typeHere: 'اكتب الإجابة هنا',
    submit: 'أجب',
    undo: 'تراجع',
    orderHint: 'انقر العناصر بالترتيب الصحيح (أو اضغط أرقامها)',
    matchHint: 'اختر ما يناسب',
    typeKeys: 'اكتب ثم اضغط Enter',
  },
  en: {
    died: 'You fell! Answer to earn a reward',
    rested: 'Rest stop! Quick question',
    generic: 'Question',
    true: 'True',
    false: 'False',
    correct: 'Well done! Correct',
    wrong: 'Not quite, that’s okay',
    rightAnswer: 'Right answer',
    learnMore: 'Learn more',
    listen: 'Listen again',
    reward: 'Reward',
    later: 'Later',
    continue: 'Continue',
    keys: 'Press the answer number on your keyboard, or click',
    xp: 'XP',
    'currency.grant': 'Geo',
    'health.restore': 'health',
    applied: 'arrived in the game ✓',
    failed: 'did not reach the game',
    rejected: 'the game refused it',
    streak: 'streak',
    area: 'New area! Quick question',
    boss: 'Boss ahead! Question first',
    timer: 'Time for a quick question',
    warmUp: 'Warm-up: a quick review before you play',
    'study-break': 'Study break',
    breakTitle: 'Study break ⏸',
    'break.right-answers': 'Get {done}/{needed} right answers to play again',
    'break.questions': 'Answer {done}/{needed} questions to play again',
    'break.minutes': 'Study {done}/{needed} minutes, then play again',
    breakSkip: 'End the break',
    breakOver: 'Break over. Have fun!',
    timeUp: "Time's up",
    hint: 'Hint',
    hintsLeft: 'hints left',
    hintCost: 'A right answer after a hint earns half',
    typeHere: 'Type the answer here',
    submit: 'Answer',
    undo: 'Undo',
    orderHint: 'Click the items in the right order (or press their numbers)',
    matchHint: 'Choose its partner',
    typeKeys: 'Type, then press Enter',
  },
} as const;

export type StringKey = keyof (typeof strings)['en'];

export function t(language: string, key: StringKey | string): string {
  const table: Record<string, string> = language.startsWith('ar') ? strings.ar : strings.en;
  return table[key] ?? key;
}

export function reasonText(language: string, reason: string): string {
  if (reason === 'player.died') return t(language, 'died');
  if (reason === 'player.rested') return t(language, 'rested');
  if (reason === 'area.entered') return t(language, 'area');
  if (reason === 'boss.started') return t(language, 'boss');
  if (reason === 'timer') return t(language, 'timer');
  if (reason === 'warm-up') return t(language, 'warmUp');
  if (reason === 'study-break') return t(language, 'study-break');
  return t(language, 'generic');
}

export const isRtl = (language: string) => /^(ar|fa|he|ur)\b/.test(language);
