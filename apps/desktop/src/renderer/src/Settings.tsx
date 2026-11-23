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
  questionScreen: { group: 'screen', ar: 'أين تظهر الأسئلة', en: 'Where questions appear' },
  voice: { group: 'screen', ar: 'قراءة الأسئلة بالصوت', en: 'Read questions aloud' },
  xpBadge: { group: 'screen', ar: 'شارة نقاط الخبرة', en: 'XP badge' },
  textScale: { group: 'screen', ar: 'حجم النص (1 = عادي)', en: 'Text size (1 = normal)' },
  packDir: { group: 'pack', ar: 'مجلد المادة الدراسية', en: 'Content pack folder' },
};

const GROUPS: Record<string, { ar: string; en: string }> = {
  play: { ar: 'طريقة اللعب', en: 'How to play' },
  when: { ar: 'متى تظهر الأسئلة', en: 'When to ask' },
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
    fromPreset: 'from the preset',
  },
};

export function SettingsApp() {
  const [data, setData] = useState<SettingsData | undefined>();
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [changed, setChanged] = useState<Set<string>>(new Set());
  const [newName, setNewName] = useState('');

  useEffect(() => {
    void api.load().then((d) => {
      setData(d);
      setValues(d.effective);
    });
  }, []);

  const lang: Lang = data?.language.startsWith('ar') ? 'ar' : 'en';
  const text = TEXT[lang];

  const grouped = useMemo(() => {
    const groups = new Map<string, string[]>();
    for (const key of Object.keys(data?.schema.properties ?? {})) {
      const group = FIELDS[key]?.group ?? 'more';
      groups.set(group, [...(groups.get(group) ?? []), key]);
    }
    return Object.keys(GROUPS)
      .filter((g) => groups.has(g))
      .map((g) => [g, groups.get(g) ?? []] as const);
  }, [data]);

  if (!data) return null;
  const activeName = data.profiles.profiles.find((p) => p.id === data.profiles.active)?.name ?? '';

  const set = (key: string, value: unknown) => {
    setValues((v) => ({ ...v, [key]: value }));
    setChanged((c) => new Set(c).add(key));
  };

  const save = () => {
    const toSave = Object.fromEntries([...changed].map((k) => [k, values[k]]));
    void api.save(toSave, []);
  };

  // Remove the values presets control from the file, so the chosen preset decides them.
  const resetToPreset = () => {
    const controlled = [...new Set(Object.values(data.presets).flatMap((p) => Object.keys(p)))];
    void api.save({ preset: values.preset }, controlled);
  };

  const preset = data.presets[String(values.preset)] ?? {};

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

      <footer>
        {changed.size > 0 && <span className="changed">{text.changed}</span>}
        <button type="button" className="secondary" onClick={resetToPreset}>
          {text.reset}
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
