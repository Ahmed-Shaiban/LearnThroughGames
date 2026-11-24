import { useEffect, useMemo, useState } from 'react';
import type { SettingsBridge, SettingsData } from '../../shared/settings-bridge.ts';

declare global {
  interface Window {
    gameLearningSettings: SettingsBridge;
  }
}

const api = window.gameLearningSettings;

type Lang = 'ar' | 'en';

/**
 * Labels and groups for known settings. The form itself comes from the schema: a new setting
 * shows up under "More" with its name even before anyone writes a label for it.
 */
const FIELDS: Record<string, { group: string; ar: string; en: string }> = {
  preset: { group: 'play', ar: 'النمط', en: 'Preset' },
  dailyGoal: {
    group: 'play',
    ar: 'الهدف اليومي (عدد الأسئلة، 0 = بلا هدف)',
    en: 'Daily goal (questions, 0 = none)',
  },
  showWindowOnStart: {
    group: 'play',
    ar: 'فتح نافذة البرنامج عند التشغيل',
    en: 'Open the main window when the app starts',
  },
  answerSeconds: {
    group: 'play',
    ar: 'ثوانٍ للإجابة (0 = بلا حد)',
    en: 'Seconds to answer (0 = no limit)',
  },
  hints: {
    group: 'play',
    ar: 'تلميحات لكل سؤال (0 = بلا تلميحات)',
    en: 'Hints per question (0 = none)',
  },
  askOnDeath: { group: 'when', ar: 'بعد الموت', en: 'After a death' },
  askAtBench: { group: 'when', ar: 'عند الاستراحة على المقعد', en: 'At a bench' },
  askOnNewArea: { group: 'when', ar: 'عند دخول منطقة جديدة', en: 'On entering a new area' },
  askBeforeBoss: { group: 'when', ar: 'قبل قتال الزعيم', en: 'Before a boss' },
  askEveryMinutes: {
    group: 'when',
    ar: 'كل كم دقيقة (0 = أبداً)',
    en: 'Every N minutes (0 = never)',
  },
  cooldownSeconds: {
    group: 'when',
    ar: 'أقل وقت بين سؤالين بعد الموت (ثوانٍ)',
    en: 'Minimum seconds between death questions',
  },
  currencyReward: { group: 'rewards', ar: 'جيو لكل إجابة صحيحة', en: 'Geo per right answer' },
  rewardsInGame: { group: 'rewards', ar: 'مكافآت داخل اللعبة', en: 'Rewards inside the game' },
  knowledgeBonus: {
    group: 'rewards',
    ar: 'مكافأة المعرفة: جيو أكثر مع التتابع والإتقان',
    en: 'Knowledge bonus: more Geo with streaks and mastery',
  },
  questionScreen: { group: 'screen', ar: 'أين تظهر الأسئلة', en: 'Where questions appear' },
  voice: { group: 'screen', ar: 'قراءة الأسئلة بالصوت', en: 'Read questions aloud' },
  xpBadge: { group: 'screen', ar: 'شارة نقاط الخبرة', en: 'XP badge' },
  textScale: { group: 'screen', ar: 'حجم النص (1 = عادي)', en: 'Text size (1 = normal)' },
  highContrast: { group: 'screen', ar: 'ألوان واضحة (تباين عالٍ)', en: 'High contrast' },
  reduceMotion: { group: 'screen', ar: 'بدون حركة للبطاقات', en: 'Reduce motion' },
  feedbackSeconds: {
    group: 'screen',
    ar: 'مدة بقاء الإجابة على الشاشة (ثوانٍ)',
    en: 'Seconds the answer stays on screen',
  },
  warmUpQuestions: {
    group: 'when',
    ar: 'أسئلة مراجعة عند بدء اللعب (0 = لا)',
    en: 'Warm-up questions when play starts (0 = none)',
  },
  lessonAtBench: { group: 'when', ar: 'درس قصير عند المقعد', en: 'A short lesson at benches' },
  studyBreakEveryMinutes: {
    group: 'break',
    ar: 'استراحة دراسة كل كم دقيقة لعب (0 = لا)',
    en: 'Study break every N minutes of play (0 = never)',
  },
  studyBreakUnlock: { group: 'break', ar: 'ما ينهي الاستراحة', en: 'What ends the break' },
  studyBreakAmount: {
    group: 'break',
    ar: 'كم (إجابات / أسئلة / دقائق)',
    en: 'How many (answers / questions / minutes)',
  },
  studyBreakSkippable: { group: 'break', ar: 'يمكن إنهاؤها مبكراً', en: 'Can be ended early' },
  npcFacts: {
    group: 'screen',
    ar: 'معلومات عند الحديث مع الشخصيات',
    en: 'Facts when talking to characters',
  },
  factsOnLoading: {
    group: 'screen',
    ar: 'معلومة أثناء تحميل اللعبة',
    en: 'A fact while the game loads',
  },
  packDir: { group: 'pack', ar: 'مجلد المادة الدراسية', en: 'Content pack folder' },
};

