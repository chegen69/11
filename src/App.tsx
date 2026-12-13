import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChapterMapScreen } from './components/ChapterMapScreen';
import { CoinBurstRequest, FlyingCoins } from './components/FlyingCoins';
import { GamePlayScreen } from './components/GamePlayScreen';
import { LandmarksModal, RatingPromptModal, SpinWheelModal } from './components/GrowthModals';
import {
  DailyChallengeModal,
  MeaningsModal,
  PauseModal,
  ProfileModal,
  SettingsModal,
  ShopModal,
  VictoryModal,
} from './components/Modals';
import { ParticleBurst } from './components/ParticleBurst';
import { TitleScreen } from './components/TitleScreen';
import { GameContent, getProverbForDate, getStarterContent, loadGameContent } from './game/contentLoader';
import {
  calculateStars,
  computeDailyLevelIndex,
  computeLevelCompletionCoins,
  createEmptyPuzzleState,
  evaluateSwipedWord,
  formatUtcDateKey,
  pickSmartLetterHint,
  shuffleDistinct,
} from './game/evaluator';
import { normalizePersian, toPersianDigits } from './game/persian';
import {
  advancePiggyBank,
  claimPiggyBank,
  getLandmarkStates,
  getSpinAvailability,
  IRAN_LANDMARKS,
} from './game/progression';
import {
  claimDailyQuestReward,
  DailyQuestId,
  hasClaimableDailyQuest,
  recordDailyQuestEvent,
} from './game/quests';
import { sharePuzzleCard } from './game/shareCard';
import { soundEngine } from './game/sound';
import {
  createShieldedInt,
  readShieldedInt,
  ShieldedInt,
  verifyShieldedInt,
} from './game/memoryShield';
import {
  DEFAULT_PROGRESS,
  isClockTampered,
  loadActivePuzzle,
  loadAudioSettings,
  loadProgress,
  saveActivePuzzle,
  saveAudioSettings,
  saveProgress,
} from './game/storage';
import {
  ActivePuzzleState,
  AudioSettings,
  ECONOMY,
  GameScreen,
  HINT_COSTS,
  ModalKind,
  PlayerProgress,
  VictorySnapshot,
} from './game/types';

