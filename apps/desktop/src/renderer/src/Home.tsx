import { useEffect, useState } from 'react';
import type { HomeAction, HomeBridge, HomeStatus } from '../../shared/home-bridge.ts';

declare global {
  interface Window {
    gameLearningHome: HomeBridge;
  }
}

const api = window.gameLearningHome;

const TEXT = {
  ar: {
    player: 'اللاعب',
    studying: 'المادة',
    questions: 'سؤال',
    connected: 'متصل بلعبة',
    noGame: 'لا توجد لعبة بعد. شغّل اللعبة (مع المود) لتبدأ الأسئلة.',
    xp: 'نقطة',
    streak: 'إجابات صحيحة متتالية',
    today: 'اليوم',
    template: 'النمط',
    settings: 'الإعدادات',
    progress: 'تقدّمي',
    weekly: 'ملخص الأسبوع',
    phone: 'توصيل هاتف',
    pack: 'اختيار المادة',
    log: 'فتح السجل',
    quit: 'إغلاق البرنامج',
    locked: 'الإعدادات مقفلة برمز: لا يمكن تغيير اللاعب أو النمط أو المادة.',
    background:
      'إغلاق هذه النافذة لا يوقف البرنامج: يبقى يعمل بجانب اللعبة. افتحها مجدداً من أيقونة النجمة بجانب الساعة أو من قائمة ابدأ.',
    inGame: 'في Hollow Knight: الخيارات ← Mods ← Game Learning لتغيير الإعدادات من داخل اللعبة.',
  },
  en: {
    player: 'Player',
    studying: 'Studying',
    questions: 'questions',
    connected: 'Connected to',
    noGame: 'No game yet. Start your game (with the mod) and questions will come.',
    xp: 'XP',
    streak: 'right in a row',
    today: 'Today',
    template: 'Template',
    settings: 'Settings',
    progress: 'My progress',
    weekly: 'Weekly summary',
    phone: 'Connect a phone',
    pack: 'Choose content pack',
    log: 'Open log',
    quit: 'Quit Game Learning',
    locked: 'Settings are locked with a PIN: the player, template and pack stay as they are.',
    background:
      'Closing this window does not stop Game Learning: it keeps running next to your game. Open it again from the star icon near the clock or from the Start menu.',
    inGame:
      'In Hollow Knight: Options → Mods → Game Learning changes settings from inside the game.',
  },
};

export function HomeApp() {
  const [status, setStatus] = useState<HomeStatus>();
  useEffect(() => {
    void api.status().then(setStatus);
    return api.onChanged(setStatus);
  }, []);
  if (!status) return null;

  const lang = status.language.startsWith('ar') ? 'ar' : 'en';
  const t = TEXT[lang];
  const act = (action: HomeAction, value?: string) => void api.act(action, value);
  const lock = status.locked ? ' 🔒' : '';

  return (
    <main dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang} className="home">
      <h1>
        ⭐ Game Learning <small>{status.version}</small>
      </h1>

      <section className={`status ${status.game ? 'ok' : ''}`}>
        {status.game ? `🎮 ${t.connected} ${status.game}` : `🎮 ${t.noGame}`}
      </section>

      <div className="stats">
        <div>
          <b>{status.xp}</b>
          {t.xp}
        </div>
        <div>
          <b>{status.streak}</b>
          {t.streak}
        </div>
        {status.today && (
          <div>
            <b>
              {Math.min(status.today.answered, status.today.goal)}/{status.today.goal}
              {status.today.answered >= status.today.goal ? ' ✓' : ''}
            </b>
            {t.today}
          </div>
        )}
      </div>

      <div className="field">
        <span className="label">{t.player}</span>
        <select
          value={status.activePlayer}
          disabled={status.locked}
          onChange={(e) => act('player', e.target.value)}
        >
          {status.players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <span className="label">{t.studying}</span>
        <span>
          {status.pack.title}{' '}
          <small>
            · {status.pack.questions} {t.questions}
          </small>
        </span>
      </div>
      <div className="field">
        <span className="label">{t.template}</span>
        <select
          value={status.preset}
          disabled={status.locked}
          onChange={(e) => act('template', e.target.value)}
        >
          {status.templates.map((tpl) => (
            <option key={tpl.id} value={tpl.id} title={tpl.description}>
              {tpl.name}
            </option>
          ))}
        </select>
      </div>
      {status.locked && <p className="note">🔒 {t.locked}</p>}

      <div className="actions">
        <button type="button" className="primary" onClick={() => act('settings')}>
          ⚙️ {t.settings}
          {lock}
        </button>
        <button type="button" onClick={() => act('progress')}>
          📊 {t.progress}
        </button>
        <button type="button" onClick={() => act('weekly')}>
          📅 {t.weekly}
        </button>
        <button type="button" disabled={status.locked} onClick={() => act('phone')}>
          📱 {t.phone}
          {lock}
        </button>
        <button type="button" disabled={status.locked} onClick={() => act('choosePack')}>
          📚 {t.pack}
          {lock}
        </button>
        <button type="button" onClick={() => act('openLog')}>
          📄 {t.log}
        </button>
      </div>

      <p className="note">💡 {t.inGame}</p>
      <p className="note">{t.background}</p>
      <button type="button" className="quit" onClick={() => act('quit')}>
        {t.quit}
      </button>
    </main>
  );
}