const GROUPS: Record<string, { ar: string; en: string }> = {
  play: { ar: 'طريقة اللعب', en: 'How to play' },
  when: { ar: 'متى تظهر الأسئلة', en: 'When to ask' },
  break: { ar: 'استراحة الدراسة', en: 'Study break' },
  rewards: { ar: 'المكافآت', en: 'Rewards' },
  screen: { ar: 'الشاشة والصوت', en: 'Screen and sound' },
  pack: { ar: 'المادة', en: 'What to study' },
  more: { ar: 'المزيد', en: 'More' },
};

const OPTION_LABELS: Record<string, { ar: string; en: string }> = {
  gentle: { ar: 'هادئ (الافتراضي)', en: 'Gentle (default)' },
  student: { ar: 'طالب', en: 'Student' },
  challenge: { ar: 'تحدٍّ', en: 'Challenge' },
  hardcore: { ar: 'صعب جداً', en: 'Hardcore' },
  game: { ar: 'داخل اللعبة', en: 'Inside the game' },
  overlay: { ar: 'نافذة التطبيق', en: 'App window' },
  always: { ar: 'دائماً', en: 'Always' },
  'with-questions': { ar: 'مع الأسئلة فقط', en: 'Only with questions' },
  never: { ar: 'مخفية', en: 'Hidden' },
  'right-answers': { ar: 'إجابات صحيحة', en: 'Right answers' },
  questions: { ar: 'أسئلة', en: 'Questions' },
  minutes: { ar: 'دقائق', en: 'Minutes' },
  off: { ar: 'أبداً', en: 'Never' },
  sometimes: { ar: 'أحياناً', en: 'Sometimes' },
  often: { ar: 'كثيراً', en: 'Often' },
};