export default function App() {
  const [content, setContent] = useState<GameContent>(() => getStarterContent());

  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() => loadAudioSettings());
  const [activePuzzle, setActivePuzzle] = useState<ActivePuzzleState | null>(() => loadActivePuzzle());

  const [screen, setScreen] = useState<GameScreen>('title');
  const [modal, setModal] = useState<ModalKind>('none');
  const [focusedMeaningWord, setFocusedMeaningWord] = useState<string | null>(null);
  const [victorySnapshot, setVictorySnapshot] = useState<VictorySnapshot | null>(null);
  const [pendingPostRateTarget, setPendingPostRateTarget] = useState<{
    action: 'next' | 'home';
    nextLevelId?: number;
    isDaily?: boolean;
  } | null>(null);

  const [wheelLetters, setWheelLetters] = useState<string[]>([]);
  const [wordDraft, setWordDraft] = useState('');
  const [feedbackBanner, setFeedbackBanner] = useState<{
    text: string;
    tone: 'good' | 'bonus' | 'warn' | 'info';
  } | null>(null);
  const [shakeWrong, setShakeWrong] = useState(false);
  const [lastSolvedWord, setLastSolvedWord] = useState<string | null>(null);
  const [showParticles, setShowParticles] = useState(false);
  const [particleIntensity, setParticleIntensity] = useState<'word' | 'level'>('word');
  const [coinBursts, setCoinBursts] = useState<CoinBurstRequest[]>([]);
  const [coinPulseTick, setCoinPulseTick] = useState(0);
  const [selectedAnswerIdx, setSelectedAnswerIdx] = useState<number | null>(null);
  const [selectedAnswerIdx, setSelectedAnswerIdx] = useState<number | null>(null);

  const autostartDoneRef = useRef(false);
  const coinBurstIdRef = useRef(1);
  const solvedWordTimerRef = useRef<number | null>(null);
  const coinShieldRef = useRef<ShieldedInt>(createShieldedInt(progress.coins));
  const levelShieldRef = useRef<ShieldedInt>(createShieldedInt(progress.unlockedLevel));
  const todayKey = useMemo(() => formatUtcDateKey(), []);

  const updateProgressShielded = useCallback(
    (updater: (verifiedPrev: PlayerProgress) => PlayerProgress) => {
      setProgress((prev) => {
        const verifiedCoins = verifyShieldedInt(coinShieldRef.current, prev.coins)
          ? prev.coins
          : (readShieldedInt(coinShieldRef.current) ?? DEFAULT_PROGRESS.coins);
        const verifiedLevel = verifyShieldedInt(levelShieldRef.current, prev.unlockedLevel)
          ? prev.unlockedLevel
          : (readShieldedInt(levelShieldRef.current) ?? 1);
        const next = updater({
          ...prev,
          coins: verifiedCoins,
          unlockedLevel: verifiedLevel,
        });
        coinShieldRef.current = createShieldedInt(next.coins);
        levelShieldRef.current = createShieldedInt(next.unlockedLevel);
        return next;
      });
    },
    [],
  );

  useEffect(() => {
    soundEngine.updateSettings(audioSettings);
    saveAudioSettings(audioSettings);
  }, [audioSettings]);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    saveActivePuzzle(activePuzzle);
  }, [activePuzzle]);

  // Mirror Game State Machine onto <body data-state="...">
  useEffect(() => {
    let bodyState = 'title';
    if (modal === 'victory') {
      bodyState = 'gameover';
    } else if (modal === 'pause') {
      bodyState = 'paused';
    } else if (screen === 'playing') {
      bodyState = 'playing';
    }
    document.body.dataset.state = bodyState;
  }, [screen, modal]);

  useEffect(() => {
    loadGameContent()
      .then((loaded) => {
        setContent(loaded);
      })
      .catch(() => {
        // Starter content keeps game playable even if offline/slow network
      });
  }, []);

  const showFeedback = useCallback(
    (text: string, tone: 'good' | 'bonus' | 'warn' | 'info') => {
      setFeedbackBanner({ text, tone });
    },
    [],
  );

  const launchCoinBurst = useCallback((count: number, target: 'coins' | 'piggy') => {
    const id = coinBurstIdRef.current++;
    setCoinBursts((prev) => [...prev, { id, count, target }]);
  }, []);

  const triggerWordSolvedJuice = useCallback((word: string) => {
    if (solvedWordTimerRef.current !== null) {
      window.clearTimeout(solvedWordTimerRef.current);
    }
    setLastSolvedWord(word);
    solvedWordTimerRef.current = window.setTimeout(() => {
      setLastSolvedWord(null);
      solvedWordTimerRef.current = null;
    }, 700);
    setParticleIntensity('word');
    setShowParticles(true);
  }, []);

  const startLevel = useCallback(
    (levelId: number, isDaily = false) => {
      const launchWith = (source: GameContent) => {
        const clampedId = Math.max(1, Math.min(source.levelCount, levelId));
        const level = source.getLevel(clampedId);
        if (!level) return;

        soundEngine.unlockAndStartMusic();

        let nextPuzzle: ActivePuzzleState;
        if (
          activePuzzle &&
          activePuzzle.levelId === clampedId &&
          activePuzzle.isDaily === isDaily &&
          (!isDaily || activePuzzle.dailyDateKey === todayKey) &&
          activePuzzle.foundAnswers.length < level.answers.length
        ) {
          nextPuzzle = activePuzzle;
        } else {
          nextPuzzle = createEmptyPuzzleState(clampedId, isDaily, isDaily ? todayKey : '');
        }

        setActivePuzzle(nextPuzzle);
        setWheelLetters(level.letters);
        setWordDraft('');
        setSelectedAnswerIdx(null);
        setFeedbackBanner(null);
        setVictorySnapshot(null);
        setModal('none');
        setScreen('playing');

        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      };

      if (content.hasLevel(levelId) || content.isFullBundleLoaded) {
        launchWith(content);
      } else {
        void loadGameContent().then((loaded) => {
          setContent(loaded);
          launchWith(loaded);
        });
      }
    },
    [content, activePuzzle, todayKey],
  );

  // ?autostart=1 support
  useEffect(() => {
    if (autostartDoneRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') !== '1') {
      autostartDoneRef.current = true;
      return;
    }
    if (content.hasLevel(progress.unlockedLevel) || content.isFullBundleLoaded) {
      autostartDoneRef.current = true;
      startLevel(progress.unlockedLevel, false);
    }
  }, [content, progress.unlockedLevel, startLevel]);

  const completePuzzle = useCallback(
    (finalPuzzle: ActivePuzzleState) => {
      if (!content) return;
      const level = content.getLevel(finalPuzzle.levelId);
      if (!level) return;

      const stars = calculateStars(finalPuzzle.hintsUsed);
      const alreadyCleared = (progress.levelStars[level.id] ?? 0) > 0;
      const earnedCoins = computeLevelCompletionCoins(level, finalPuzzle.isDaily, alreadyCleared);
      const isFirstClear = !alreadyCleared && !finalPuzzle.isDaily;

      const updatedStars = {
        ...progress.levelStars,
        [level.id]: Math.max(progress.levelStars[level.id] ?? 0, stars),
      };

      const nextDailyCompleted =
        finalPuzzle.isDaily && !progress.dailyChallengesCompleted.includes(todayKey)
          ? [...progress.dailyChallengesCompleted, todayKey]
          : progress.dailyChallengesCompleted;

      updateProgressShielded((prev) => {
        let nextQuests = prev.dailyQuests;
        if (finalPuzzle.isDaily) {
          nextQuests = recordDailyQuestEvent(nextQuests, todayKey, { type: 'daily_puzzle' }).nextSnapshot;
        } else {
          nextQuests = recordDailyQuestEvent(nextQuests, todayKey, { type: 'stage_complete' }).nextSnapshot;
        }
        const nextUnlocked = finalPuzzle.isDaily
          ? prev.unlockedLevel
          : Math.max(prev.unlockedLevel, Math.min(content.levelCount, level.id + 1));
        return {
          ...prev,
          coins: prev.coins + earnedCoins,
          unlockedLevel: nextUnlocked,
          levelStars: updatedStars,
          totalWordsFound: prev.totalWordsFound + (isFirstClear || finalPuzzle.isDaily ? level.answers.length : 0),
          dailyChallengesCompleted: nextDailyCompleted,
          dailyQuests: nextQuests,
        };
      });

      setActivePuzzle(null);
      setLastSolvedWord(null);
      soundEngine.playLevelComplete();
      setParticleIntensity('level');
      setShowParticles(true);
      if (earnedCoins > 0) {
        launchCoinBurst(Math.min(8, Math.max(4, Math.round(earnedCoins / 4))), 'coins');
      }

      setVictorySnapshot({
        levelId: level.id,
        isDaily: finalPuzzle.isDaily,
        stars,
        earnedCoins,
        doubleAdClaimed: false,
        isFirstClear,
        bonusWordsCount: finalPuzzle.foundBonusWords.length,
        bestCombo: Math.max(finalPuzzle.bestCombo, 1),
        proverb: getProverbForDate(content.proverbs, `${todayKey}-${level.id}`),
      });
      setModal('victory');
    },
    [
      content,
      progress.levelStars,
      progress.dailyChallengesCompleted,
      todayKey,
      launchCoinBurst,
      updateProgressShielded,
    ],
  );

  // Keyboard shortcuts: Enter/Space on Title starts game, Esc/P toggles Pause, M toggles Mute
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (screen === 'title' && modal === 'none' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startLevel(progress.unlockedLevel, false);
        return;
      }

      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        if (modal !== 'none' && modal !== 'victory') {
          setModal('none');
        } else if (screen === 'playing' && modal === 'none') {
          setModal('pause');
        }
        return;
      }

      if (e.key.toLowerCase() === 'm') {
        setAudioSettings((prev) => {
          const nextEnabled = !(prev.sfxEnabled || prev.musicEnabled);
          return {
            ...prev,
            sfxEnabled: nextEnabled,
            musicEnabled: nextEnabled,
          };
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [screen, modal, progress.unlockedLevel, startLevel]);

  const currentLevel = useMemo(() => {
    if (!content || !activePuzzle) return null;
    return content.getLevel(activePuzzle.levelId);
  }, [content, activePuzzle]);

  const currentChapter = useMemo(() => {
    if (!content || !currentLevel) return undefined;
    return content.chapters.find((c) => c.id === currentLevel.chapterId);
  }, [content, currentLevel]);

  const handleWordSubmit = useCallback(
    (rawWord: string) => {
      if (!content || !activePuzzle || !currentLevel) return;

      const outcome = evaluateSwipedWord(
        currentLevel,
        rawWord,
        activePuzzle.foundAnswers,
        activePuzzle.foundBonusWords,
        content.lexiconByNormalized,
      );

      if (outcome.type === 'answer') {
        const nextFound = [...activePuzzle.foundAnswers, outcome.word];
        const nextCombo = activePuzzle.comboStreak + 1;
        const nextBest = Math.max(activePuzzle.bestCombo, nextCombo);
        const updatedPuzzle: ActivePuzzleState = {
          ...activePuzzle,
          foundAnswers: nextFound,
          comboStreak: nextCombo,
          bestCombo: nextBest,
        };
        setActivePuzzle(updatedPuzzle);
        if (selectedAnswerIdx === outcome.answerIndex) {
          setSelectedAnswerIdx(null);
        }
        triggerWordSolvedJuice(outcome.word);
        soundEngine.playWordFound();

        const questRes = recordDailyQuestEvent(progress.dailyQuests, todayKey, {
          type: 'combo',
          combo: nextCombo,
        });
        updateProgressShielded((prev) => ({
          ...prev,
          dailyQuests: recordDailyQuestEvent(prev.dailyQuests, todayKey, {
            type: 'combo',
            combo: nextCombo,
          }).nextSnapshot,
        }));

        if (nextFound.length >= currentLevel.answers.length) {
          completePuzzle(updatedPuzzle);
        } else if (questRes.newlyCompletedQuests.length > 0) {
          soundEngine.playQuestComplete();
          showFeedback(
            `آفرین! واژه «${outcome.word}» پیدا شد · ماموریت «${questRes.newlyCompletedQuests[0].title}» تکمیل شد!`,
            'bonus',
          );
        } else {
          showFeedback(`آفرین! واژه «${outcome.word}» پیدا شد`, 'good');
        }
        return;
      }

      if (outcome.type === 'alreadyFound') {
        showFeedback(`واژه «${outcome.word}» قبلاً پیدا شده است`, 'info');
        return;
      }

      if (outcome.type === 'bonus') {
        if (activePuzzle.foundBonusWords.length >= ECONOMY.MAX_BONUS_WORDS_PER_LEVEL) {
          showFeedback('سقف واژه‌های اضافی این مرحله پر شده است', 'info');
          return;
        }
        const nextCombo = activePuzzle.comboStreak + 1;
        const updatedPuzzle: ActivePuzzleState = {
          ...activePuzzle,
          foundBonusWords: [...activePuzzle.foundBonusWords, outcome.word],
          comboStreak: nextCombo,
          bestCombo: Math.max(activePuzzle.bestCombo, nextCombo),
        };
        const piggyUpdate = advancePiggyBank(progress.piggyProgress);
        const bonusQuestRes = recordDailyQuestEvent(progress.dailyQuests, todayKey, {
          type: 'bonus_word',
        });
        setActivePuzzle(updatedPuzzle);
        updateProgressShielded((prev) => {
          const q1 = recordDailyQuestEvent(prev.dailyQuests, todayKey, { type: 'bonus_word' }).nextSnapshot;
          const q2 = recordDailyQuestEvent(q1, todayKey, { type: 'combo', combo: nextCombo }).nextSnapshot;
          return {
            ...prev,
            coins: prev.coins + ECONOMY.BONUS_WORD_COINS,
            totalBonusFound: prev.totalBonusFound + 1,
            piggyProgress: advancePiggyBank(prev.piggyProgress).nextProgress,
            dailyQuests: q2,
          };
        });
        soundEngine.playBonusWord();
        launchCoinBurst(3, 'coins');
        launchCoinBurst(2, 'piggy');

        if (piggyUpdate.isFull) {
          soundEngine.playQuestComplete();
          showFeedback(
            `قلک پر شد! برای دریافت +${toPersianDigits(ECONOMY.BONUS_PIGGY_REWARD)} سکه روی قلک بزنید`,
            'bonus',
          );
        } else if (bonusQuestRes.newlyCompletedQuests.length > 0) {
          soundEngine.playQuestComplete();
          showFeedback(
            `واژه اضافی «${outcome.word}» · ماموریت «${bonusQuestRes.newlyCompletedQuests[0].title}» آماده دریافت شد!`,
            'bonus',
          );
        } else {
          showFeedback(
            `واژه اضافی «${outcome.word}» (+${toPersianDigits(ECONOMY.BONUS_WORD_COINS)} سکه)`,
            'bonus',
          );
        }
        return;
      }

      if (outcome.type === 'alreadyBonus') {
        showFeedback(`واژه اضافی «${outcome.word}» قبلاً ثبت شده است`, 'info');
        return;
      }

      // Invalid word
      setActivePuzzle((prev) => (prev ? { ...prev, comboStreak: 0 } : prev));
      soundEngine.playInvalid();
      setShakeWrong(true);
      window.setTimeout(() => setShakeWrong(false), 300);
      showFeedback('این ترکیب در واژه‌نامه این مرحله نیست', 'warn');
    },
    [
      content,
      activePuzzle,
      currentLevel,
      progress.piggyProgress,
      progress.dailyQuests,
      todayKey,
      completePuzzle,
      showFeedback,
      launchCoinBurst,
      triggerWordSolvedJuice,
      updateProgressShielded,
      selectedAnswerIdx,
    ],
  );

  const handleUseHintLetter = useCallback(() => {
    if (!activePuzzle || !currentLevel) return;
    const verifiedCoins = verifyShieldedInt(coinShieldRef.current, progress.coins)
      ? progress.coins
      : (readShieldedInt(coinShieldRef.current) ?? progress.coins);
    if (verifiedCoins < HINT_COSTS.letter) {
      showFeedback('سکه کافی نیست! برای سکه رایگان فروشگاه را باز کنید', 'warn');
      return;
    }

    const selection = pickSmartLetterHint(
      currentLevel,
      activePuzzle.foundAnswers,
      activePuzzle.revealedLetters,
      Math.random,
      audioSettings.boardMode,
      selectedAnswerIdx,
    );
    if (!selection) {
      showFeedback('همه حروف این جدول آشکار شده‌اند', 'info');
      return;
    }

    const nextFound =
      selection.completedWord &&
      !activePuzzle.foundAnswers.some(
        (w) => normalizePersian(w) === normalizePersian(selection.completedWord!),
      )
        ? [...activePuzzle.foundAnswers, selection.completedWord]
        : activePuzzle.foundAnswers;

    const updatedPuzzle: ActivePuzzleState = {
      ...activePuzzle,
      foundAnswers: nextFound,
      revealedLetters: selection.updatedRevealed,
      hintsUsed: activePuzzle.hintsUsed + 1,
    };

    updateProgressShielded((prev) => {
      if (prev.coins < HINT_COSTS.letter) return prev;
      return { ...prev, coins: prev.coins - HINT_COSTS.letter };
    });
    setActivePuzzle(updatedPuzzle);
    if (selection.completedWord && selectedAnswerIdx === selection.answerIndex) {
      setSelectedAnswerIdx(null);
    }
    soundEngine.playHint();

    if (nextFound.length >= currentLevel.answers.length) {
      completePuzzle(updatedPuzzle);
    } else if (selection.completedWord) {
      triggerWordSolvedJuice(selection.completedWord);
      soundEngine.playWordFound();
      showFeedback(`واژه «${selection.completedWord}» کامل شد!`, 'good');
    } else {
      showFeedback(`حرف «${selection.letter}» آشکار شد`, 'info');
    }
  }, [
    activePuzzle,
    currentLevel,
    progress.coins,
    audioSettings.boardMode,
    selectedAnswerIdx,
    completePuzzle,
    showFeedback,
    triggerWordSolvedJuice,
    updateProgressShielded,
  ]);

  const handleUseHintWord = useCallback(() => {
    if (!activePuzzle || !currentLevel) return;
    const verifiedCoins = verifyShieldedInt(coinShieldRef.current, progress.coins)
      ? progress.coins
      : (readShieldedInt(coinShieldRef.current) ?? progress.coins);
    if (verifiedCoins < HINT_COSTS.word) {
      showFeedback('سکه کافی برای راهنمای کلمه نیست', 'warn');
      return;
    }

    const foundSet = new Set(activePuzzle.foundAnswers.map((w) => normalizePersian(w)));
    const preferredWord =
      selectedAnswerIdx !== null ? currentLevel.answers[selectedAnswerIdx] : undefined;
    const targetWord =
      preferredWord && !foundSet.has(normalizePersian(preferredWord))
        ? preferredWord
        : currentLevel.answers.find((w) => !foundSet.has(normalizePersian(w)));
    if (!targetWord) return;

    const updatedPuzzle: ActivePuzzleState = {
      ...activePuzzle,
      foundAnswers: [...activePuzzle.foundAnswers, targetWord],
      hintsUsed: activePuzzle.hintsUsed + 1,
    };

    updateProgressShielded((prev) => {
      if (prev.coins < HINT_COSTS.word) return prev;
      return { ...prev, coins: prev.coins - HINT_COSTS.word };
    });
    setActivePuzzle(updatedPuzzle);
    setSelectedAnswerIdx(null);
    soundEngine.playHint();

    if (updatedPuzzle.foundAnswers.length >= currentLevel.answers.length) {
      completePuzzle(updatedPuzzle);
    } else {
      triggerWordSolvedJuice(targetWord);
      showFeedback(`واژه «${targetWord}» آشکار شد`, 'good');
    }
  }, [
    activePuzzle,
    currentLevel,
    progress.coins,
    selectedAnswerIdx,
    completePuzzle,
    showFeedback,
    triggerWordSolvedJuice,
    updateProgressShielded,
  ]);

  const handleShuffleLetters = useCallback(() => {
    setWheelLetters((prev) => shuffleDistinct(prev));
    soundEngine.playShuffle();
    showFeedback('حروف چرخ بر زده شدند (رایگان)', 'info');
  }, [showFeedback]);

  const handleClaimWeekly = () => {
    if (isClockTampered(progress)) return;
    if (progress.lastWeeklyClaimDate === todayKey) return;
    const reward = ECONOMY.WEEKLY_REWARDS[progress.weeklyDay % ECONOMY.WEEKLY_REWARDS.length];
    updateProgressShielded((prev) => ({
      ...prev,
      coins: prev.coins + reward,
      weeklyDay: (prev.weeklyDay + 1) % ECONOMY.WEEKLY_REWARDS.length,
      lastWeeklyClaimDate: todayKey,
    }));
    soundEngine.playWordFound();
    launchCoinBurst(5, 'coins');
  };

  const handleWatchRewardedAd = () => {
    if (isClockTampered(progress)) return;
    const usedToday = progress.adsWatchedDate === todayKey ? progress.adsWatchedCount : 0;
    if (usedToday >= ECONOMY.DAILY_AD_LIMIT) return;
    updateProgressShielded((prev) => ({
      ...prev,
      coins: prev.coins + ECONOMY.REWARDED_AD_COINS,
      adsWatchedDate: todayKey,
      adsWatchedCount: usedToday + 1,
    }));
    soundEngine.playBonusWord();
  };

  const handleWatchVictoryDoubleAd = () => {
    if (!victorySnapshot || victorySnapshot.doubleAdClaimed) return;
    const bonusCoins = victorySnapshot.earnedCoins > 0 ? victorySnapshot.earnedCoins : 10;
    updateProgressShielded((prev) => ({
      ...prev,
      coins: prev.coins + bonusCoins,
    }));
    setVictorySnapshot((prev) =>
      prev
        ? {
            ...prev,
            earnedCoins: prev.earnedCoins + bonusCoins,
            doubleAdClaimed: true,
          }
        : null,
    );
    soundEngine.playBonusWord();
  };

  const handleClaimPiggyBank = useCallback(() => {
    const res = claimPiggyBank(progress.piggyProgress);
    if (!res.claimed) return;
    updateProgressShielded((prev) => ({
      ...prev,
      coins: prev.coins + res.rewardCoins,
      piggyProgress: res.nextProgress,
    }));
    soundEngine.playQuestComplete();
    launchCoinBurst(8, 'coins');
    showFeedback(
      `قلک واژه‌های اضافی باز شد! +${toPersianDigits(res.rewardCoins)} سکه هدیه`,
      'bonus',
    );
  }, [progress.piggyProgress, showFeedback, launchCoinBurst, updateProgressShielded]);

  const handleClaimDailyQuest = useCallback(
    (questId: DailyQuestId) => {
      if (isClockTampered(progress)) return;
      const res = claimDailyQuestReward(progress.dailyQuests, todayKey, questId);
      if (!res.claimed) return;
      updateProgressShielded((prev) => ({
        ...prev,
        coins: prev.coins + res.rewardCoins,
        dailyQuests: res.nextSnapshot,
      }));
      soundEngine.playQuestComplete();
      launchCoinBurst(6, 'coins');
    },
    [progress, todayKey, launchCoinBurst, updateProgressShielded],
  );

  const handleSpinReward = (coinsWon: number, isAdSpin: boolean) => {
    if (isClockTampered(progress)) return;
    const allowedRewards: readonly number[] = ECONOMY.SPIN_WHEEL_REWARDS;
    if (!allowedRewards.includes(coinsWon)) return;
    updateProgressShielded((prev) => {
      const usedToday = prev.lastSpinDate === todayKey ? prev.spinsUsedToday : 0;
      const expectedNext = isAdSpin ? 2 : 1;
      if (isAdSpin && usedToday !== 1) return prev;
      if (!isAdSpin && usedToday !== 0) return prev;
      return {
        ...prev,
        coins: prev.coins + coinsWon,
        lastSpinDate: todayKey,
        spinsUsedToday: expectedNext,
      };
    });
    const isJackpot = coinsWon >= 60;
    soundEngine.playWheelWin(isJackpot);
    launchCoinBurst(isJackpot ? 9 : 6, 'coins');
    setParticleIntensity(isJackpot ? 'level' : 'word');
    setShowParticles(true);
  };

  const handleClaimLandmark = (landmarkId: string, _coinsReward: number) => {
    const card = IRAN_LANDMARKS.find((item) => item.id === landmarkId);
    if (!card) return;
    updateProgressShielded((prev) => {
      if (prev.unlockedLevel < card.unlockLevel) return prev;
      if (prev.claimedLandmarks.includes(landmarkId)) return prev;
      return {
        ...prev,
        coins: prev.coins + card.rewardCoins,
        claimedLandmarks: [...prev.claimedLandmarks, landmarkId],
      };
    });
    soundEngine.playBonusWord();
    launchCoinBurst(6, 'coins');
  };

  const handleSharePuzzle = useCallback(async () => {
    if (!currentLevel || !activePuzzle) return;
    const outcome = await sharePuzzleCard(
      currentLevel,
      currentChapter?.title ?? 'سرزمین واژه‌ها',
      activePuzzle.foundAnswers,
    );
    if (outcome === 'shared') {
      showFeedback('تصویر معما آماده اشتراک‌گذاری شد!', 'good');
    } else if (outcome === 'downloaded') {
      showFeedback('تصویر کارت معما ذخیره شد؛ برای دوستان بفرستید!', 'info');
    } else {
      showFeedback('ساخت تصویر معما روی این مرورگر انجام نشد', 'warn');
    }
  }, [currentLevel, currentChapter?.title, activePuzzle, showFeedback]);

  const completePostRateNavigation = (target: typeof pendingPostRateTarget) => {
    setPendingPostRateTarget(null);
    if (!target) {
      setModal('none');
      return;
    }
    if (target.action === 'next') {
      if (target.isDaily) {
        setModal('none');
        setScreen('chapters');
      } else {
        startLevel(target.nextLevelId ?? progress.unlockedLevel, false);
      }
    } else {
      setModal('none');
      setScreen('title');
    }
  };

  const handleRateApp = () => {
    updateProgressShielded((prev) => ({
      ...prev,
      coins: prev.ratedPromptDismissed ? prev.coins : prev.coins + 15,
      ratedPromptDismissed: true,
    }));
    soundEngine.playBonusWord();
    completePostRateNavigation(pendingPostRateTarget);
  };

  const handleDismissRate = () => {
    updateProgressShielded((prev) => ({
      ...prev,
      ratedPromptDismissed: true,
    }));
    completePostRateNavigation(pendingPostRateTarget);
  };

  const dailyLevelId = computeDailyLevelIndex(todayKey, ECONOMY.TOTAL_LEVELS);
  const dailyDoneToday =
    progress.dailyChallengesCompleted.includes(todayKey) &&
    !hasClaimableDailyQuest(progress.dailyQuests, todayKey);
  const spinAvailability = getSpinAvailability(progress, todayKey);
  const hasClaimableLandmark = getLandmarkStates(
    progress.unlockedLevel,
    progress.claimedLandmarks,
  ).some((item) => item.canClaim);

  return (
    <div className="h-full w-full bg-[#071B18]">
      {screen === 'title' && (
        <TitleScreen
          progress={progress}
          totalLevels={ECONOMY.TOTAL_LEVELS}
          wordCount={content.lexiconByNormalized.size}
          meaningCount={content.meaningsByNormalized.size}
          dailyCompletedToday={dailyDoneToday}
          hasFreeSpin={spinAvailability.canFreeSpin}
          hasClaimableLandmark={hasClaimableLandmark}
          onStartContinue={() => startLevel(progress.unlockedLevel, false)}
          onOpenChapters={() => setScreen('chapters')}
          onOpenDaily={() => setModal('daily')}
          onOpenSpin={() => setModal('spin')}
          onOpenLandmarks={() => setModal('landmarks')}
          onOpenShop={() => setModal('shop')}
          onOpenProfile={() => setModal('profile')}
          onOpenSettings={() => setModal('settings')}
        />
      )}

      {screen === 'chapters' && (
        <ChapterMapScreen
          chapters={content.chapters}
          progress={progress}
          onSelectLevel={(id) => startLevel(id, false)}
          onBack={() => setScreen('title')}
        />
      )}

      {screen === 'playing' && currentLevel && activePuzzle && (
        <GamePlayScreen
          level={currentLevel}
          chapter={currentChapter}
          puzzle={activePuzzle}
          wheelLetters={wheelLetters}
          coins={progress.coins}
          piggyProgress={progress.piggyProgress}
          wordDraft={wordDraft}
          feedbackBanner={feedbackBanner}
          shakeWrong={shakeWrong}
          lastSolvedWord={lastSolvedWord}
          coinPulseTick={coinPulseTick}
          audioSettings={audioSettings}
          selectedAnswerIdx={selectedAnswerIdx}
          onSelectAnswerIndex={setSelectedAnswerIdx}
          onWordSubmit={handleWordSubmit}
          onWordDraftChange={setWordDraft}
          onUseHintLetter={handleUseHintLetter}
          onUseHintWord={handleUseHintWord}
          onShuffleLetters={handleShuffleLetters}
          onOpenMeanings={() => {
            setFocusedMeaningWord(null);
            setModal('meanings');
          }}
          onOpenShop={() => setModal('shop')}
          onClaimPiggyBank={handleClaimPiggyBank}
          onSharePuzzle={handleSharePuzzle}
          onToggleMute={() =>
            setAudioSettings((prev) => {
              const nextEnabled = !(prev.sfxEnabled || prev.musicEnabled);
              return {
                ...prev,
                sfxEnabled: nextEnabled,
                musicEnabled: nextEnabled,
              };
            })
          }
          onPause={() => setModal('pause')}
          onInspectMeaning={(word) => {
            setFocusedMeaningWord(word);
            setModal('meanings');
          }}
        />
      )}

      {modal === 'victory' && victorySnapshot && (
        <VictoryModal
          snapshot={victorySnapshot}
          onWatchDoubleAd={handleWatchVictoryDoubleAd}
          onNextLevel={() => {
            const nextLevelId = Math.min(content.levelCount, victorySnapshot.levelId + 1);
            if (!progress.ratedPromptDismissed && victorySnapshot.levelId >= 10) {
              setPendingPostRateTarget({
                action: 'next',
                nextLevelId,
                isDaily: victorySnapshot.isDaily,
              });
              setModal('rate');
              return;
            }
            if (victorySnapshot.isDaily) {
              setModal('none');
              setScreen('chapters');
            } else {
              startLevel(nextLevelId, false);
            }
          }}
          onGoHome={() => {
            if (!progress.ratedPromptDismissed && victorySnapshot.levelId >= 10) {
              setPendingPostRateTarget({ action: 'home' });
              setModal('rate');
              return;
            }
            setModal('none');
            setScreen('title');
          }}
        />
      )}

      {modal === 'pause' && (
        <PauseModal
          onResume={() => setModal('none')}
          onRestartLevel={() => {
            if (!activePuzzle) return;
            const fresh = createEmptyPuzzleState(
              activePuzzle.levelId,
              activePuzzle.isDaily,
              activePuzzle.dailyDateKey,
            );
            setActivePuzzle(fresh);
            setSelectedAnswerIdx(null);
            setWheelLetters(currentLevel?.letters ?? []);
            setFeedbackBanner(null);
            setModal('none');
          }}
          onChapters={() => {
            setModal('none');
            setScreen('chapters');
          }}
          onHome={() => {
            setModal('none');
            setScreen('title');
          }}
        />
      )}

      {modal === 'daily' && (
        <DailyChallengeModal
          progress={progress}
          todayKey={todayKey}
          dailyLevelId={dailyLevelId}
          onClaimWeekly={handleClaimWeekly}
          onClaimQuest={handleClaimDailyQuest}
          onPlayDaily={() => startLevel(dailyLevelId, true)}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'shop' && (
        <ShopModal
          progress={progress}
          todayKey={todayKey}
          onWatchRewardedAd={handleWatchRewardedAd}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'spin' && (
        <SpinWheelModal
          progress={progress}
          todayKey={todayKey}
          onSpinReward={handleSpinReward}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'landmarks' && (
        <LandmarksModal
          progress={progress}
          onClaimLandmark={handleClaimLandmark}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'rate' && (
        <RatingPromptModal onRateApp={handleRateApp} onDismiss={handleDismissRate} />
      )}

      {modal === 'profile' && (
        <ProfileModal
          progress={progress}
          onRename={(playerName) => updateProgressShielded((prev) => ({ ...prev, playerName }))}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'settings' && (
        <SettingsModal
          settings={audioSettings}
          onChange={setAudioSettings}
          onResetProgress={() => {
            setActivePuzzle(null);
            updateProgressShielded(() => ({ ...DEFAULT_PROGRESS }));
            setModal('none');
            setScreen('title');
          }}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'meanings' && activePuzzle && (
        <MeaningsModal
          puzzle={activePuzzle}
          focusedWord={focusedMeaningWord}
          meaningsByNormalized={content.meaningsByNormalized}
          onClose={() => setModal('none')}
        />
      )}
      <FlyingCoins
        bursts={coinBursts}
        onCoinArrive={() => {
          soundEngine.playCoinTick();
          setCoinPulseTick((t) => t + 1);
        }}
        onBurstFinished={(id) =>
          setCoinBursts((prev) => prev.filter((item) => item.id !== id))
        }
      />
      <ParticleBurst
        active={showParticles}
        intensity={particleIntensity}
        onComplete={() => setShowParticles(false)}
      />
    </div>
  );
}
