import { format, messages } from '@game-learning/locales';
import type { HubToClient } from '@game-learning/protocol';
import { useEffect, useRef, useState } from 'react';
import type { Costume, Entrance, Mood } from './Companion.tsx';
import { reasonText } from './i18n.ts';

/** How long a line stays in the bubble. */
const LINE_MS = 5_000;
/** Entrance steps (ms): drop in, fall into darkness, come back in costume. */
const DROP_MS = 1_300;
const DARK_MS = 1_100;
const REVEAL_MS = 900;

/** Costume for a connected game (by integration id); more games get theirs later. */
function costumeFor(integrationIds: string[]): Costume {
  return integrationIds.includes('hollow-knight') ? 'hollow-knight' : 'general';
}

const pick = (lines: readonly string[]) => lines[Math.floor(Math.random() * lines.length)] ?? '';

export interface CompanionView {
  visible: boolean;
  mood: Mood;
  costume: Costume;
  entrance: Entrance;
  line: string | undefined;
  language: string;
}

/**
 * What the companion does (issues #91, #92): it listens to the same hub messages as the
 * overlay and reacts. It appears when a save loads (drops in and changes into the game's
 * costume), thinks while a question is up, cheers or comforts after the answer, celebrates
 * streaks and rewards. All lines come from the locale files: offline, nothing is sent anywhere.
 */
export function useCompanion(
  onMessage: (listener: (message: HubToClient) => void) => () => void,
  options: { enabled: boolean; reduceMotion: boolean },
): CompanionView {
  const [view, setView] = useState<CompanionView>({
    visible: false,
    mood: 'idle',
    costume: 'general',
    entrance: 'none',
    line: undefined,
    language: 'ar',
  });
  const playing = useRef(false);
  const streak = useRef(0);
  const language = useRef('ar');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const lineTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const reduceMotion = useRef(options.reduceMotion);
  reduceMotion.current = options.reduceMotion;

  useEffect(() => {
    const later = (ms: number, step: () => void) => timers.current.push(setTimeout(step, ms));
    const text = () => messages(language.current).companion;

    /** Shows a mood and a line; the line goes away after a while, the mood calms down. */
    const say = (mood: Mood, line?: string, keepMs = LINE_MS) => {
      clearTimeout(lineTimer.current);
      setView((v) => ({ ...v, mood, line, language: language.current }));
      lineTimer.current = setTimeout(
        () => setView((v) => ({ ...v, mood: 'idle', line: undefined })),
        keepMs,
      );
    };

    const enter = (costume: Costume) => {
      for (const t of timers.current) clearTimeout(t);
      timers.current = [];
      const greet = () => say('happy', pick(text().greet));
      if (reduceMotion.current) {
        setView((v) => ({ ...v, visible: true, costume, entrance: 'none' }));
        greet();
        return;
      }
      setView((v) => ({
        ...v,
        visible: true,
        costume: 'general',
        entrance: 'drop',
        line: undefined,
      }));
      if (costume === 'general') {
        later(DROP_MS, () => {
          setView((v) => ({ ...v, entrance: 'none' }));
          greet();
        });
        return;
      }
      later(DROP_MS, () => setView((v) => ({ ...v, entrance: 'dark' })));
      later(DROP_MS + DARK_MS, () => setView((v) => ({ ...v, costume, entrance: 'reveal' })));
      later(DROP_MS + DARK_MS + REVEAL_MS, () => {
        setView((v) => ({ ...v, entrance: 'none' }));
        greet();
      });
    };

    const stop = onMessage((m) => {
      if ('language' in m && typeof m.language === 'string') language.current = m.language;
      switch (m.type) {
        case 'state': {
          const ids = m.games.filter((g) => g.playing !== false).map((g) => g.integrationId);
          const nowPlaying = ids.length > 0;
          if (nowPlaying && !playing.current) enter(costumeFor(ids));
          if (!nowPlaying && playing.current)
            setView((v) => ({ ...v, visible: false, line: undefined }));
          playing.current = nowPlaying;
          // Every third right answer in a row: a celebration.
          if (m.streak > streak.current && m.streak >= 3 && m.streak % 3 === 0) {
            say('cheering', format(text().streak, { n: m.streak }));
          }
          streak.current = m.streak;
          break;
        }
        case 'challenge':
          say('thinking', reasonText(m.language, m.reason), 30_000);
          break;
        case 'feedback':
          if (m.correct) say('happy', pick(text().correct));
          else say('sad', pick(m.timedOut ? text().timeUp : text().wrong));
          break;
        case 'reward':
          if (m.status === 'applied') {
            const name =
              (messages(language.current).overlay as Record<string, string>)[m.name] ?? m.name;
            say('cheering', format(text().reward, { amount: m.amount, name }));
          }
          break;
        case 'hint':
          say('talking', pick(text().hint));
          break;
        case 'lesson':
          say('talking', pick(text().lesson));
          break;
        case 'break':
          if (m.state === 'started') say('talking', pick(text().breakStart));
          break;
      }
    });
    return () => {
      stop();
      for (const t of timers.current) clearTimeout(t);
      clearTimeout(lineTimer.current);
    };
  }, [onMessage]);

  return { ...view, visible: view.visible && options.enabled };
}