const TEXT = {
  ar: {
    title: 'الإعدادات',
    profile: 'اللاعب',
    newProfile: 'لاعب جديد',
    add: 'إضافة',
    rename: 'إعادة تسمية',
    namePlaceholder: 'الاسم',
    profileNote: 'لكل لاعب إعداداته وتقدّمه الخاص.',
    save: 'حفظ وإعادة التشغيل',
    reset: 'إعادة القيم إلى النمط',
    choose: 'اختيار…',
    changed: 'تغييرات غير محفوظة',
    fromPreset: 'من النمط',
    template: 'النمط',
    templateNote: 'اختر نمطاً حسب هدفك، ثم غيّر أي إعداد تريده.',
    mine: 'نمطي',
    saveMine: 'حفظ كنمط خاص بي',
    export: 'تصدير…',
    import: 'استيراد نمط…',
    templateName: 'اسم النمط',
    locked: 'الإعدادات مقفلة. أدخل الرمز.',
    unlock: 'فتح',
    wrongPin: 'رمز خاطئ',
    lock: 'القفل',
    lockNote: 'رمز من 4 إلى 8 أرقام يمنع تغيير الإعدادات والنمط واللاعب والمادة دون الرمز.',
    setPin: 'قفل برمز',
    clearPin: 'إزالة الرمز',
    scope: 'الإعدادات لـ',
    allGames: 'كل الألعاب',
    gameNote: 'القيم هنا لهذه اللعبة فقط؛ الباقي من الإعدادات العامة.',
    clearGame: 'إزالة إعدادات هذه اللعبة',
  },
  en: {
    title: 'Settings',
    profile: 'Player',
    newProfile: 'New player',
    add: 'Add',
    rename: 'Rename',
    namePlaceholder: 'Name',
    profileNote: 'Each player has their own settings and progress.',
    save: 'Save and restart',
    reset: 'Back to the preset values',
    choose: 'Choose…',
    changed: 'Unsaved changes',
    fromPreset: 'from the template',
    template: 'Template',
    templateNote: 'Pick a template for your goal, then change any setting you like.',
    mine: 'mine',
    saveMine: 'Save as my template',
    export: 'Export…',
    import: 'Import a template…',
    templateName: 'Template name',
    locked: 'Settings are locked. Enter the PIN.',
    unlock: 'Unlock',
    wrongPin: 'Wrong PIN',
    lock: 'Lock',
    lockNote:
      'A 4 to 8 digit PIN stops changes to settings, templates, players and the pack without it.',
    setPin: 'Lock with a PIN',
    clearPin: 'Remove the PIN',
    scope: 'Settings for',
    allGames: 'All games',
    gameNote: 'Values here apply to this game only; the rest come from the main settings.',
    clearGame: "Remove this game's own settings",
  },
};

export function SettingsApp() {
  const [data, setData] = useState<SettingsData | undefined>();
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [changed, setChanged] = useState<Set<string>>(new Set());
  const [newName, setNewName] = useState('');
  const [templateName, setTemplateName] = useState('');
  const [lock, setLock] = useState<{ locked: boolean; hasPin: boolean; language: string }>();
  const [pin, setPin] = useState('');
  const [wrongPin, setWrongPin] = useState(false);
  /** '' = all games; otherwise the game whose own settings are shown. */
  const [scope, setScope] = useState('');

  const loadAll = (game = scope) =>
    api.load(game || undefined).then((d) => {
      setData(d);
      setValues(d.effective);
      setChanged(new Set());
    });

  useEffect(() => {
    void api.status().then((s) => {
      setLock(s);
      if (!s.locked) {
        void api.load().then((d) => {
          setData(d);
          setValues(d.effective);
        });
      }
    });
  }, []);

  const lang: Lang = data?.language.startsWith('ar') ? 'ar' : 'en';
  const text = TEXT[lang];

  const grouped = useMemo(() => {
    const groups = new Map<string, string[]>();
    for (const key of Object.keys(data?.schema.properties ?? {})) {
      if (key === 'preset' || key === 'games') continue; // template picker; game picker
      const group = FIELDS[key]?.group ?? 'more';
      groups.set(group, [...(groups.get(group) ?? []), key]);
    }
    return Object.keys(GROUPS)
      .filter((g) => groups.has(g))
      .map((g) => [g, groups.get(g) ?? []] as const);
  }, [data]);

  if (lock?.locked) {
    const l: Lang = lock.language.startsWith('ar') ? 'ar' : 'en';
    return (
      <main dir={l === 'ar' ? 'rtl' : 'ltr'} lang={l}>
        <h1>🔒 {TEXT[l].title}</h1>
        <p className="note">{TEXT[l].locked}</p>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            void api.unlock(pin).then((ok) => {
              setWrongPin(!ok);
              setPin('');
              if (ok) {
                setLock({ ...lock, locked: false });
                void loadAll();
              }
            });
          }}
        >
          <input
            type="password"
            inputMode="numeric"
            aria-label="PIN"
            value={pin}
            maxLength={8}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
          />
          <button type="submit" className="primary">
            {TEXT[l].unlock}
          </button>
          {wrongPin && <span className="changed">{TEXT[l].wrongPin}</span>}
        </form>
      </main>
    );
  }
  if (!data) return null;
  const activeName = data.profiles.profiles.find((p) => p.id === data.profiles.active)?.name ?? '';

  const set = (key: string, value: unknown) => {
    setValues((v) => ({ ...v, [key]: value }));
    setChanged((c) => new Set(c).add(key));
  };

  // Every setting some template decides.
  const templateKeys = [...new Set(Object.values(data.presets).flatMap((p) => Object.keys(p)))];

  const save = () => {
    const toSave = Object.fromEntries([...changed].map((k) => [k, values[k]]));
    // A new template: forget old values it decides, unless the player changed them just now.
    const remove = changed.has('preset') ? templateKeys.filter((k) => !changed.has(k)) : [];
    void api.save(toSave, remove, scope || undefined);
  };

  // Show what the chosen template will give (defaults for what it does not decide).
  const chooseTemplate = (id: string, from: SettingsData = data) => {
    const keys = [...new Set(Object.values(from.presets).flatMap((p) => Object.keys(p)))];
    const defaults = Object.fromEntries(keys.map((k) => [k, from.schema.properties[k]?.default]));
    setValues((v) => ({ ...v, ...defaults, ...(from.presets[id] ?? {}), preset: id }));
    setChanged(new Set(['preset']));
  };

  const reload = (select?: string) =>
    api.load(scope || undefined).then((d) => {
      setData(d);
      if (select) chooseTemplate(select, d);
    });

  // Remove the values presets control from the file, so the chosen preset decides them.
  const resetToPreset = () => {
    if (scope) {
      void api.clearGame(scope);
      return;
    }
    const controlled = [...new Set(Object.values(data.presets).flatMap((p) => Object.keys(p)))];
    void api.save({ preset: values.preset }, controlled);
  };

  const preset = data.presets[String(values.preset)] ?? {};
  const current = data.templates.find((t) => t.id === values.preset);

  return (
    <main dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
      <h1>{text.title}</h1>

      <section>
        <h2>{text.profile}</h2>
        <p className="note">{text.profileNote}</p>
        <div className="row">
          <select
            value={data.profiles.active}
            onChange={(e) => void api.switchProfile(e.target.value)}
          >
            {data.profiles.profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <input
            value={newName}
            placeholder={text.namePlaceholder}
            maxLength={40}
            onChange={(e) => setNewName(e.target.value)}
          />
          <button
            type="button"
            disabled={!newName.trim()}
            onClick={() => void api.createProfile(newName)}
          >
            {text.newProfile}
          </button>
          <button
            type="button"
            disabled={!newName.trim() || newName.trim() === activeName}
            onClick={() =>
              void api
                .renameProfile(data.profiles.active, newName)
                .then(() => api.load().then(setData))
            }
          >
            {text.rename}
          </button>
        </div>
      </section>

      {data.games.length > 0 && (
        <section>
          <h2>{text.scope}</h2>
          <div className="row">
            <select
              aria-label={text.scope}
              value={scope}
              onChange={(e) => {
                setScope(e.target.value);
                void loadAll(e.target.value);
              }}
            >
              <option value="">{text.allGames}</option>
              {data.games.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
          {scope && <p className="note">{text.gameNote}</p>}
        </section>
      )}

      <section>
        <h2>{text.template}</h2>
        <p className="note">{text.templateNote}</p>
        <div className="row">
          <select
            aria-label={text.template}
            value={String(values.preset ?? '')}
            onChange={(e) => chooseTemplate(e.target.value)}
          >
            {data.templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.own ? `${t.name} (${text.mine})` : t.name}
              </option>
            ))}
          </select>
          {current?.own && (
            <button type="button" onClick={() => void api.exportTemplate(current.id)}>
              {text.export}
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              void api.importTemplate().then((id) => {
                if (id) void reload(id);
              })
            }
          >
            {text.import}
          </button>
        </div>
        {current?.description && <p className="note">{current.description}</p>}
        <div className="row">
          <input
            value={templateName}
            placeholder={text.templateName}
            maxLength={60}
            onChange={(e) => setTemplateName(e.target.value)}
          />
          <button
            type="button"
            disabled={!templateName.trim()}
            onClick={() =>
              void api.saveTemplate(templateName, values).then((id) => {
                setTemplateName('');
                void reload(id);
              })
            }
          >
            {text.saveMine}
          </button>
        </div>
      </section>

      {grouped.map(([group, keys]) => (
        <section key={group}>
          <h2>{GROUPS[group]?.[lang]}</h2>
          {keys.map((key) => (
            <Field
              key={key}
              name={key}
              label={FIELDS[key]?.[lang] ?? key}
              schema={data.schema.properties[key] ?? {}}
              value={values[key]}
              lang={lang}
              fromPreset={key in preset && !(key in data.written) && !changed.has(key)}
              presetNote={text.fromPreset}
              chooseLabel={text.choose}
              onChange={(v) => set(key, v)}
            />
          ))}
        </section>
      ))}

      <section>
        <h2>🔒 {text.lock}</h2>
        <p className="note">{text.lockNote}</p>
        {lock?.hasPin ? (
          <button type="button" onClick={() => void api.clearPin()}>
            {text.clearPin}
          </button>
        ) : (
          <div className="row">
            <input
              type="password"
              inputMode="numeric"
              aria-label="PIN"
              value={pin}
              maxLength={8}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            />
            <button type="button" disabled={pin.length < 4} onClick={() => void api.setPin(pin)}>
              {text.setPin}
            </button>
          </div>
        )}
      </section>

      <footer>
        {changed.size > 0 && <span className="changed">{text.changed}</span>}
        <button type="button" className="secondary" onClick={resetToPreset}>
          {scope ? text.clearGame : text.reset}
        </button>
        <button type="button" className="primary" disabled={changed.size === 0} onClick={save}>
          {text.save}
        </button>
      </footer>
    </main>
  );
}

function Field(props: {
  name: string;
  label: string;
  schema: SettingsData['schema']['properties'][string];
  value: unknown;
  lang: Lang;
  fromPreset: boolean;
  presetNote: string;
  chooseLabel: string;
  onChange: (value: unknown) => void;
}) {
  const { schema, value, lang } = props;
  const id = `field-${props.name}`;
  let control: React.ReactNode;
  if (schema.enum) {
    control = (
      <select id={id} value={String(value ?? '')} onChange={(e) => props.onChange(e.target.value)}>
        {schema.enum.map((option) => (
          <option key={option} value={option}>
            {OPTION_LABELS[option]?.[lang] ?? option}
          </option>
        ))}
      </select>
    );
  } else if (schema.type === 'boolean') {
    control = (
      <input
        id={id}
        type="checkbox"
        checked={value === true}
        onChange={(e) => props.onChange(e.target.checked)}
      />
    );
  } else if (schema.type === 'number' || schema.type === 'integer') {
    control = (
      <input
        id={id}
        type="number"
        value={typeof value === 'number' ? value : ''}
        min={schema.minimum}
        max={schema.maximum}
        step={schema.type === 'integer' ? 1 : 'any'}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (e.target.value !== '' && Number.isFinite(n)) props.onChange(n);
        }}
      />
    );
  } else {
    control = (
      <span className="row">
        <input
          id={id}
          type="text"
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => props.onChange(e.target.value)}
        />
        {props.name === 'packDir' && (
          <button
            type="button"
            onClick={() =>
              void api.choosePack().then((dir) => {
                if (dir) props.onChange(dir);
              })
            }
          >
            {props.chooseLabel}
          </button>
        )}
      </span>
    );
  }
  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {props.label}
        {props.fromPreset && <small> · {props.presetNote}</small>}
      </label>
      {control}
    </div>
  );
}
