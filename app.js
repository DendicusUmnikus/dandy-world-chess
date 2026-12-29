    /* ================= WINTER EVENT CALENDAR =================
       Device-local dates: active Dec 12 through Jan 6.
       Jan 7 and later are outside the event window.
       Change only these values if the seasonal schedule changes.
    */
    const WINTER_EVENT_CONFIG = Object.freeze({
      startMonth: 12, startDay: 12,
      endMonth: 1, endDay: 6
    });
    function isWinterEventActive(date = new Date()) {
      const month = date.getMonth() + 1;
      const day = date.getDate();
      if (month === 12) return day >= WINTER_EVENT_CONFIG.startDay;
      if (month === 1) return day <= WINTER_EVENT_CONFIG.endDay;
      return false;
    }
    const WINTER_EVENT_ACTIVE = isWinterEventActive();
    document.documentElement.classList.toggle('winter-event-active', WINTER_EVENT_ACTIVE);
    document.addEventListener('DOMContentLoaded', () => {
      document.body.classList.toggle('winter-event-active', WINTER_EVENT_ACTIVE);
      document.body.dataset.winterEvent = WINTER_EVENT_ACTIVE ? 'active' : 'inactive';
      const giftButton = document.getElementById('btn-gift-workshop');
      if (giftButton) giftButton.classList.toggle('hidden', !WINTER_EVENT_ACTIVE);
      const iceOption = document.querySelector('#bot-special-mode option[value="ice-rink"]');
      if (iceOption) {
        iceOption.hidden = !WINTER_EVENT_ACTIVE;
        iceOption.disabled = !WINTER_EVENT_ACTIVE;
      }
    });
    /* =============== END WINTER EVENT CALENDAR =============== */
    /**
     * Шахматы — Dandy World Edition
     * Вся логика игры, экономика Ихора, серия побед (макс. 5, +2 за победу в серии),
     * еженедельно/своевременно сбрасываемые ежедневные награды и фигура Джинджер
     * собраны в едином самодостаточном файле.
     */
    (function () {
      const STORAGE_KEY = 'dandy_world_chess_save_v2';
      const DAY_MS = 24 * 60 * 60 * 1000;
      const WEEK_MS = 7 * DAY_MS;
      const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

      // Цены тунов в магазине (в Ихоре)
      const TUNE_PRICES = {
        sprout: 45,
        bobette: 50,
        gigi: 30,
        gourdy: 20,
        bessie: 35,
        boxten: 15,
        brusha: 20,
        ginger: 25,
        lostTisha: 20,
        facelessShrimpo: 15,
        longShelly: 25,
        twistedPebble: 30
      };

      const PIECE_VALUES = {
        p: 100,
        lostTisha: 330,
        facelessShrimpo: 170,
        longShelly: 560,
        twistedPebble: 650,
        gigi: 135,
        boxten: 130,
        n: 320,
        bobette: 440,
        b: 330,
        sprout: 380,
        brusha: 390,
        r: 500,
        ginger: 620,
        bessie: 880,
        q: 900,
        gourdy: 20000,
        k: 20000
      };

      const SoundFX = (() => {
        let ctx = null;

        function ensureCtx() {
          if (!ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) ctx = new AudioCtx();
          }
          if (ctx && ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
          }
          return ctx;
        }

        function playTone(freq, type, duration, gainVal, delay = 0, endFreq = null) {
          const ac = ensureCtx();
          if (!ac) return;
          const now = ac.currentTime + delay;
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, now);
          if (endFreq) {
            osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
          }
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
          osc.connect(gain);
          gain.connect(ac.destination);
          osc.start(now);
          osc.stop(now + duration + 0.02);
        }

        return {
          move() {
            playTone(260, 'triangle', 0.09, 0.14, 0, 140);
            playTone(520, 'sine', 0.05, 0.06, 0.02, 310);
          },
          capture() {
            playTone(190, 'sawtooth', 0.18, 0.16, 0, 58);
            playTone(110, 'square', 0.22, 0.12, 0.03, 42);
            playTone(420, 'triangle', 0.12, 0.08, 0.05, 160);
          },
          buy() {
            playTone(523.25, 'triangle', 0.16, 0.14, 0);
            playTone(659.25, 'triangle', 0.16, 0.14, 0.08);
            playTone(783.99, 'triangle', 0.2, 0.15, 0.16);
            playTone(1046.5, 'sine', 0.28, 0.16, 0.24);
          },
          fail() {
            playTone(170, 'sawtooth', 0.2, 0.14, 0, 95);
            playTone(130, 'square', 0.2, 0.1, 0.08, 75);
          },
          sparks() {
            playTone(1450, 'sawtooth', 0.045, 0.045, 0, 620);
            playTone(2100, 'square', 0.035, 0.025, 0.055, 900);
            playTone(1750, 'sawtooth', 0.05, 0.035, 0.11, 700);
          },
          blackout() {
            playTone(95, 'sawtooth', 0.42, 0.22, 0, 38);
            playTone(58, 'square', 0.34, 0.12, 0.06, 28);
          },
          powerOn() {
            playTone(90, 'triangle', 0.16, 0.13, 0, 220);
            playTone(330, 'sine', 0.2, 0.1, 0.14, 660);
          },
          ichor() {
            playTone(120, 'sawtooth', 0.24, 0.15, 0, 48);
            playTone(72, 'triangle', 0.32, 0.1, 0.08, 34);
          },
          talk(speaker) {
            if (speaker === 'gourdy') {
              playTone(230, 'triangle', 0.07, 0.1, 0, 290);
              playTone(195, 'triangle', 0.08, 0.1, 0.07, 250);
              playTone(260, 'triangle', 0.09, 0.09, 0.14, 210);
            } else {
              playTone(440, 'sine', 0.07, 0.1, 0, 540);
              playTone(520, 'sine', 0.07, 0.1, 0.065, 620);
              playTone(587, 'sine', 0.09, 0.09, 0.13, 500);
            }
          }
        };
      })();

      const state = {
        mode: null,
        difficulty: 'medium',
        playerFaction: 'toons',
        botUsePaidFigures: true,
        specialMode: 'normal',
        specialMovesCount: 0,
        blackoutTurns: 0,
        ichorCells: [],
        ichorStunned: [],
        ichorSideMoves: { w: 0, b: 0 },
        repairPending: false,
        repairCallback: null,
        board: [],
        turn: 'w',
        selected: null,
        legalMoves: [],
        lastMove: null,
        castling: { wK: true, wQ: true, bK: true, bQ: true },
        enPassant: null,
        captured: { w: [], b: [] },
        purpleCells: [],
        sproutMustCapture: false,
        extraWhiteTurn: false,
        bessieAteAllyOnce: false,
        bessiePendingReturnPiece: null,
        bessieReturnSquare: null,
        gigiEnemyCaptures: 0,
        gigiFirstCaptureSquare: null,
        pendingGigiPrompt: null,
        pendingPromotion: null,
        pendingRevive: null,
        isAnimatingElevator: false,
        isAnimatingMove: false,
        hiddenDestSquare: null,
        isBotThinking: false,
        gameOver: false,
        rewardGrantedThisMatch: false
      };

      let trainingSession = null;
      const TRAINING_FAVORITES_KEY = 'dandyWorldChess_debutFavorites_v1';
      const trainingFavorites = new Set((() => {
        try { return JSON.parse(window.localStorage.getItem(TRAINING_FAVORITES_KEY) || '[]'); }
        catch (_) { return []; }
      })());
      function saveTrainingFavorites() {
        try { window.localStorage.setItem(TRAINING_FAVORITES_KEY, JSON.stringify([...trainingFavorites])); }
        catch (error) { console.warn('Не удалось сохранить избранное дебютов:', error); }
      }

      const MASTERY_DEFS = {
        k: { name: 'Денди', tasks: [{ key: 'mediumWins', label: 'Выиграй 10 раз на средней сложности', goal: 10 }] },
        gourdy: { name: 'Горди', tasks: [{ key: 'mediumWins', label: 'Выиграй 12 раз на средней сложности', goal: 12 }, { key: 'hardWins', label: 'Выиграй 3 раза на тяжёлой сложности', goal: 3 }] },
        q: { name: 'Дайл', tasks: [{ key: 'mates', label: 'Поставь 10 матов Дайлом', goal: 10 }, { key: 'checks', label: 'Поставь 3 шаха Дайлом', goal: 3 }, { key: 'moves', label: 'Сделай 30 ходов Дайлом', goal: 30 }] },
        b: { name: 'Шелли', tasks: [{ key: 'moves', label: 'Сделай 30 ходов', goal: 30 }, { key: 'captures', label: 'Захвати 8 фигур', goal: 8 }] },
        sprout: { name: 'Спраут', tasks: [{ key: 'moves', label: 'Сделай 20 ходов', goal: 20 }, { key: 'revives', label: 'Возроди 2 союзников способностью Спраута', goal: 2 }] },
        n: { name: 'Астро', tasks: [{ key: 'moves', label: 'Сделай 30 ходов', goal: 30 }, { key: 'captures', label: 'Захвати 8 фигур', goal: 8 }] },
        bobette: { name: 'Бобетт', tasks: [{ key: 'moves', label: 'Сделай 30 ходов', goal: 30 }, { key: 'captures', label: 'Захвати 8 фигур', goal: 8 }] },
        r: { name: 'Ви', tasks: [{ key: 'moves', label: 'Сделай 30 ходов', goal: 30 }, { key: 'captures', label: 'Захвати 8 фигур', goal: 8 }] },
        ginger: { name: 'Джинджер', tasks: [{ key: 'moves', label: 'Сделай 30 ходов', goal: 30 }, { key: 'captures', label: 'Захвати 8 фигур', goal: 8 }] },
        brusha: { name: 'Браша', tasks: [{ key: 'moves', label: 'Сделай 20 ходов', goal: 20 }, { key: 'paints', label: 'Закрась 5 клеток способностью Браши', goal: 5 }] },
        p: { name: 'Поппи', tasks: [{ key: 'moves', label: 'Сделай 30 ходов', goal: 30 }, { key: 'captures', label: 'Захвати 8 фигур', goal: 8 }] },
        gigi: { name: 'Гиги', tasks: [{ key: 'moves', label: 'Сделай 30 ходов', goal: 30 }, { key: 'spawns', label: 'Вытащи на доску 2 фигуры способностью Гиги', goal: 2 }] },
        boxten: { name: 'Бокстен', tasks: [{ key: 'moves', label: 'Сделай 30 ходов', goal: 30 }, { key: 'captures', label: 'Захвати 8 фигур', goal: 8 }] }
      };

      const rosterState = {
        ichor: 0,
        winStreak: 0, // Максимум 5; за каждую победу +2 ихора
        machinesRepaired: 0,
        dailyCycleStartMs: 0,
        dailyLastClaimMs: 0,
        dailyDayIndex: 0, // 0 = первый день (+3), 1 = второй (+5), 2 = третий (+6), 3+ = +5
        dailyClaimedToday: false,
        unlocked: {
          sprout: false,
          boxten: false,
          brusha: false,
          bessie: false,
          gigi: false,
          gourdy: false,
          bobette: false,
          ginger: false,
          lostTisha: false,
          facelessShrimpo: false,
          longShelly: false,
          twistedPebble: false
        },
        sproutSlot: 'none',
        boxtenMode: 'none',
        brushaSlot: 'none',
        useGinger: false, // Стоит вместо обеих ладей (a1 и h1)
        useBessie: false,
        useGigi: false,
        useGourdy: false,
        useBobette: false,
        useLostTisha: false,
        useFacelessShrimpo: false,
        useLongShelly: false,
        useTwistedPebble: false,
        masteries: {},
        cleared100Floor: false,
        pending100FloorCongrats: false,
        giftWorkshopCompleted: false
      };


      const saveStatusEl = document.getElementById('save-status-text');

      function getDailyRewardForIndex(idx) {
        if (idx <= 0) return 3;
        if (idx === 1) return 5;
        if (idx === 2) return 6;
        return 5;
      }

      function syncDailyLoginState(nowMs = Date.now()) {
        if (!rosterState.dailyCycleStartMs) {
          rosterState.dailyCycleStartMs = nowMs;
          rosterState.dailyLastClaimMs = 0;
          rosterState.dailyDayIndex = 0;
          rosterState.dailyClaimedToday = false;
          return;
        }

        // Сброс каждую неделю (7 дней)
        if (nowMs - rosterState.dailyCycleStartMs >= WEEK_MS) {
          rosterState.dailyCycleStartMs = nowMs;
          rosterState.dailyDayIndex = 0;
          rosterState.dailyClaimedToday = false;
          return;
        }

        // Пропуск хотя бы одного календарного дня сбрасывает серию.
        // Сравниваем местные календарные даты, а не 48 часов: иначе пропуск
        // дня мог не засчитаться при получении награды поздно вечером.
        if (rosterState.dailyLastClaimMs > 0) {
          const lastDate = new Date(rosterState.dailyLastClaimMs);
          const curDate = new Date(nowMs);
          const dayNumber = (date) => Date.UTC(
            date.getFullYear(), date.getMonth(), date.getDate()
          ) / 86400000;
          const daysSinceClaim = dayNumber(curDate) - dayNumber(lastDate);

          if (daysSinceClaim > 1) {
            rosterState.dailyCycleStartMs = nowMs;
            rosterState.dailyDayIndex = 0;
            rosterState.dailyClaimedToday = false;
            return;
          }

          if (daysSinceClaim === 1 && rosterState.dailyClaimedToday) {
            rosterState.dailyClaimedToday = false;
            rosterState.dailyDayIndex += 1;
          }
        }
      }

      function updateEconomyUI() {
        const disp = document.getElementById('ichor-balance-display');
        if (disp) disp.textContent = String(rosterState.ichor);

        const rep = document.getElementById('machines-repaired-count');
        if (rep) rep.textContent = String(rosterState.machinesRepaired);

        const streakEl = document.getElementById('win-streak-display');
        if (streakEl) streakEl.textContent = `${rosterState.winStreak}/5`;

        const previewEl = document.getElementById('streak-bonus-preview');
        if (previewEl) {
          const nextStreak = Math.min(5, rosterState.winStreak + 1);
          previewEl.textContent = `(+${nextStreak * 2} при след. победе)`;
        }

        const badgeDot = document.getElementById('daily-badge-dot');
        if (badgeDot) {
          if (!rosterState.dailyClaimedToday) badgeDot.classList.remove('hidden');
          else badgeDot.classList.add('hidden');
        }
      }

      function saveProgress() {
        try {
          const payload = {
            saveVersion: 2,
            ichor: rosterState.ichor,
            winStreak: rosterState.winStreak,
            machinesRepaired: rosterState.machinesRepaired,
            dailyCycleStartMs: rosterState.dailyCycleStartMs,
            dailyLastClaimMs: rosterState.dailyLastClaimMs,
            dailyDayIndex: rosterState.dailyDayIndex,
            dailyClaimedToday: rosterState.dailyClaimedToday,
            unlocked: rosterState.unlocked,
            sproutSlot: rosterState.sproutSlot,
            boxtenMode: rosterState.boxtenMode,
            brushaSlot: rosterState.brushaSlot,
            useGinger: rosterState.useGinger,
            useBessie: rosterState.useBessie,
            useGigi: rosterState.useGigi,
            useGourdy: rosterState.useGourdy,
            useBobette: rosterState.useBobette,
            useLostTisha: rosterState.useLostTisha,
            useFacelessShrimpo: rosterState.useFacelessShrimpo,
            useLongShelly: rosterState.useLongShelly,
            useTwistedPebble: rosterState.useTwistedPebble,
            masteries: rosterState.masteries,
            cleared100Floor: rosterState.cleared100Floor,
            pending100FloorCongrats: rosterState.pending100FloorCongrats,
            giftWorkshopCompleted: rosterState.giftWorkshopCompleted
          };
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
          if (saveStatusEl) {
            saveStatusEl.textContent = 'Сохранено';
            saveStatusEl.className = 'text-[11px] text-emerald-300/85 font-medium';
          }
        } catch (err) {
          if (saveStatusEl) {
            saveStatusEl.textContent = 'Сохранение недоступно в среде';
            saveStatusEl.className = 'text-[11px] text-amber-300/75 font-medium';
          }
        }
        updateEconomyUI();
      }

      // Экспорт/импорт — переносит только прогресс, без состояния текущей шахматной партии.
      function validateImportedSave(data) {
        if (!data || typeof data !== 'object' || Array.isArray(data)) {
          throw new Error('Файл не содержит объект сохранения.');
        }

        const isFiniteNumber = (v) => typeof v === 'number' && Number.isFinite(v);
        if (!isFiniteNumber(data.ichor) || data.ichor < 0 || data.ichor > 1000000) {
          throw new Error('Некорректное количество Ихора.');
        }
        if (data.winStreak !== undefined &&
            (!Number.isInteger(data.winStreak) || data.winStreak < 0 || data.winStreak > 5)) {
          throw new Error('Некорректная серия побед.');
        }
        if (data.machinesRepaired !== undefined &&
            (!Number.isInteger(data.machinesRepaired) || data.machinesRepaired < 0 || data.machinesRepaired > 1000000)) {
          throw new Error('Некорректное число починенных машин.');
        }
        ['dailyCycleStartMs', 'dailyLastClaimMs'].forEach((key) => {
          if (data[key] !== undefined && (!isFiniteNumber(data[key]) || data[key] < 0)) {
            throw new Error('Некорректные данные ежедневных наград.');
          }
        });
        if (data.dailyDayIndex !== undefined &&
            (!Number.isInteger(data.dailyDayIndex) || data.dailyDayIndex < 0 || data.dailyDayIndex > 3650)) {
          throw new Error('Некорректный номер дня ежедневных наград.');
        }
        if (data.dailyClaimedToday !== undefined && typeof data.dailyClaimedToday !== 'boolean') {
          throw new Error('Некорректный статус ежедневной награды.');
        }
        ['cleared100Floor', 'pending100FloorCongrats', 'giftWorkshopCompleted'].forEach((key) => {
          if (data[key] !== undefined && typeof data[key] !== 'boolean') throw new Error('Некорректный статус испытания 100 этажей.');
        });

        const unlockKeys = ['sprout', 'boxten', 'brusha', 'bessie', 'gigi', 'gourdy', 'bobette', 'ginger'];
        if (!data.unlocked || typeof data.unlocked !== 'object' || Array.isArray(data.unlocked)) {
          throw new Error('В сохранении отсутствует список открытых персонажей.');
        }
        unlockKeys.forEach((key) => {
          if (typeof data.unlocked[key] !== 'boolean') {
            throw new Error('Некорректный список открытых персонажей.');
          }
        });
        ['lostTisha', 'facelessShrimpo', 'longShelly', 'twistedPebble'].forEach((key) => {
          if (data.unlocked[key] !== undefined && typeof data.unlocked[key] !== 'boolean') throw new Error('Некорректный статус Твистедов.');
        });

        if (data.sproutSlot !== undefined && !['none', 'c1', 'f1'].includes(data.sproutSlot)) {
          throw new Error('Некорректная настройка Спраута.');
        }
        if (data.boxtenMode !== undefined && !['none', 'one', 'half', 'all'].includes(data.boxtenMode)) {
          throw new Error('Некорректная настройка Бокстена.');
        }
        if (data.brushaSlot !== undefined && !['none', 'a1', 'h1'].includes(data.brushaSlot)) {
          throw new Error('Некорректная настройка Браши.');
        }
        ['useGinger', 'useBessie', 'useGigi', 'useGourdy', 'useBobette', 'useLostTisha', 'useFacelessShrimpo', 'useLongShelly', 'useTwistedPebble'].forEach((key) => {
          if (data[key] !== undefined && typeof data[key] !== 'boolean') {
            throw new Error('Некорректные настройки персонажей.');
          }
        });
        if (data.masteries !== undefined) {
          if (!data.masteries || typeof data.masteries !== 'object' || Array.isArray(data.masteries)) throw new Error('Некорректный прогресс мастерства.');
          Object.entries(data.masteries).forEach(([type, progress]) => {
            if (!MASTERY_DEFS[type] || !progress || typeof progress !== 'object' || Array.isArray(progress)) throw new Error('Некорректная запись мастерства.');
            MASTERY_DEFS[type].tasks.forEach((task) => {
              if (progress[task.key] !== undefined && (!Number.isInteger(progress[task.key]) || progress[task.key] < 0 || progress[task.key] > task.goal)) throw new Error('Некорректный счётчик мастерства.');
            });
            ['claimed', 'equipped'].forEach((key) => { if (progress[key] !== undefined && typeof progress[key] !== 'boolean') throw new Error('Некорректный статус скина мастерства.'); });
            if (progress.equipped === true && progress.claimed !== true) throw new Error('Нельзя надеть незаработанный скин.');
            if (progress.claimed === true && !MASTERY_DEFS[type].tasks.every((task) => (progress[task.key] || 0) >= task.goal)) throw new Error('Скин мастерства открыт до выполнения заданий.');
          });
        }
        return true;
      }

      function exportSaveFile() {
        try {
          saveProgress();
          const raw = window.localStorage.getItem(STORAGE_KEY);
          if (!raw) throw new Error('Сохранение не найдено.');
          const payload = JSON.parse(raw);
          const fileData = {
            game: 'Dandy World Edition',
            formatVersion: 1,
            exportedAt: new Date().toISOString(),
            save: payload
          };
          const blob = new Blob([JSON.stringify(fileData, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = 'Dandy_World_Save.json';
          document.body.appendChild(link);
          link.click();
          link.remove();
          // Не отзываем blob URL синхронно: мобильному браузеру может
          // понадобиться дополнительное время, чтобы начать скачивание.
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
          if (saveStatusEl) {
            saveStatusEl.textContent = 'Файл сохранения экспортирован';
            saveStatusEl.className = 'text-[11px] text-emerald-300/85 font-medium';
          }
        } catch (err) {
          alert('Не удалось экспортировать сохранение: ' + err.message);
        }
      }

      function importSaveFile(file) {
        if (!file) return;
        if (file.size > 1024 * 1024) {
          alert('Файл слишком большой или имеет неверный формат.');
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsedFile = JSON.parse(String(reader.result || ''));
            if (parsedFile && Object.prototype.hasOwnProperty.call(parsedFile, 'save')) {
              if (parsedFile.game !== 'Dandy World Edition' || parsedFile.formatVersion !== 1) {
                throw new Error('Файл создан другой игрой или имеет неподдерживаемую версию.');
              }
            }
            const imported = parsedFile && parsedFile.save ? parsedFile.save : parsedFile;
            validateImportedSave(imported);

            if (!confirm('Импорт заменит текущий прогресс. Перед заменой игра создаст резервную копию текущего сохранения. Продолжить?')) {
              return;
            }

            const current = window.localStorage.getItem(STORAGE_KEY);
            if (current) {
              window.localStorage.setItem(STORAGE_KEY + '_backup_before_import', current);
            }
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(imported));
            alert('Сохранение успешно импортировано! Игра сейчас перезапустится.');
            window.location.reload();
          } catch (err) {
            alert('Не удалось импортировать сохранение: ' + (err && err.message ? err.message : 'неверный формат файла'));
          }
        };
        reader.onerror = () => alert('Не удалось прочитать файл сохранения.');
        reader.readAsText(file);
      }

      function loadProgress() {
        let rawSave = null;
        let recoveredCorruptSave = false;
        try {
          rawSave = window.localStorage.getItem(STORAGE_KEY);
          const raw = rawSave;
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
              if (typeof parsed.ichor === 'number' && Number.isFinite(parsed.ichor)) {
                rosterState.ichor = Math.max(0, Math.floor(parsed.ichor));
              }
              if (typeof parsed.winStreak === 'number' && Number.isFinite(parsed.winStreak)) {
                rosterState.winStreak = Math.max(0, Math.min(5, Math.floor(parsed.winStreak)));
              }
              if (typeof parsed.machinesRepaired === 'number' && Number.isFinite(parsed.machinesRepaired)) {
                rosterState.machinesRepaired = Math.max(0, Math.floor(parsed.machinesRepaired));
              }
              if (typeof parsed.dailyCycleStartMs === 'number') rosterState.dailyCycleStartMs = parsed.dailyCycleStartMs;
              if (typeof parsed.dailyLastClaimMs === 'number') rosterState.dailyLastClaimMs = parsed.dailyLastClaimMs;
              if (typeof parsed.dailyDayIndex === 'number') rosterState.dailyDayIndex = Math.max(0, Math.floor(parsed.dailyDayIndex));
              if (typeof parsed.dailyClaimedToday === 'boolean') rosterState.dailyClaimedToday = parsed.dailyClaimedToday;
              if (typeof parsed.cleared100Floor === 'boolean') rosterState.cleared100Floor = parsed.cleared100Floor;
              if (typeof parsed.pending100FloorCongrats === 'boolean') rosterState.pending100FloorCongrats = parsed.pending100FloorCongrats;
              if (typeof parsed.giftWorkshopCompleted === 'boolean') rosterState.giftWorkshopCompleted = parsed.giftWorkshopCompleted;

              if (parsed.unlocked && typeof parsed.unlocked === 'object') {
                ['sprout', 'boxten', 'brusha', 'bessie', 'gigi', 'gourdy', 'bobette', 'ginger', 'lostTisha', 'facelessShrimpo', 'longShelly', 'twistedPebble'].forEach((k) => {
                  if (typeof parsed.unlocked[k] === 'boolean') {
                    rosterState.unlocked[k] = parsed.unlocked[k];
                  }
                });
              }
              if (['none', 'c1', 'f1'].includes(parsed.sproutSlot)) rosterState.sproutSlot = parsed.sproutSlot;
              if (['none', 'one', 'half', 'all'].includes(parsed.boxtenMode)) rosterState.boxtenMode = parsed.boxtenMode;
              if (['none', 'a1', 'h1'].includes(parsed.brushaSlot)) rosterState.brushaSlot = parsed.brushaSlot;
              if (typeof parsed.useGinger === 'boolean') rosterState.useGinger = parsed.useGinger;
              if (typeof parsed.useBessie === 'boolean') rosterState.useBessie = parsed.useBessie;
              if (typeof parsed.useGigi === 'boolean') rosterState.useGigi = parsed.useGigi;
              if (typeof parsed.useGourdy === 'boolean') rosterState.useGourdy = parsed.useGourdy;
              if (typeof parsed.useBobette === 'boolean') rosterState.useBobette = parsed.useBobette;
              if (typeof parsed.useLostTisha === 'boolean') rosterState.useLostTisha = parsed.useLostTisha;
              if (typeof parsed.useFacelessShrimpo === 'boolean') rosterState.useFacelessShrimpo = parsed.useFacelessShrimpo;
              if (typeof parsed.useLongShelly === 'boolean') rosterState.useLongShelly = parsed.useLongShelly;
              if (typeof parsed.useTwistedPebble === 'boolean') rosterState.useTwistedPebble = parsed.useTwistedPebble;
              if (parsed.masteries && typeof parsed.masteries === 'object' && !Array.isArray(parsed.masteries)) {
                Object.keys(MASTERY_DEFS).forEach((type) => {
                  const saved = parsed.masteries[type];
                  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return;
                  const progress = getMasteryProgress(type);
                  MASTERY_DEFS[type].tasks.forEach((task) => {
                    const value = saved[task.key];
                    if (Number.isFinite(value)) progress[task.key] = Math.max(0, Math.min(task.goal, Math.floor(value)));
                  });
                  progress.claimed = saved.claimed === true;
                  progress.equipped = progress.claimed && saved.equipped === true;
                });
              }
              if (!Number.isFinite(parsed.saveVersion) || parsed.saveVersion < 2) {
                rosterState.unlocked.lostTisha = false; rosterState.unlocked.facelessShrimpo = false;
                rosterState.useLostTisha = false; rosterState.useFacelessShrimpo = false;
              }
            }
          }
        } catch (err) {
          console.warn('Не удалось загрузить сохранение:', err);
          // Сохраняем повреждённые исходные данные до того, как saveProgress()
          // ниже запишет поверх них новое сохранение с начальными значениями.
          if (rawSave) {
            try {
              window.localStorage.setItem(STORAGE_KEY + '_corrupt_backup', rawSave);
              recoveredCorruptSave = true;
            } catch (backupErr) {
              console.warn('Не удалось создать резервную копию повреждённого сохранения:', backupErr);
            }
          }
        }

        syncDailyLoginState(Date.now());
        saveProgress();
        if (recoveredCorruptSave && saveStatusEl) {
          saveStatusEl.textContent = 'Повреждённое сохранение сохранено в резервную копию';
          saveStatusEl.className = 'text-[11px] text-amber-300/85 font-medium';
        }
      }

      const FIGURE_CATALOG = [
        {
          id: 'w-k',
          color: 'w',
          type: 'k',
          name: 'Денди',
          role: 'Король (Мультяшки)',
          sideLabel: 'Светлая сторона • Главная фигура',
          movesDesc: 'Ходит на 1 клетку в любом направлении (по горизонтали, вертикали или диагонали). Не может вставать на клетку под боем. Участвует в рокировке с Ви.',
          startDesc: 'В начале партии стоит на клетке e1 (нижний ряд, пятая клетка слева, рядом с Дайлом).',
          startCoords: [{ r: 7, c: 4 }],
          hint: 'Денди — сердце команды: держи его в центре первого ряда (e1) и при первой возможности уводи в рокировку за пешек Поппи!'
        },
        {
          id: 'w-gourdy',
          color: 'w',
          type: 'gourdy',
          name: 'Горди',
          role: 'Особый Король (Мультяшки)',
          sideLabel: 'Магазин • 20 Ихора (замена короля)',
          shopPrice: TUNE_PRICES.gourdy,
          shopShortDesc: 'Стоит вместо короля: ходит как король и дополнительно на 1 клетку влево и вправо.',
          movesDesc: 'Ставится вместо короля (e1). Ходит на 1 клетку в любом направлении как король, а также может шагать на 1 клетку влево и вправо от себя.',
          startDesc: 'Заменяет короля Денди на клетке e1.',
          startCoords: [{ r: 7, c: 4 }],
          hint: 'Ура, моя фигура очень крутая! Используй Горди для гибких манёвров по горизонтали и держи его в безопасности.'
        },
        {
          id: 'w-q',
          color: 'w',
          type: 'q',
          name: 'Дайл',
          role: 'Ферзь (Мультяшки)',
          sideLabel: 'Светлая сторона • Самая сильная фигура',
          movesDesc: 'Ходит на любое количество свободных клеток по прямой (вертикаль, горизонталь) и по диагонали.',
          startDesc: 'В начале партии стоит на клетке d1 (жёлтая клетка в центре нижнего ряда).',
          startCoords: [{ r: 7, c: 3 }],
          hint: 'Ферзь любит открытые линии и свой цвет: позиция d1 даёт Дайлу мгновенный контроль центральных диагоналей.'
        },
        {
          id: 'w-bessie',
          color: 'w',
          type: 'bessie',
          name: 'Бесси',
          role: 'Особый Ферзь (Мультяшки)',
          sideLabel: 'Магазин • 35 Ихора (замена ферзя)',
          shopPrice: TUNE_PRICES.bessie,
          shopShortDesc: 'Ходит как ферзь (кроме 8 клеток вокруг себя), плюс 1 клетка вперёд и 1 назад. Возвращает съеденного союзника!',
          movesDesc: 'Стоит на доске вместо ферзя (d1). Ходит как ферзь на расстояние от 2 клеток и дальше (не на 8 клеток вокруг себя), но дополнительно ходит на 1 клетку строго вперёд и на 1 клетку строго назад. Раз за игру может съесть одну любую фигуру из своей команды — после того как Бесси съест другую фигуру, та союзная фигура возвращается на сохранённую клетку.',
          startDesc: 'Заменяет ферзя Дайла на клетке d1.',
          startCoords: [{ r: 7, c: 3 }],
          hint: 'Сначала выбери союзника (подсвечен красным кругом) для Бесси, а затем съешь вражескую фигуру — союзник вернётся на сохранённую клетку!'
        },
        {
          id: 'w-b',
          color: 'w',
          type: 'b',
          name: 'Шелли',
          role: 'Слон (Мультяшки)',
          sideLabel: 'Светлая сторона • Дальнобойная диагональ',
          movesDesc: 'Ходит на любое количество свободных клеток исключительно по диагоналям одного цвета.',
          startDesc: 'В начале партии две Шелли стоят на клетках c1 (тёмная) и f1 (светлая). Одну из них можно заменить на Спраута.',
          startCoords: [{ r: 7, c: 2 }, { r: 7, c: 5 }],
          hint: 'Лучше всего ставить замену слона на f1 или c1, чтобы сразу открыть длинную диагональ после хода центральной пешки!'
        },
        {
          id: 'w-sprout',
          color: 'w',
          type: 'sprout',
          name: 'Спраут',
          role: 'Особый Слон (Мультяшки)',
          sideLabel: 'Магазин • 45 Ихора (замена 1 слона)',
          shopPrice: TUNE_PRICES.sprout,
          shopShortDesc: 'Ходит на 3 клетки рядом перед собой и на 1 назад. Возрождает союзника при гибели!',
          movesDesc: 'Ходит как урезанный король: на 3 клетки в ряд прямо перед собой (вперёд-влево, прямо вперёд, вперёд-вправо) и на 1 клетку строго назад. Если в команде съели союзника, Спраут обязан съесть врага (если может). Когда съедают самого Спраута, он возрождает любую съеденную фигуру твоей команды на выбор!',
          startDesc: 'Занимает место одного слона (c1 или f1) — ради Спраута нужно пожертвовать одной Шелли.',
          startCoords: [{ r: 7, c: 2 }],
          hint: 'Ставь Спраута на c1 или f1 (жертвуя одним слоном) и выводи во второй эшелон, чтобы он мог мстить за союзников и прикрывать центр.'
        },
        {
          id: 'w-n',
          color: 'w',
          type: 'n',
          name: 'Астро',
          role: 'Конь (Мультяшки)',
          sideLabel: 'Светлая сторона • Прыгающая фигура',
          movesDesc: 'Ходит буквой «Г» (на 2 клетки по прямой и 1 вбок). Единственная фигура, способная перепрыгивать через другие фигуры.',
          startDesc: 'В начале партии два Астро стоят на клетках b1 и g1 рядом с ладьями Ви.',
          startCoords: [{ r: 7, c: 1 }, { r: 7, c: 6 }],
          hint: 'Позиции b1 и g1 идеальны для старта: Астро может вступить в игру уже на первом ходу, перепрыгнув через ряд Поппи.'
        },
        {
          id: 'w-bobette',
          color: 'w',
          type: 'bobette',
          name: 'Бобетт',
          role: 'Особый Конь (Мультяшки)',
          sideLabel: 'Магазин • 50 Ихора (замена обоих коней)',
          shopPrice: TUNE_PRICES.bobette,
          shopShortDesc: 'Заменяет обоих коней (b1 и g1) и ходит по кругу: буквой «Г» + на 1 клетку по горизонтали и вертикали!',
          movesDesc: 'Стоит вместо обоих коней Астро на клетках b1 и g1. Ходит как конь буквой «Г», но дополнительно может сходить на 1 клетку по горизонтали и вертикали (вверх, вниз, влево и вправо) — движется словно по кругу вокруг себя.',
          startDesc: 'Заменяет обоих коней Астро на клетках b1 и g1.',
          startCoords: [{ r: 7, c: 1 }, { r: 7, c: 6 }],
          hint: 'Две Бобетт на b1 и g1 сочетают прыжки буквой «Г» и ближние ходы по горизонтали и вертикали — отличный контроль вокруг!'
        },
        {
          id: 'w-r',
          color: 'w',
          type: 'r',
          name: 'Ви',
          role: 'Ладья (Мультяшки)',
          sideLabel: 'Светлая сторона • Тяжёлая фигура',
          movesDesc: 'Ходит на любое количество свободных клеток по вертикали или горизонтали. Участвует в рокировке с Денди.',
          startDesc: 'В начале партии две Ви занимают угловые клетки a1 и h1. Одну из них можно заменить на Брашу, а обе — на Джинджер.',
          startCoords: [{ r: 7, c: 0 }, { r: 7, c: 7 }],
          hint: 'Угловые клетки a1 и h1 защищают фланги и позволяют сделать рокировку в нужный момент.'
        },
        {
          id: 'w-ginger',
          color: 'w',
          type: 'ginger',
          name: 'Джинджер',
          role: 'Особая Ладья (Мультяшки)',
          sideLabel: 'Магазин • 25 Ихора (вместо обеих ладей)',
          shopPrice: TUNE_PRICES.ginger,
          shopShortDesc: 'Стоит вместо обеих ладей (a1 и h1): ходит по вертикали и горизонтали как ладья + вокруг себя как король!',
          movesDesc: 'Стоит вместо обеих ладей на клетках a1 и h1. Ходит на любое количество свободных клеток по вертикали и горизонтали (как ладья), а также на 1 клетку в любом из 8 направлений вокруг себя (как король).',
          startDesc: 'Заменяет обе ладьи на клетках a1 и h1.',
          startCoords: [{ r: 7, c: 0 }, { r: 7, c: 7 }],
          hint: 'Две Джинджер на a1 и h1 сочетают дальний бой по прямым и шаг вокруг себя — мощнейшая пара фланговых фигур!'
        },
        {
          id: 'w-brusha',
          color: 'w',
          type: 'brusha',
          name: 'Браша',
          role: 'Особая Ладья (Мультяшки)',
          sideLabel: 'Магазин • 20 Ихора (замена 1 ладьи)',
          shopPrice: TUNE_PRICES.brusha,
          shopShortDesc: 'Ходит на 2 клетки вперёд и на 1 вправо/влево. Замазывает клетку фиолетовой краской!',
          movesDesc: 'Ставится вместо одной из ладей (a1 или h1). Ходит на 2 клетки вперёд (шаг на 1 или 2 клетки вперёд) и на 1 клетку вправо и влево от себя (в этих же направлениях может бить врага). Когда Браша съедает врага, клетка замазывается фиолетовой краской: если противник наступит на неё, он теряет 1 ход (мультяшки ходят дважды)!',
          startDesc: 'Заменяет одну из ладей Ви на угловой клетке a1 или h1.',
          startCoords: [{ r: 7, c: 0 }],
          hint: 'Поставь Брашу на a1 или h1: быстро выведи её в центр по вертикали, чтобы закрасить ключевые клетки фиолетовой краской!'
        },
        {
          id: 'w-p',
          color: 'w',
          type: 'p',
          name: 'Поппи',
          role: 'Пешка (Мультяшки)',
          sideLabel: 'Светлая сторона • Передовой отряд',
          movesDesc: 'Ходит вперёд на 1 клетку (или на 2 клетки со стартовой линии), а бьёт на 1 клетку по диагонали вперёд. Дойдя до конца доски, превращается в любую фигуру.',
          startDesc: 'В начале партии восемь Поппи выстраиваются стеной по всей второй горизонтали (a2–h2).',
          startCoords: [0, 1, 2, 3, 4, 5, 6, 7].map((c) => ({ r: 6, c })),
          hint: 'Центральные слоты d2 и e2 первыми вступают в бой — туда лучше ставить самых активных пешек!'
        },
        {
          id: 'w-gigi',
          color: 'w',
          type: 'gigi',
          name: 'Гиги',
          role: 'Особая Пешка (Мультяшки)',
          sideLabel: 'Магазин • 30 Ихора (2 шт. по краям)',
          shopPrice: TUNE_PRICES.gigi,
          shopShortDesc: 'Ходит как пешка, но может на 1 клетку назад. Двое Гиги стоят вместо крайних Поппи (a2 и h2).',
          movesDesc: 'Стоят (их двое) вместо двух Поппи по самым бокам (a2 и h2). Ходят как пешка (на 1 клетку вперёд, с начала на 2, бьют по диагонали вперёд), но могут сходить и на 1 клетку назад. После того как съела три чужие фигуры, появляется окно «Вытащить фигуру?»: если «Да», на месте первой съеденной чужой фигуры появляется случайная фигура из команды (не король и не та, что сейчас не используется в инвентаре).',
          startDesc: 'Заменяют крайних Поппи на клетках a2 и h2.',
          startCoords: [{ r: 6, c: 0 }, { r: 6, c: 7 }],
          hint: 'Гиги может отступать на 1 клетку назад и вызывать подкрепление на месте своего первого взятия после 3 съеденных врагов!'
        },
        {
          id: 'w-boxten',
          color: 'w',
          type: 'boxten',
          name: 'Бокстен',
          role: 'Особая Пешка (Мультяшки)',
          sideLabel: 'Магазин • 15 Ихора (замена пешек)',
          shopPrice: TUNE_PRICES.boxten,
          shopShortDesc: 'Ходит на 1–2 клетки вперёд по диагонали. Превращается в конце доски (кроме Шелли)!',
          movesDesc: 'Ставится вместо одной пешки, половины пешек или всех пешек сразу. Ходит на 1 или 2 клетки по диагонали вперёд (вперёд-влево и вперёд-вправо, перепрыгивать через фигуры не может), а также бьёт по этим диагоналям. Дойдя до конца доски, превращается в ферзя, ладью или коня — но не в слона (Шелли)!',
          startDesc: 'Занимает слоты второй горизонтали (a2–h2): 1 пешку (e2), половину ряда (a2, c2, e2, g2) или весь ряд.',
          startCoords: [{ r: 6, c: 0 }, { r: 6, c: 2 }, { r: 6, c: 4 }, { r: 6, c: 6 }],
          hint: 'В инвентаре можно выбрать замену 1 пешки, половины пешек или всех 8 пешек на Бокстена — диагональный рывок на 2 клетки ломает оборону Твистедов!'
        },
        {
          id: 'b-k',
          color: 'b',
          type: 'k',
          name: 'Делайла',
          role: 'Король (Твистеды)',
          sideLabel: 'Тёмная сторона • Лидер Твистедов',
          movesDesc: 'Ходит на 1 клетку в любую сторону. Если Делайла получает мат, партия заканчивается.',
          startDesc: 'В начале партии стоит на клетке e8 в верхнем ряду.',
          startCoords: [{ r: 0, c: 4 }],
          hint: 'Стартовая клетка e8 симметрична Денди и даёт выбор между короткой и длинной рокировкой.'
        },
        {
          id: 'b-q',
          color: 'b',
          type: 'q',
          name: 'Десса',
          role: 'Ферзь (Твистеды)',
          sideLabel: 'Тёмная сторона • Самая опасная фигура',
          movesDesc: 'Ходит на любое число клеток по вертикали, горизонтали и диагоналям.',
          startDesc: 'В начале партии стоит на клетке d8 (коричневая клетка в центре верхнего ряда).',
          startCoords: [{ r: 0, c: 3 }],
          hint: 'Клетка d8 позволяет Дессе быстро выходить на атакующие диагонали.'
        },
        {
          id: 'b-b',
          color: 'b',
          type: 'b',
          name: 'Твистед Шелли',
          role: 'Слон (Твистеды)',
          sideLabel: 'Тёмная сторона • Диагональный охотник',
          movesDesc: 'Перемещается на любое расстояние по диагоналям своего цвета.',
          startDesc: 'В начале партии занимает клетки c8 и f8.',
          startCoords: [{ r: 0, c: 2 }, { r: 0, c: 5 }],
          hint: 'Клетки c8 и f8 контролируют обе главные диагонали доски.'
        },
        {
          id: 'b-n',
          color: 'b',
          type: 'n',
          name: 'Твистед Астро',
          role: 'Конь (Твистеды)',
          sideLabel: 'Тёмная сторона • Прыгающий кошмар',
          movesDesc: 'Прыгает буквой «Г» через любые фигуры на доске.',
          startDesc: 'В начале партии стоит на клетках b8 и g8.',
          startCoords: [{ r: 0, c: 1 }, { r: 0, c: 6 }],
          hint: 'Со стартовых клеток b8 и g8 Твистед Астро сразу угрожает центру.'
        },
        {
          id: 'b-r',
          color: 'b',
          type: 'r',
          name: 'Твистед Ви',
          role: 'Ладья (Твистеды)',
          sideLabel: 'Тёмная сторона • Башня ихора',
          movesDesc: 'Двигается по прямым линиям (вертикалям и горизонталям) на любое число свободных клеток.',
          startDesc: 'В начале партии занимает углы a8 и h8.',
          startCoords: [{ r: 0, c: 0 }, { r: 0, c: 7 }],
          hint: 'Углы a8 и h8 — классические опорные точки для ладей.'
        },
        {
          id: 'b-p',
          color: 'b',
          type: 'p',
          name: 'Диода',
          role: 'Пешка (Твистеды)',
          sideLabel: 'Тёмная сторона • Передовой строй',
          movesDesc: 'Идёт вниз на 1 клетку (или на 2 со стартовой 7-й линии), атакует по диагонали на 1 клетку.',
          startDesc: 'В начале партии восемь Диод стоят на седьмой горизонтали (a7–h7).',
          startCoords: [0, 1, 2, 3, 4, 5, 6, 7].map((c) => ({ r: 1, c })),
          hint: 'Клетки d7 и e7 — ключевые для захвата центра в дебюте.'
        },
        {
          id: 'b-lost-tisha',
          color: 'b',
          type: 'lostTisha',
          name: 'Потерянная Тиша',
          role: 'Особый Слон (Твистеды)',
          sideLabel: 'Магазин Твистедов • 20 Ихора',
          shopPrice: 20,
          movesDesc: 'Ходит ровно на 2 клетки по вертикали или горизонтали. Не ходит по диагонали и не может перепрыгивать через фигуры.',
          startDesc: 'Заменяет одного из слонов Твистедов на f8.',
          startCoords: [{ r: 0, c: 5 }],
          hint: 'Используй её для резких перемещений по открытым вертикалям и горизонталям.'
        },
        {
          id: 'b-faceless-shrimpo',
          color: 'b',
          type: 'facelessShrimpo',
          name: 'Безликий Шримпо',
          role: 'Особая пешка (Твистеды)',
          sideLabel: 'Магазин Твистедов • 15 Ихора',
          shopPrice: 15,
          movesDesc: 'Ходит на одну клетку вокруг себя в любом направлении, кроме назад (для Твистедов — вверх по доске).',
          startDesc: 'Заменяет две пешки Твистедов на c7 и g7 (зеркальные позиции C2 и G2 со стороны Мультяшек).',
          startCoords: [{ r: 1, c: 2 }, { r: 1, c: 6 }],
          hint: 'Не оставляй его без прикрытия: он силён в ближнем бою, но не умеет отступать.'
        },
        {
          id: 'b-long-shelly', color: 'b', type: 'longShelly', name: 'Длинная Шелли',
          role: 'Особая ладья (Твистеды)', sideLabel: 'Магазин Твистедов • 25 Ихора',
          shopPrice: 25, shopShortDesc: 'Заменяет обе ладьи. Ходит по вертикали на любое расстояние и прыгает через одну клетку влево/вправо на ту же или следующую по направлению сторону строку.',
          movesDesc: 'Ходит по вертикали на любое число клеток, пока путь свободен. Также прыгает на 2 клетки влево или вправо, на той же горизонтали либо на одну клетку вперёд. Прыжки не блокируются промежуточными фигурами.',
          startDesc: 'Заменяет обе ладьи Твистедов на a8 и h8.', startCoords: [{r:0,c:0},{r:0,c:7}],
          hint: 'Используй вертикальные линии для дальнего давления, а прыжки — чтобы обходить плотные построения.'
        },
        {
          id: 'b-twisted-pebble', color: 'b', type: 'twistedPebble', name: 'Твистед Пеббл',
          role: 'Особая ладья (Твистеды)', sideLabel: 'Магазин Твистедов • 30 Ихора',
          shopPrice: 30, shopShortDesc: 'Ходит как ладья и прыгает на 16 клеток внешнего кольца вокруг себя.',
          movesDesc: 'Ходит по вертикалям и горизонталям на любое расстояние, а также может прыгнуть на любую из 16 клеток внешнего кольца вокруг себя (периметр 5×5, на расстоянии двух клеток).',
          startDesc: 'Заменяет правую ладью Твистедов на h8. Левая ладья на a8 остаётся обычной. При включении Длинной Шелли она занимает обе ладьи, поэтому фигуры взаимоисключающие.',
          startCoords: [{r:0,c:7}], hint: 'Пеббл сочетает дальние прямые атаки с неожиданными прыжками на два поля.'
        },
      ];

      const GOURDY_LINES = [
        'БУ! Испугался? Хе-хе-хе! Добро пожаловать в нашу лавку!',
        'Ура, моя фигура очень крутая! Не забудь примерить её в Инвентаре (2)!',
        'Хе-хе, загляни в «3 Работа» — починишь машину ихора и получишь чёрные капельки!',
        'За победу над ботом мы даём ихор + бонус за серию побед (до 5 подряд — по +2 за победу)!'
      ];

      const BOBETTE_LINES = [
        'Счастливых праздников! Чем мы с Горди можем тебе помочь сегодня?',
        'Джинджер теперь в магазине за 25 Ихора — встаёт вместо обеих ладей и ходит и как ладья, и вокруг себя как король!',
        'Не забывай забирать ежедневные награды: 1-й день +3, 2-й день +5, 3-й день +6, а дальше по +5 Ихора!',
        'Если пропустить вход или наступит новая неделя, счётчик ежедневных наград сбросится!',
        'СНЕГ! ЛЁД! ПРАЗДНИК! Только осторожнее на доске — сегодня даже фигуры могут поскользнуться!',
        'Я украсила лавку гирляндами! Горди сказал, что это слишком блестит. Ха! Он просто завидует!',
        'С наступающим Новым годом! Пусть каждый ход будет удачным, а скольжение — только в нужную сторону!',
        'На катке главное — держать равновесие... Хотя, кажется, наши фигуры об этом не предупреждали!'
      ];

      const PURCHASE_DIALOGUES = {
        sprout: {
          gourdy: 'Ого, Спраут в команде! Береги его — если съедят союзника, он пойдёт мстить, а если съедят его, он кого-нибудь оживит!',
          bobette: 'Какой заботливый выбор! Не забудь в Инвентаре (кнопка 2) выбрать, какого слона заменить на Спраута!'
        },
        boxten: {
          gourdy: 'Хе-хе, Бокстен! Он скачет по диагоналям вперёд как заводная шкатулка!',
          bobette: 'Замечательно! В Инвентаре (кнопка 2) ты можешь заменить Бокстеном одну пешку, половину или сразу всех!'
        },
        brusha: {
          gourdy: 'Ууу, Браша устроит на доске фиолетовый беспорядок! Враги прилипнут к краске и пропустят ход!',
          bobette: 'Отличное пополнение! Загляни в Инвентарь (кнопка 2) и поставь Брашу вместо одной из ладей!'
        },
        ginger: {
          gourdy: 'Хе-хе, Джинджер! Встаёт вместо обеих ладей и бьёт по прямым и вокруг себя!',
          bobette: 'Как мило! В Инвентаре (кнопка 2) поставь Джинджер вместо обеих ладей — она ходит и по вертикалям/горизонталям, и вокруг себя как король!'
        },
        bessie: {
          gourdy: 'Ууу, Бесси! Она может съесть союзника и вернуть его обратно после победы над врагом!',
          bobette: 'Какая замечательная Бесси! В Инвентаре (кнопка 2) поставь её вместо ферзя Дайла!'
        },
        gigi: {
          gourdy: 'Хе-хе, двое Гиги по краям! После трёх взятий вытащим случайную фигуру из команды!',
          bobette: 'Две Гиги на флангах — это очень весело! Включи их в Инвентаре (кнопка 2) вместо крайних Поппи!'
        },
        gourdy: {
          gourdy: 'Ура, моя фигура очень крутая!',
          bobette: 'Горди так гордится своей фигурой! Загляни в Инвентарь (кнопка 2), чтобы поставить его вместо короля!'
        },
        bobette: {
          gourdy: 'Ого, Бобетт сама выходит на доску вместо обоих коней! Крутится как праздничный волчок!',
          bobette: 'Счастливых праздников! Я заменю обоих коней и буду ходить по кругу — и буквой «Г», и на 1 клетку по горизонтали и вертикали!'
        }
      };

      const shopState = {
        selectedInventoryId: 'w-k',
        testBoard: Array.from({ length: 8 }, () => Array(8).fill(null)),
        testTool: { kind: 'piece', color: 'w', type: 'n' },
        testSelectedSquare: null,
        testLegalMoves: []
      };

      const workState = {
        progress: 0,
        completed: false,
        valveAngle: 0,
        skillCheckActive: false,
        needlePos: 0,
        needleDir: 1,
        safeStart: 45,
        safeWidth: 26,
        goldStart: 55,
        goldWidth: 7,
        rafId: null,
        lastFrameTime: 0
      };

      const topEconomyBar = document.getElementById('top-economy-bar');
      const menuScreen = document.getElementById('menu-screen');
      const shopScreen = document.getElementById('shop-screen');
      const giftGameScreen = document.getElementById('gift-game-screen');
      const workScreen = document.getElementById('work-screen');
      const inventoryScreen = document.getElementById('inventory-screen');
      const encyclopediaScreen = document.getElementById('encyclopedia-screen');
      const testScreen = document.getElementById('test-screen');
      const gameScreen = document.getElementById('game-screen');
      const shopDialogueArea = document.getElementById('shop-dialogue-area');
      const shopCatalogPanel = document.getElementById('shop-catalog-panel');
      const shopNoticeBanner = document.getElementById('shop-notice-banner');
      const boardEl = document.getElementById('chessboard');
      const boardFxLayer = document.getElementById('board-fx-layer');
      const modeBadgeEl = document.getElementById('mode-badge');
      const turnIndicatorEl = document.getElementById('turn-indicator');
      const statusBannerEl = document.getElementById('status-banner');
      const capturedByWhiteEl = document.getElementById('captured-by-white');
      const capturedByBlackEl = document.getElementById('captured-by-black');
      const elevatorOverlay = document.getElementById('elevator-overlay');
      const elevatorDoor = document.getElementById('elevator-door');
      const difficultyModal = document.getElementById('difficulty-modal');
      const gigiModal = document.getElementById('gigi-modal');
      const gigiModalDesc = document.getElementById('gigi-modal-desc');
      const promotionModal = document.getElementById('promotion-modal');
      const promotionModalTitle = document.getElementById('promotion-modal-title');
      const promotionChoicesEl = document.getElementById('promotion-choices');
      const reviveModal = document.getElementById('revive-modal');
      const reviveChoicesEl = document.getElementById('revive-choices');
      const matchResultModal = document.getElementById('match-result-modal');
      const dailyModal = document.getElementById('daily-modal');

      function showScreen(target) {
        if (target !== workScreen) {
          stopSkillCheckLoop(true);
        }

        // Скрываем верхний счётчик Ихора и наград во время партии, чтобы не мешал и не двигал доску
        if (topEconomyBar) {
          if (target === gameScreen || target === giftGameScreen) {
            topEconomyBar.classList.add('hidden');
          } else {
            topEconomyBar.classList.remove('hidden');
          }
        }

        [menuScreen, shopScreen, giftGameScreen, workScreen, inventoryScreen, encyclopediaScreen, testScreen, gameScreen].forEach((el) => {
          if (el === target) {
            el.classList.remove('hidden');
          } else {
            el.classList.add('hidden');
          }
        });
      }

      function triggerShopDialogue(gourdyText, bobetteText, silent = false) {
        shopDialogueArea.innerHTML = '';

        if (!silent) {
          if (bobetteText && !gourdyText) {
            SoundFX.talk('bobette');
          } else if (gourdyText && !bobetteText) {
            SoundFX.talk('gourdy');
          } else if (bobetteText && gourdyText) {
            SoundFX.talk('bobette');
            setTimeout(() => SoundFX.talk('gourdy'), 190);
          }
        }

        if (bobetteText) {
          const bWrap = document.createElement('div');
          bWrap.className = 'speech-bubble-anim bubble-bobette flex-1 rounded-2xl px-4 py-2.5 text-left relative';
          bWrap.innerHTML = `
            <div class="flex items-center gap-1.5 mb-0.5">
              <span class="w-2.5 h-2.5 rounded-full bg-red-500"></span>
              <span class="font-display font-bold text-xs uppercase tracking-wide text-red-600">Бобетт</span>
            </div>
            <p class="text-xs sm:text-sm font-medium leading-snug">${bobetteText}</p>
          `;
          shopDialogueArea.appendChild(bWrap);
        }

        if (gourdyText) {
          const gWrap = document.createElement('div');
          gWrap.className = 'speech-bubble-anim bubble-gourdy flex-1 rounded-2xl px-4 py-2.5 text-left relative';
          gWrap.style.animationDelay = bobetteText ? '0.1s' : '0s';
          gWrap.innerHTML = `
            <div class="flex items-center gap-1.5 mb-0.5">
              <span class="w-2.5 h-2.5 rounded-full bg-orange-500"></span>
              <span class="font-display font-bold text-xs uppercase tracking-wide text-orange-600">Горди</span>
            </div>
            <p class="text-xs sm:text-sm font-medium leading-snug">${gourdyText}</p>
          `;
          shopDialogueArea.appendChild(gWrap);
        }
      }

      const DELAILA_LINES = [
        'Ой, здравствуй! Добро пожаловать. Осматривайся, только ничего не урони, ладно?',
        'Я Делайла. Если ищешь что-то особенное, возможно, однажды оно появится у нас на полках.',
        'Десса, пожалуйста, не сиди на самом краю… Ох. Она опять меня не слушает.',
        'У нас пока тихий день. Можешь просто поболтать — я не против!'
      ];
      const DESSA_LINES = [
        'ПИИП! *довольно мигает экраном*',
        '*Десса свешивает ножки с полки и радостно машет руками.*',
        'БИ-БИП! *на экране появляется маленькое сердечко*',
        '*Десса наклоняет антенну, будто внимательно тебя слушает.*'
      ];
      function triggerDelailaDialogue(who = 'both') {
        const area = document.getElementById('shop-delaila-dialogue-area');
        area.innerHTML = '';
        const entries = [];
        if (who === 'both' || who === 'delaila') entries.push({name:'Делайла', color:'pink', text:DELAILA_LINES[Math.floor(Math.random()*DELAILA_LINES.length)]});
        if (who === 'both' || who === 'dessa') entries.push({name:'Десса', color:'violet', text:DESSA_LINES[Math.floor(Math.random()*DESSA_LINES.length)]});
        entries.forEach((entry, i) => {
          const bubble = document.createElement('div');
          bubble.className = 'speech-bubble-anim flex-1 rounded-2xl px-4 py-2.5 text-left relative border-2 ' + (entry.color === 'pink' ? 'bg-pink-100 text-[#3d1c2a] border-pink-300' : 'bg-violet-100 text-[#241a3d] border-violet-300');
          bubble.style.animationDelay = (i * 0.1) + 's';
          bubble.innerHTML = `<div class="font-display font-bold text-xs uppercase tracking-wide mb-0.5">${entry.name}</div><p class="text-xs sm:text-sm font-medium leading-snug">${entry.text}</p>`;
          area.appendChild(bubble);
        });
        SoundFX.talk(who === 'dessa' ? 'gourdy' : 'bobette');
      }

      // --- Ежедневные награды ---
      function openDailyModal() {
        syncDailyLoginState(Date.now());
        saveProgress();

        const grid = document.getElementById('daily-days-grid');
        grid.innerHTML = '';

        for (let i = 0; i < 7; i++) {
          const reward = getDailyRewardForIndex(i);
          const isCurrent = i === rosterState.dailyDayIndex;
          const isPast = i < rosterState.dailyDayIndex || (isCurrent && rosterState.dailyClaimedToday);

          const cell = document.createElement('div');
          cell.className = [
            'rounded-2xl p-2 border flex flex-col items-center justify-center',
            isCurrent && !rosterState.dailyClaimedToday
              ? 'bg-amber-400/25 border-amber-300 ring-2 ring-amber-400'
              : isPast
              ? 'bg-emerald-950/40 border-emerald-500/40 opacity-80'
              : 'bg-black/35 border-amber-400/20'
          ].join(' ');

          cell.innerHTML = `
            <span class="text-[10px] uppercase font-bold text-amber-200/75">День ${i + 1}</span>
            <span class="font-display font-bold text-base text-amber-300 mt-0.5">+${reward}</span>
            <span class="text-[10px] text-amber-100/70">${isPast ? '✓' : 'Ихора'}</span>
          `;
          grid.appendChild(cell);
        }

        const claimBtn = document.getElementById('btn-claim-daily');
        const statusEl = document.getElementById('daily-status-text');
        const nextReward = getDailyRewardForIndex(rosterState.dailyDayIndex);

        if (rosterState.dailyClaimedToday) {
          claimBtn.disabled = true;
          claimBtn.textContent = 'Уже получено сегодня';
          claimBtn.className =
            'dandy-btn flex-1 py-2.5 px-4 rounded-xl bg-zinc-700 text-zinc-400 font-display font-bold text-sm border border-zinc-600 cursor-not-allowed';
          statusEl.textContent = 'Возвращайся завтра за следующей наградой!';
          statusEl.className = 'text-xs font-semibold text-amber-200/80';
        } else {
          claimBtn.disabled = false;
          claimBtn.textContent = `Забрать +${nextReward} Ихора`;
          claimBtn.className =
            'dandy-btn flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-[#240e02] font-display font-bold text-sm border border-amber-100 cursor-pointer';
          statusEl.textContent = `Сегодня доступен День ${rosterState.dailyDayIndex + 1}: +${nextReward} Ихора!`;
          statusEl.className = 'text-xs font-semibold text-emerald-300';
        }

        dailyModal.classList.remove('hidden');
        dailyModal.classList.add('flex');
      }

      function closeDailyModal() {
        dailyModal.classList.add('hidden');
        dailyModal.classList.remove('flex');
      }

      // --- Работа: ремонт машины Ихора + скиллчек ---
      function updateMachineUI() {
        const clamped = Math.max(0, Math.min(100, Math.round(workState.progress)));
        const fillEl = document.getElementById('machine-ichor-fill');
        const pctEl = document.getElementById('machine-progress-percent');
        const lampEl = document.getElementById('machine-lamp');
        const lampTextEl = document.getElementById('machine-lamp-text');
        const nextBtn = document.getElementById('btn-next-machine');

        if (fillEl) fillEl.style.width = `${clamped}%`;
        if (pctEl) pctEl.textContent = `${clamped}%`;

        if (workState.completed) {
          if (lampEl) lampEl.className = 'w-3 h-3 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]';
          if (lampTextEl) {
            lampTextEl.textContent = 'Готово!';
            lampTextEl.className = 'text-xs font-bold text-emerald-300';
          }
          if (nextBtn) nextBtn.classList.remove('hidden');
        } else {
          if (lampEl) lampEl.className = 'w-3 h-3 rounded-full bg-red-500 shadow-[0_0_10px_#ef4444]';
          if (lampTextEl) {
            lampTextEl.textContent = 'В работе';
            lampTextEl.className = 'text-xs font-bold text-red-300';
          }
          if (nextBtn) nextBtn.classList.add('hidden');
        }
      }

      function stopSkillCheckLoop(hideZones = false) {
        if (workState.rafId) {
          cancelAnimationFrame(workState.rafId);
          workState.rafId = null;
        }
        workState.skillCheckActive = false;
        const needle = document.getElementById('skillcheck-needle');
        const safeZone = document.getElementById('skillcheck-safe-zone');
        const goldZone = document.getElementById('skillcheck-gold-zone');
        const hitBtn = document.getElementById('btn-hit-skillcheck');
        const hintEl = document.getElementById('skillcheck-hint');

        if (hideZones) {
          if (needle) needle.classList.add('hidden');
          if (safeZone) safeZone.classList.add('hidden');
          if (goldZone) goldZone.classList.add('hidden');
        }
        if (hitBtn) {
          hitBtn.disabled = true;
          hitBtn.className =
            'dandy-btn w-full py-2.5 px-4 rounded-xl bg-zinc-700 text-zinc-400 font-display font-bold text-base border border-zinc-600 cursor-not-allowed';
        }
        if (hintEl && hideZones) {
          hintEl.textContent = 'Появится во время вращения вентиля';
          hintEl.className = 'text-xs text-zinc-400';
        }
      }

      function startSkillCheck() {
        if (workState.skillCheckActive || workState.completed) return;
        workState.skillCheckActive = true;
        workState.needlePos = 0;
        workState.needleDir = 1;
        workState.lastFrameTime = performance.now();

        workState.safeStart = 32 + Math.floor(Math.random() * 34);
        workState.safeWidth = 24;
        workState.goldWidth = 7;
        workState.goldStart = workState.safeStart + Math.floor((workState.safeWidth - workState.goldWidth) / 2);

        const needle = document.getElementById('skillcheck-needle');
        const safeZone = document.getElementById('skillcheck-safe-zone');
        const goldZone = document.getElementById('skillcheck-gold-zone');
        const hitBtn = document.getElementById('btn-hit-skillcheck');
        const hintEl = document.getElementById('skillcheck-hint');

        if (safeZone) {
          safeZone.style.left = `${workState.safeStart}%`;
          safeZone.style.width = `${workState.safeWidth}%`;
          safeZone.classList.remove('hidden');
        }
        if (goldZone) {
          goldZone.style.left = `${workState.goldStart}%`;
          goldZone.style.width = `${workState.goldWidth}%`;
          goldZone.classList.remove('hidden');
        }
        if (needle) {
          needle.style.left = '0%';
          needle.classList.remove('hidden');
        }
        if (hitBtn) {
          hitBtn.disabled = false;
          hitBtn.className =
            'dandy-btn w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-[#240e02] font-display font-bold text-base border-2 border-amber-100 shadow cursor-pointer';
        }
        if (hintEl) {
          hintEl.textContent = 'СКИЛЛЧЕК! Попади в серую или золотую зону!';
          hintEl.className = 'text-xs font-bold text-amber-300 animate-pulse';
        }

        function tick(now) {
          if (!workState.skillCheckActive) return;
          const dt = Math.min(0.05, (now - workState.lastFrameTime) / 1000);
          workState.lastFrameTime = now;

          const speedPctPerSec = 78;
          workState.needlePos += workState.needleDir * speedPctPerSec * dt;

          if (workState.needlePos >= 100) {
            workState.needlePos = 100;
            workState.needleDir = -1;
          } else if (workState.needlePos <= 0) {
            workState.needlePos = 0;
            workState.needleDir = 1;
          }

          if (needle) {
            needle.style.left = `calc(${workState.needlePos.toFixed(1)}% - 3px)`;
          }
          workState.rafId = requestAnimationFrame(tick);
        }

        workState.rafId = requestAnimationFrame(tick);
      }

      function completeCurrentMachine() {
        if (workState.completed) return;
        workState.progress = 100;
        workState.completed = true;
        stopSkillCheckLoop(true);

        rosterState.ichor += 1;
        rosterState.machinesRepaired += 1;
        saveProgress();
        SoundFX.buy();
        updateMachineUI();

        const msgEl = document.getElementById('work-status-message');
        if (msgEl) {
          msgEl.textContent = 'Машина заполнена чёрным ихором! Ты получил +1 Ихор! Нажми «Следующая машина» для новой.';
        }
      }

      function attemptSkillCheckHit() {
        if (!workState.skillCheckActive || workState.completed) return;
        const pos = workState.needlePos;
        const inGold = pos >= workState.goldStart && pos <= workState.goldStart + workState.goldWidth;
        const inSafe = pos >= workState.safeStart && pos <= workState.safeStart + workState.safeWidth;

        stopSkillCheckLoop(true);

        const msgEl = document.getElementById('work-status-message');
        if (inGold) {
          workState.progress = Math.min(100, workState.progress + 28);
          SoundFX.buy();
          if (msgEl) msgEl.textContent = 'Идеальное попадание в золотую зону! +28% ихора!';
        } else if (inSafe) {
          workState.progress = Math.min(100, workState.progress + 18);
          SoundFX.move();
          if (msgEl) msgEl.textContent = 'Скиллчек пройден! +18% ихора в резервуар.';
        } else {
          workState.progress = Math.max(0, workState.progress - 12);
          SoundFX.fail();
          if (msgEl) msgEl.textContent = 'Промах по скиллчеку! Машина шумит и теряет 12% ихора.';
        }

        if (workState.progress >= 100) {
          completeCurrentMachine();
        } else {
          updateMachineUI();
        }
      }

      function resetMachineForNext() {
        stopSkillCheckLoop(true);
        workState.progress = 0;
        workState.completed = false;
        workState.valveAngle = 0;
        const wheel = document.getElementById('valve-wheel-svg');
        if (wheel) wheel.style.transform = 'rotate(0deg)';
        const msgEl = document.getElementById('work-status-message');
        if (msgEl) msgEl.textContent = 'Новая машина готова к ремонту! Крути вентиль и следи за скиллчеками.';
        updateMachineUI();
      }

      function handleTurnValve() {
        if (workState.completed) return;
        if (workState.skillCheckActive) {
          attemptSkillCheckHit();
          return;
        }

        workState.valveAngle += 45;
        const wheel = document.getElementById('valve-wheel-svg');
        if (wheel) wheel.style.transform = `rotate(${workState.valveAngle}deg)`;

        workState.progress = Math.min(100, workState.progress + 10);
        SoundFX.move();

        const msgEl = document.getElementById('work-status-message');
        if (msgEl) {
          msgEl.textContent = 'Вентиль крутится... чёрный ихор наполняет машину!';
        }

        if (workState.progress >= 100) {
          completeCurrentMachine();
          return;
        }

        updateMachineUI();

        if (Math.random() < 0.36) {
          startSkillCheck();
        }
      }

      // --- Магазин и инвентарь ---
      function setShopNotice(text, isError = false) {
        if (!shopNoticeBanner) return;
        if (!text) {
          shopNoticeBanner.classList.add('hidden');
          shopNoticeBanner.textContent = '';
          return;
        }
        shopNoticeBanner.textContent = text;
        shopNoticeBanner.classList.remove('hidden');
        shopNoticeBanner.className = isError
          ? 'mb-3 rounded-xl px-3.5 py-2 text-xs font-semibold bg-rose-950/70 border border-rose-400/50 text-rose-200'
          : 'mb-3 rounded-xl px-3.5 py-2 text-xs font-semibold bg-emerald-950/70 border border-emerald-400/50 text-emerald-200';
      }

      function renderShopCatalog() {
        const grid = document.getElementById('shop-catalog-grid');
        if (!grid) return;
        grid.innerHTML = '';

        const shopKeys = ['sprout', 'bobette', 'gigi', 'gourdy', 'bessie', 'boxten', 'brusha', 'ginger'];
        shopKeys.forEach((key) => {
          const item = FIGURE_CATALOG.find((f) => f.type === key);
          if (!item) return;
          const owned = rosterState.unlocked[key];
          const price = TUNE_PRICES[key] ?? 0;
          const canAfford = rosterState.ichor >= price;

          const card = document.createElement('div');
          card.className =
            'rounded-2xl border-2 border-zinc-700 bg-gradient-to-b from-[#1e1917] to-[#13100f] p-3.5 flex flex-col items-center text-center justify-between gap-2.5 shadow-lg';

          card.innerHTML = `
            <div class="w-16 h-16 rounded-2xl bg-[#2c190d] border border-amber-400/40 flex items-center justify-center">
              ${getPieceSVG({ color: 'w', type: key, visualFaction: 'toons' }, 'w-14 h-14')}
            </div>
            <div>
              <div class="font-display font-bold text-base text-white">${item.name}</div>
              <div class="text-[11px] font-semibold text-amber-300 mb-1">${price} Ихора</div>
              <p class="text-[11px] text-zinc-300 leading-snug">${item.shopShortDesc}</p>
            </div>
            <button
              type="button"
              class="dandy-btn w-full py-2 px-3 rounded-xl font-display font-bold text-xs cursor-pointer ${
                owned
                  ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-400/50'
                  : canAfford
                  ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-[#240e02] border border-amber-200 shadow'
                  : 'bg-zinc-800 text-zinc-400 border border-zinc-700'
              }"
            >
              ${owned ? '✓ В инвентаре' : `Купить (${price} Ихора)`}
            </button>
          `;

          const btn = card.querySelector('button');
          btn.addEventListener('click', () => {
            if (!rosterState.unlocked[key]) {
              if (rosterState.ichor < price) {
                SoundFX.fail();
                setShopNotice(
                  `Не хватает Ихора для «${item.name}» (нужно ${price}, у тебя ${rosterState.ichor}). Заработай Ихор в боях с ботом, на Работе (3) или в Ежедневных наградах!`,
                  true
                );
                return;
              }

              rosterState.ichor -= price;
              rosterState.unlocked[key] = true;
              if (key === 'sprout' && rosterState.sproutSlot === 'none') rosterState.sproutSlot = 'c1';
              if (key === 'boxten' && rosterState.boxtenMode === 'none') rosterState.boxtenMode = 'half';
              if (key === 'brusha' && rosterState.brushaSlot === 'none') rosterState.brushaSlot = 'a1';
              if (key === 'ginger') rosterState.useGinger = true;
              if (key === 'bessie') rosterState.useBessie = true;
              if (key === 'gigi') rosterState.useGigi = true;
              if (key === 'gourdy') rosterState.useGourdy = true;
              if (key === 'bobette') rosterState.useBobette = true;
              if (key === 'lostTisha') rosterState.useLostTisha = true;
              if (key === 'facelessShrimpo') rosterState.useFacelessShrimpo = true;
              if (key === 'longShelly') { rosterState.useLongShelly = true; rosterState.useTwistedPebble = false; }
              if (key === 'twistedPebble') { rosterState.useTwistedPebble = true; rosterState.useLongShelly = false; }

              saveProgress();
              SoundFX.buy();
              setShopNotice(`Куплен «${item.name}» за ${price} Ихора! Фигура добавлена в Инвентарь.`, false);
              const lines = PURCHASE_DIALOGUES[key];
              if (lines) {
                triggerShopDialogue(lines.gourdy, lines.bobette, true);
              }
              renderShopCatalog();
            } else {
              shopState.selectedInventoryId = item.id;
              showScreen(inventoryScreen);
              renderInventory();
            }
          });

          grid.appendChild(card);
        });
      }

      function getEffectiveStartCoords(item) {
        if (item.type === 'lostTisha') return rosterState.unlocked.lostTisha && rosterState.useLostTisha ? [{ r: 0, c: 5 }] : [];
        if (item.type === 'facelessShrimpo') return rosterState.unlocked.facelessShrimpo && rosterState.useFacelessShrimpo ? [{ r: 1, c: 2 }, { r: 1, c: 6 }] : [];
        if (item.type === 'longShelly') return rosterState.unlocked.longShelly && rosterState.useLongShelly ? [{ r: 0, c: 0 }, { r: 0, c: 7 }] : [];
        if (item.type === 'twistedPebble') return rosterState.unlocked.twistedPebble && rosterState.useTwistedPebble ? [{ r: 0, c: 7 }] : [];
        if (item.type === 'r' && item.color === 'b') {
          if (rosterState.useLongShelly) return [];
          if (rosterState.useTwistedPebble) return [{ r: 0, c: 0 }];
          return [{ r: 0, c: 0 }, { r: 0, c: 7 }];
        }
        if (item.type === 'k') {
          return rosterState.useGourdy ? [] : [{ r: 7, c: 4 }];
        }
        if (item.type === 'gourdy') {
          return rosterState.useGourdy ? [{ r: 7, c: 4 }] : [];
        }
        if (item.type === 'n') {
          return rosterState.useBobette ? [] : [{ r: 7, c: 1 }, { r: 7, c: 6 }];
        }
        if (item.type === 'bobette') {
          return rosterState.useBobette ? [{ r: 7, c: 1 }, { r: 7, c: 6 }] : [];
        }
        if (item.type === 'q') {
          return rosterState.useBessie ? [] : [{ r: 7, c: 3 }];
        }
        if (item.type === 'bessie') {
          return rosterState.useBessie ? [{ r: 7, c: 3 }] : [];
        }
        if (item.type === 'sprout') {
          if (rosterState.sproutSlot === 'c1') return [{ r: 7, c: 2 }];
          if (rosterState.sproutSlot === 'f1') return [{ r: 7, c: 5 }];
          return [];
        }
        if (item.type === 'b') {
          const coords = [];
          if (rosterState.sproutSlot !== 'c1') coords.push({ r: 7, c: 2 });
          if (rosterState.sproutSlot !== 'f1') coords.push({ r: 7, c: 5 });
          return coords;
        }
        if (item.type === 'ginger') {
          return rosterState.useGinger ? [{ r: 7, c: 0 }, { r: 7, c: 7 }] : [];
        }
        if (item.type === 'brusha') {
          if (rosterState.useGinger) return [];
          if (rosterState.brushaSlot === 'a1') return [{ r: 7, c: 0 }];
          if (rosterState.brushaSlot === 'h1') return [{ r: 7, c: 7 }];
          return [];
        }
        if (item.type === 'r') {
          if (rosterState.useGinger) return [];
          const coords = [];
          if (rosterState.brushaSlot !== 'a1') coords.push({ r: 7, c: 0 });
          if (rosterState.brushaSlot !== 'h1') coords.push({ r: 7, c: 7 });
          return coords;
        }
        if (item.type === 'gigi') {
          return rosterState.useGigi ? [{ r: 6, c: 0 }, { r: 6, c: 7 }] : [];
        }
        if (item.type === 'boxten') {
          if (rosterState.boxtenMode === 'one') return [{ r: 6, c: 4 }];
          if (rosterState.boxtenMode === 'half') {
            return [{ r: 6, c: 0 }, { r: 6, c: 2 }, { r: 6, c: 4 }, { r: 6, c: 6 }];
          }
          if (rosterState.boxtenMode === 'all') {
            return [0, 1, 2, 3, 4, 5, 6, 7].map((c) => ({ r: 6, c }));
          }
          return [];
        }
        if (item.type === 'p') {
          const coords = [];
          for (let c = 0; c < 8; c++) {
            if (rosterState.useGigi && (c === 0 || c === 7)) continue;
            if (rosterState.boxtenMode === 'all') continue;
            if (rosterState.boxtenMode === 'half' && (c === 0 || c === 2 || c === 4 || c === 6)) continue;
            if (rosterState.boxtenMode === 'one' && c === 4) continue;
            coords.push({ r: 6, c });
          }
          return coords;
        }
        return item.startCoords;
      }

      function getMasteryProgress(type) {
        const definition = MASTERY_DEFS[type];
        if (!definition) return null;
        if (!rosterState.masteries[type] || typeof rosterState.masteries[type] !== 'object') {
          rosterState.masteries[type] = { claimed: false, equipped: false };
        }
        const progress = rosterState.masteries[type];
        definition.tasks.forEach((task) => {
          if (!Number.isFinite(progress[task.key])) progress[task.key] = 0;
          progress[task.key] = Math.max(0, Math.min(task.goal, Math.floor(progress[task.key])));
        });
        progress.claimed = progress.claimed === true;
        progress.equipped = progress.claimed && progress.equipped === true;
        return progress;
      }

      function recordMasteryProgress(type, key, amount = 1) {
        if (!MASTERY_DEFS[type]) return;
        const task = MASTERY_DEFS[type].tasks.find((entry) => entry.key === key);
        if (!task) return;
        const progress = getMasteryProgress(type);
        const before = progress[key];
        progress[key] = Math.min(task.goal, before + amount);
        if (progress[key] !== before) {
          saveProgress();
          const modal = document.getElementById('mastery-modal');
          if (modal && !modal.classList.contains('hidden') && masterySelectedType === type) renderMasteryModal();
        }
      }

      let masterySelectedType = null;

      function renderMasteryModal() {
        const type = masterySelectedType;
        const definition = MASTERY_DEFS[type];
        if (!definition) return;
        const progress = getMasteryProgress(type);
        const completed = definition.tasks.filter((task) => progress[task.key] >= task.goal).length;
        const allDone = completed === definition.tasks.length;
        const total = definition.tasks.length;
        const percent = Math.round((completed / total) * 100);
        document.getElementById('mastery-title').textContent = `✦ Мастерство: ${definition.name}`;
        document.getElementById('mastery-preview').innerHTML = getPieceSVG({ color: 'w', type }, 'w-14 h-14');
        document.getElementById('mastery-total').innerHTML = `<div class="font-display text-xl font-bold text-white">${completed}/${total}</div><div class="text-[10px] text-violet-200/60">заданий</div>`;
        document.getElementById('mastery-progress-fill').style.width = `${percent}%`;
        document.getElementById('mastery-quests').innerHTML = definition.tasks.map((task) => {
          const value = progress[task.key];
          const done = value >= task.goal;
          const taskPercent = Math.round((value / task.goal) * 100);
          return `<div class="rounded-xl border ${done ? 'border-emerald-400/35 bg-emerald-500/10' : 'border-violet-300/20 bg-black/25'} p-3">
            <div class="flex items-center justify-between gap-2 mb-2"><span class="text-xs sm:text-sm font-semibold ${done ? 'text-emerald-200' : 'text-violet-100'}">${done ? '✓ ' : '☆ '}${task.label}</span><span class="text-xs font-bold tabular-nums ${done ? 'text-emerald-300' : 'text-violet-200'}">${value}/${task.goal}</span></div>
            <div class="h-1.5 rounded-full bg-black/50 overflow-hidden"><div class="h-full ${done ? 'bg-emerald-400' : 'bg-violet-400'} transition-all" style="width:${taskPercent}%"></div></div>
          </div>`;
        }).join('');
        const rewardText = document.getElementById('mastery-reward-text');
        const claimBtn = document.getElementById('btn-claim-mastery');
        const toggleBtn = document.getElementById('btn-toggle-mastery-skin');
        claimBtn.classList.add('hidden');
        toggleBtn.classList.add('hidden');
        if (progress.claimed) {
          rewardText.textContent = 'Мастерство завершено! Чёрно-белая модель открыта.';
          toggleBtn.textContent = progress.equipped ? 'Использовать обычную модель' : 'Надеть чёрно-белую модель';
          toggleBtn.classList.remove('hidden');
        } else if (allDone) {
          rewardText.textContent = 'Все испытания пройдены! Забери свою винтажную награду.';
          claimBtn.classList.remove('hidden');
        } else {
          rewardText.textContent = 'Выполняй задания в обычных партиях против бота или друга. Прогресс сохраняется автоматически.';
        }
      }

      function openMasteryModal(type) {
        if (!MASTERY_DEFS[type]) return;
        masterySelectedType = type;
        renderMasteryModal();
        const modal = document.getElementById('mastery-modal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
      }

      function closeMasteryModal() {
        const modal = document.getElementById('mastery-modal');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }

      function renderInventory() {
        const whiteList = document.getElementById('inventory-white-list');
        const blackList = document.getElementById('inventory-black-list');
        whiteList.innerHTML = '';
        blackList.innerHTML = '';

        FIGURE_CATALOG.forEach((item) => {
          const isPurchasable = Object.prototype.hasOwnProperty.call(TUNE_PRICES, item.type);
          const isLocked = isPurchasable && !rosterState.unlocked[item.type];
          const isSelected = shopState.selectedInventoryId === item.id;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = [
            'relative p-2.5 rounded-2xl border-2 flex flex-col items-center gap-1.5 cursor-pointer transition',
            isSelected
              ? 'bg-amber-400/20 border-amber-400 shadow-[0_0_15px_rgba(250,204,21,0.3)] scale-[1.02]'
              : 'bg-[#231a14] hover:bg-[#2f2219] border-amber-400/20',
            isLocked ? 'opacity-65' : ''
          ].join(' ');

          btn.innerHTML = `
            ${isLocked ? `<span class="absolute top-1.5 right-1.5 text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-amber-300 border border-amber-400/30">${item.shopPrice}</span>` : ''}
            <div class="w-12 h-12 flex items-center justify-center">
              ${getPieceSVG({ color: item.color, type: item.type, visualFaction: item.color === 'w' ? 'toons' : 'twisteds' }, 'w-11 h-11')}
            </div>
            <span class="font-display font-bold text-xs text-amber-100 truncate max-w-full">${item.name}</span>
          `;

          btn.addEventListener('click', () => {
            shopState.selectedInventoryId = item.id;
            document.getElementById('inv-hint-text').classList.add('hidden');
            renderInventory();
          });

          if (item.color === 'w') {
            whiteList.appendChild(btn);
          } else {
            blackList.appendChild(btn);
          }
        });

        const active =
          FIGURE_CATALOG.find((f) => f.id === shopState.selectedInventoryId) || FIGURE_CATALOG[0];

        document.getElementById('inv-detail-icon').innerHTML = getPieceSVG(
          { color: active.color, type: active.type, visualFaction: active.color === 'w' ? 'toons' : 'twisteds' },
          'w-16 h-16'
        );
        document.getElementById('inv-detail-role').textContent = active.role;
        document.getElementById('inv-detail-name').textContent = active.name;
        document.getElementById('inv-detail-side').textContent = active.sideLabel;
        document.getElementById('inv-detail-moves').textContent = active.movesDesc;
        document.getElementById('inv-detail-start').textContent = active.startDesc;
        document.getElementById('inv-hint-text').textContent = `💡 Совет: ${active.hint}`;

        const equipControls = document.getElementById('inv-equip-controls');
        equipControls.innerHTML = '';

        const makeOptionBtn = (label, activeFlag, onClick) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = label;
          b.className = activeFlag
            ? 'px-3 py-1.5 rounded-xl bg-amber-400 text-[#240e02] font-bold text-xs cursor-pointer shadow'
            : 'px-3 py-1.5 rounded-xl bg-black/45 hover:bg-black/65 text-amber-100 border border-amber-400/30 text-xs font-semibold cursor-pointer';
          b.addEventListener('click', () => {
            SoundFX.move();
            onClick();
            saveProgress();
            renderInventory();
          });
          equipControls.appendChild(b);
        };

        if (active.type === 'lostTisha' || active.type === 'facelessShrimpo' || active.type === 'longShelly' || active.type === 'twistedPebble' || (active.type === 'r' && active.color === 'b')) {
          if (active.type === 'lostTisha' || active.type === 'facelessShrimpo') {
            if (!rosterState.unlocked[active.type]) { document.getElementById('inv-slot-status').textContent = `Сначала купи эту фигуру в магазине Твистедов за ${TUNE_PRICES[active.type]} Ихора.`; } else {
            const isTisha = active.type === 'lostTisha';
            const enabled = isTisha ? rosterState.useLostTisha : rosterState.useFacelessShrimpo;
            document.getElementById('inv-slot-status').textContent = isTisha
              ? `Слот слона Твистедов (f8): сейчас ${enabled ? 'Потерянная Тиша' : 'обычный слон'}.`
              : `Слоты c7 и g7: сейчас ${enabled ? 'два Безликих Шримпо' : 'обычные пешки'}.`;
            makeOptionBtn(isTisha ? 'Обычный слон' : 'Обычные пешки', !enabled, () => { if (isTisha) rosterState.useLostTisha = false; else rosterState.useFacelessShrimpo = false; });
            makeOptionBtn(isTisha ? 'Поставить Потерянную Тишу' : 'Поставить двух Безликих Шримпо', enabled, () => { if (isTisha) rosterState.useLostTisha = true; else rosterState.useFacelessShrimpo = true; });
            }
          } else {
            const shelly = active.type === 'longShelly';
            const pebble = active.type === 'twistedPebble';
            const enabled = shelly ? rosterState.useLongShelly : pebble ? rosterState.useTwistedPebble : (!rosterState.useLongShelly && !rosterState.useTwistedPebble);
            document.getElementById('inv-slot-status').textContent = `Слот ладей Твистедов (a8 и h8): ${rosterState.useLongShelly ? 'Длинная Шелли занимает обе ладьи' : rosterState.useTwistedPebble ? 'Пеббл на h8 и обычная ладья на a8' : 'две обычные ладьи'}. Длинная Шелли и Пеббл взаимоисключающие.`;
            if (!rosterState.unlocked.longShelly && !rosterState.unlocked.twistedPebble) { document.getElementById('inv-slot-status').textContent = 'Сначала купи Длинную Шелли или Твистед Пеббла в магазине Твистедов.'; }
            makeOptionBtn('Обычные ладьи', !rosterState.useLongShelly && !rosterState.useTwistedPebble, () => { rosterState.useLongShelly = false; rosterState.useTwistedPebble = false; });
            if (rosterState.unlocked.longShelly) makeOptionBtn('Длинная Шелли (обе ладьи)', rosterState.useLongShelly, () => { rosterState.useLongShelly = true; rosterState.useTwistedPebble = false; });
            if (rosterState.unlocked.twistedPebble) makeOptionBtn('Пеббл (h8)', rosterState.useTwistedPebble, () => { rosterState.useTwistedPebble = true; rosterState.useLongShelly = false; });
          }
        } else if (active.type === 'gourdy' || (active.type === 'k' && active.color === 'w')) {
          if (!rosterState.unlocked.gourdy) {
            document.getElementById('inv-slot-status').textContent =
              `Купи Горди за ${TUNE_PRICES.gourdy} Ихора в Магазине, чтобы поставить его вместо короля Денди!`;
          } else {
            document.getElementById('inv-slot-status').textContent =
              `Король команды (e1): сейчас ${rosterState.useGourdy ? 'Горди' : 'Денди'}.`;
            makeOptionBtn('Король: Денди', !rosterState.useGourdy, () => {
              rosterState.useGourdy = false;
            });
            makeOptionBtn('Король: Горди', rosterState.useGourdy, () => {
              rosterState.useGourdy = true;
            });
          }
        } else if (active.type === 'bobette' || (active.type === 'n' && active.color === 'w')) {
          if (!rosterState.unlocked.bobette) {
            document.getElementById('inv-slot-status').textContent =
              `Купи Бобетт за ${TUNE_PRICES.bobette} Ихора в Магазине, чтобы поставить её вместо обоих коней Астро (b1 и g1)!`;
          } else {
            document.getElementById('inv-slot-status').textContent =
              `Слот обоих коней (b1 и g1): сейчас ${rosterState.useBobette ? 'Бобетт' : 'Астро'}.`;
            makeOptionBtn('Кони: Астро', !rosterState.useBobette, () => {
              rosterState.useBobette = false;
            });
            makeOptionBtn('Вместо обоих коней: Бобетт', rosterState.useBobette, () => {
              rosterState.useBobette = true;
            });
          }
        } else if (active.type === 'bessie' || (active.type === 'q' && active.color === 'w')) {
          if (!rosterState.unlocked.bessie) {
            document.getElementById('inv-slot-status').textContent =
              `Купи Бесси за ${TUNE_PRICES.bessie} Ихора в Магазине, чтобы поставить её вместо ферзя Дайла!`;
          } else {
            document.getElementById('inv-slot-status').textContent =
              `Слот ферзя (d1): сейчас ${rosterState.useBessie ? 'Бесси' : 'Дайл'}.`;
            makeOptionBtn('Ферзь: Дайл', !rosterState.useBessie, () => {
              rosterState.useBessie = false;
            });
            makeOptionBtn('Ферзь: Бесси', rosterState.useBessie, () => {
              rosterState.useBessie = true;
            });
          }
        } else if (active.type === 'gigi') {
          if (!rosterState.unlocked.gigi) {
            document.getElementById('inv-slot-status').textContent =
              `Купи Гиги за ${TUNE_PRICES.gigi} Ихора в Магазине, чтобы поставить двоих Гиги вместо крайних Поппи (a2 и h2)!`;
          } else {
            document.getElementById('inv-slot-status').textContent =
              `Крайние пешки (a2 и h2): сейчас ${rosterState.useGigi ? 'двое Гиги' : 'две Поппи'}.`;
            makeOptionBtn('Поппи по краям', !rosterState.useGigi, () => {
              rosterState.useGigi = false;
            });
            makeOptionBtn('Двое Гиги (a2 и h2)', rosterState.useGigi, () => {
              rosterState.useGigi = true;
            });
          }
        } else if (active.type === 'sprout' || active.type === 'b') {
          if (!rosterState.unlocked.sprout) {
            document.getElementById('inv-slot-status').textContent =
              `Купи Спраута за ${TUNE_PRICES.sprout} Ихора в Магазине, чтобы заменить им одного из слонов (Шелли)!`;
          } else {
            document.getElementById('inv-slot-status').textContent =
              `Спраут занимает 1 место слона (жертвуем одной Шелли): сейчас ${
                rosterState.sproutSlot === 'none'
                  ? 'обе Шелли на доске'
                  : `Спраут стоит на ${rosterState.sproutSlot}`
              }.`;
            makeOptionBtn('Не брать Спраута', rosterState.sproutSlot === 'none', () => {
              rosterState.sproutSlot = 'none';
            });
            makeOptionBtn('Поставить на c1', rosterState.sproutSlot === 'c1', () => {
              rosterState.sproutSlot = 'c1';
            });
            makeOptionBtn('Поставить на f1', rosterState.sproutSlot === 'f1', () => {
              rosterState.sproutSlot = 'f1';
            });
          }
        } else if (active.type === 'boxten' || active.type === 'p') {
          if (!rosterState.unlocked.boxten) {
            document.getElementById('inv-slot-status').textContent =
              `Купи Бокстена за ${TUNE_PRICES.boxten} Ихора в Магазине, чтобы заменить им одну, половину или всех пешек (Поппи)!`;
          } else {
            const labels = {
              none: 'базовые пешки',
              one: '1 Бокстен (e2)',
              half: '4 Бокстена',
              all: 'все Бокстены'
            };
            document.getElementById('inv-slot-status').textContent =
              `Режим замены пешек: сейчас в строю ${labels[rosterState.boxtenMode]}.`;
            makeOptionBtn('Без замены пешек', rosterState.boxtenMode === 'none', () => {
              rosterState.boxtenMode = 'none';
            });
            makeOptionBtn('1 пешка (e2)', rosterState.boxtenMode === 'one', () => {
              rosterState.boxtenMode = 'one';
            });
            makeOptionBtn('Половина (4)', rosterState.boxtenMode === 'half', () => {
              rosterState.boxtenMode = 'half';
            });
            makeOptionBtn('Все пешки (8)', rosterState.boxtenMode === 'all', () => {
              rosterState.boxtenMode = 'all';
            });
          }
        } else if (active.type === 'ginger' || active.type === 'brusha' || active.type === 'r') {
          const canGinger = rosterState.unlocked.ginger;
          const canBrusha = rosterState.unlocked.brusha;

          if (!canGinger && !canBrusha) {
            document.getElementById('inv-slot-status').textContent =
              `Купи Джинджер (${TUNE_PRICES.ginger} Ихора — вместо обеих ладей) или Брашу (${TUNE_PRICES.brusha} Ихора — вместо одной ладьи) в Магазине!`;
          } else {
            document.getElementById('inv-slot-status').textContent = rosterState.useGinger
              ? 'Сейчас вместо обеих ладей (a1 и h1) стоит Джинджер.'
              : `Ладьи: сейчас ${
                  rosterState.brushaSlot === 'none'
                    ? 'обе Ви на доске'
                    : `Браша стоит на ${rosterState.brushaSlot}`
                }.`;

            makeOptionBtn('Обе Ви', !rosterState.useGinger && rosterState.brushaSlot === 'none', () => {
              rosterState.useGinger = false;
              rosterState.brushaSlot = 'none';
            });

            if (canGinger) {
              makeOptionBtn('Вместо обеих ладей: Джинджер', rosterState.useGinger, () => {
                rosterState.useGinger = true;
                rosterState.brushaSlot = 'none';
              });
            }

            if (canBrusha) {
              makeOptionBtn('Браша на a1', !rosterState.useGinger && rosterState.brushaSlot === 'a1', () => {
                rosterState.useGinger = false;
                rosterState.brushaSlot = 'a1';
              });
              makeOptionBtn('Браша на h1', !rosterState.useGinger && rosterState.brushaSlot === 'h1', () => {
                rosterState.useGinger = false;
                rosterState.brushaSlot = 'h1';
              });
            }
          }
        } else {
          document.getElementById('inv-slot-status').textContent =
            `Сейчас в основном составе занят слот «${active.role}» (${active.name}).`;
        }

        const masteryButton = document.getElementById('btn-open-mastery');
        const hasMastery = active.color === 'w' && active.type !== 'bessie' && Boolean(MASTERY_DEFS[active.type]);
        masteryButton.classList.toggle('hidden', !hasMastery);
        masteryButton.classList.toggle('flex', hasMastery);
        if (hasMastery) {
          const masteryProgress = getMasteryProgress(active.type);
          const masteryDone = MASTERY_DEFS[active.type].tasks.every((task) => masteryProgress[task.key] >= task.goal);
          masteryButton.title = masteryProgress.claimed ? 'Мастерство завершено' : masteryDone ? 'Награда готова!' : 'Мастерство фигуры';
          masteryButton.innerHTML = '★';
        }

        const effectiveCoords = getEffectiveStartCoords(active);
        const coordsToHighlight = effectiveCoords.length > 0 ? effectiveCoords : active.startCoords;

        const miniBoard = document.getElementById('inv-mini-board');
        miniBoard.innerHTML = '';
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const cell = document.createElement('div');
            const isLight = (r + c) % 2 === 0;
            const isStart = coordsToHighlight.some((pt) => pt.r === r && pt.c === c);
            cell.className = [
              'flex items-center justify-center',
              isLight ? 'tile-yellow' : 'tile-brown',
              isStart ? 'ring-2 ring-inset ring-sky-400 bg-sky-400/35' : ''
            ]
              .filter(Boolean)
              .join(' ');
            if (isStart) {
              cell.innerHTML = `<span class="w-2.5 h-2.5 rounded-full bg-sky-400 shadow"></span>`;
            }
            miniBoard.appendChild(cell);
          }
        }
      }

      function renderTestPalettes() {
        const whitePal = document.getElementById('test-palette-white');
        const blackPal = document.getElementById('test-palette-black');
        const eraserBtn = document.getElementById('btn-test-eraser');
        whitePal.innerHTML = '';
        blackPal.innerHTML = '';

        const isEraser = shopState.testTool && shopState.testTool.kind === 'erase';
        eraserBtn.className = isEraser
          ? 'px-3 py-1 rounded-xl border-2 border-red-400 bg-red-600 text-white text-xs font-bold cursor-pointer shadow'
          : 'px-3 py-1 rounded-xl border border-red-400/50 bg-red-950/50 text-red-200 text-xs font-bold cursor-pointer';

        FIGURE_CATALOG.forEach((item) => {
          const isSelected =
            shopState.testTool &&
            shopState.testTool.kind === 'piece' &&
            shopState.testTool.color === item.color &&
            shopState.testTool.type === item.type;

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.title = item.name;
          btn.className = [
            'aspect-square rounded-xl border flex items-center justify-center cursor-pointer transition',
            isSelected
              ? 'bg-sky-500/30 border-sky-400 ring-2 ring-sky-400 scale-105'
              : 'bg-[#261b15] hover:bg-[#35251c] border-amber-400/25'
          ].join(' ');
          btn.innerHTML = getPieceSVG({ color: item.color, type: item.type }, 'w-8 h-8');

          btn.addEventListener('click', () => {
            if (isSelected) {
              shopState.testTool = null;
              document.getElementById('test-status-banner').textContent =
                'Режим проверки ходов: нажми на любую фигуру на доске, чтобы увидеть её ходы!';
            } else {
              shopState.testTool = { kind: 'piece', color: item.color, type: item.type };
              shopState.testSelectedSquare = null;
              shopState.testLegalMoves = [];
              document.getElementById('test-status-banner').textContent =
                `Выбрана фигура «${item.name}»: нажми на любую клетку доски, чтобы поставить её!`;
            }
            renderTestPalettes();
            renderTestBoard();
          });

          if (item.color === 'w') {
            whitePal.appendChild(btn);
          } else {
            blackPal.appendChild(btn);
          }
        });
      }

      const TEST_MOVE_RULES = {
        bessieAteAllyOnce: false,
        bessiePendingReturnPiece: null
      };

      function renderTestBoard() {
        const testBoardEl = document.getElementById('test-chessboard');
        testBoardEl.innerHTML = '';

        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const isLightTile = (r + c) % 2 === 0;
            const piece = shopState.testBoard[r][c];
            const isSelected =
              shopState.testSelectedSquare &&
              shopState.testSelectedSquare.r === r &&
              shopState.testSelectedSquare.c === c;
            const legalMove = shopState.testLegalMoves.find((m) => m.r === r && m.c === c);

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = [
              'square-btn relative w-full h-full flex items-center justify-center cursor-pointer focus:outline-none',
              isLightTile ? 'tile-yellow' : 'tile-brown',
              isSelected ? 'highlight-selected' : ''
            ]
              .filter(Boolean)
              .join(' ');

            if (piece) {
              btn.innerHTML = getPieceSVG(piece);
            }

            if (legalMove) {
              const marker = document.createElement('span');
              if (legalMove.isAllyCapture) {
                marker.className =
                  'pointer-events-none absolute inset-1 rounded-full border-4 border-rose-400/90';
              } else if (piece) {
                marker.className =
                  'pointer-events-none absolute inset-1 rounded-full border-4 border-sky-400/90';
              } else {
                marker.className =
                  'pointer-events-none w-3.5 h-3.5 rounded-full bg-sky-400/90 shadow-[0_0_8px_rgba(56,189,248,0.9)]';
              }
              btn.appendChild(marker);
            }

            btn.addEventListener('click', () => {
              if (shopState.testTool && shopState.testTool.kind === 'erase') {
                shopState.testBoard[r][c] = null;
                shopState.testSelectedSquare = null;
                shopState.testLegalMoves = [];
                renderTestBoard();
                return;
              }

              if (shopState.testTool && shopState.testTool.kind === 'piece') {
                shopState.testBoard[r][c] = {
                  color: shopState.testTool.color,
                  type: shopState.testTool.type
                };
                SoundFX.move();
                shopState.testSelectedSquare = { r, c };
                shopState.testLegalMoves = getPseudoLegalMoves(
                  shopState.testBoard,
                  r,
                  c,
                  { wK: false, wQ: false, bK: false, bQ: false },
                  null,
                  TEST_MOVE_RULES
                );
                renderTestBoard();
                return;
              }

              if (shopState.testSelectedSquare) {
                const matched = shopState.testLegalMoves.find((m) => m.r === r && m.c === c);
                if (matched) {
                  const from = shopState.testSelectedSquare;
                  const hadTarget = Boolean(shopState.testBoard[r][c]);
                  shopState.testBoard[r][c] = shopState.testBoard[from.r][from.c];
                  shopState.testBoard[from.r][from.c] = null;
                  if (hadTarget) SoundFX.capture();
                  else SoundFX.move();
                  shopState.testSelectedSquare = { r, c };
                  shopState.testLegalMoves = getPseudoLegalMoves(
                    shopState.testBoard,
                    r,
                    c,
                    { wK: false, wQ: false, bK: false, bQ: false },
                    null,
                    TEST_MOVE_RULES
                  );
                  renderTestBoard();
                  return;
                }
              }

              if (piece) {
                shopState.testSelectedSquare = { r, c };
                shopState.testLegalMoves = getPseudoLegalMoves(
                  shopState.testBoard,
                  r,
                  c,
                  { wK: false, wQ: false, bK: false, bQ: false },
                  null,
                  TEST_MOVE_RULES
                );
                document.getElementById('test-status-banner').textContent =
                  `Показаны ходы фигуры (${shopState.testLegalMoves.length} доступно). Нажми на подсвеченную клетку, чтобы сходить!`;
              } else {
                shopState.testSelectedSquare = null;
                shopState.testLegalMoves = [];
              }
              renderTestBoard();
            });

            testBoardEl.appendChild(btn);
          }
        }
      }

      function createInitialBoard() {
        const backRank = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
        const board = Array.from({ length: 8 }, () => Array(8).fill(null));
        const allowToonUpgrades = state.playerFaction !== 'twisteds' || state.botUsePaidFigures;
        for (let c = 0; c < 8; c++) {
          board[0][c] = { color: 'b', type: backRank[c] };
          board[1][c] = { color: 'b', type: 'p' };
        }
        if (rosterState.unlocked.lostTisha && rosterState.useLostTisha) board[0][5] = { color: 'b', type: 'lostTisha' };
        if (rosterState.unlocked.facelessShrimpo && rosterState.useFacelessShrimpo) {
          board[1][2] = { color: 'b', type: 'facelessShrimpo' };
          board[1][6] = { color: 'b', type: 'facelessShrimpo' };
        }
        if (rosterState.unlocked.longShelly && rosterState.useLongShelly) {
          board[0][0] = { color: 'b', type: 'longShelly' };
          board[0][7] = { color: 'b', type: 'longShelly' };
        } else if (rosterState.unlocked.twistedPebble && rosterState.useTwistedPebble) {
          board[0][7] = { color: 'b', type: 'twistedPebble' };
        }
        for (let c = 0; c < 8; c++) {
          board[6][c] = { color: 'w', type: 'p' };
          board[7][c] = { color: 'w', type: backRank[c] };
        }

        if (allowToonUpgrades && rosterState.unlocked.gourdy && rosterState.useGourdy) {
          board[7][4] = { color: 'w', type: 'gourdy' };
        }

        if (allowToonUpgrades && rosterState.unlocked.bobette && rosterState.useBobette) {
          board[7][1] = { color: 'w', type: 'bobette' };
          board[7][6] = { color: 'w', type: 'bobette' };
        }

        if (allowToonUpgrades && rosterState.unlocked.bessie && rosterState.useBessie) {
          board[7][3] = { color: 'w', type: 'bessie' };
        }

        if (allowToonUpgrades && rosterState.unlocked.sprout) {
          if (rosterState.sproutSlot === 'c1') board[7][2] = { color: 'w', type: 'sprout' };
          if (rosterState.sproutSlot === 'f1') board[7][5] = { color: 'w', type: 'sprout' };
        }

        if (allowToonUpgrades && rosterState.unlocked.ginger && rosterState.useGinger) {
          board[7][0] = { color: 'w', type: 'ginger' };
          board[7][7] = { color: 'w', type: 'ginger' };
        } else if (allowToonUpgrades && rosterState.unlocked.brusha) {
          if (rosterState.brushaSlot === 'a1') board[7][0] = { color: 'w', type: 'brusha' };
          if (rosterState.brushaSlot === 'h1') board[7][7] = { color: 'w', type: 'brusha' };
        }

        if (allowToonUpgrades && rosterState.unlocked.boxten) {
          if (rosterState.boxtenMode === 'one') {
            board[6][4] = { color: 'w', type: 'boxten' };
          } else if (rosterState.boxtenMode === 'half') {
            [0, 2, 4, 6].forEach((c) => {
              board[6][c] = { color: 'w', type: 'boxten' };
            });
          } else if (rosterState.boxtenMode === 'all') {
            for (let c = 0; c < 8; c++) {
              board[6][c] = { color: 'w', type: 'boxten' };
            }
          }
        }

        if (allowToonUpgrades && rosterState.unlocked.gigi && rosterState.useGigi) {
          board[6][0] = { color: 'w', type: 'gigi' };
          board[6][7] = { color: 'w', type: 'gigi' };
        }

        // Nightmare army: a fixed myth roster, independent of shop ownership and inventory.
        // Standard chess movement is retained except for Shrimpo and Lost Tisha, whose
        // existing custom movement rules remain active.
        if (state.specialMode === 'nightmare') {
          board[0][0] = { color: 'b', type: 'longShelly', visualFaction: 'twisteds', nightmareVisual: 'longShelly' };
          board[0][1] = { color: 'b', type: 'n', visualFaction: 'twisteds', nightmareVisual: 'monarch' };
          board[0][2] = { color: 'b', type: 'b', visualFaction: 'twisteds', nightmareVisual: 'partyPebble' };
          board[0][3] = { color: 'b', type: 'q', visualFaction: 'twisteds', nightmareVisual: 'halfFaceSprout' };
          board[0][4] = { color: 'b', type: 'k', visualFaction: 'twisteds', nightmareVisual: 'facelessDandy' };
          board[0][5] = { color: 'b', type: 'b', visualFaction: 'twisteds', nightmareVisual: 'partyPebble' };
          board[0][6] = { color: 'b', type: 'n', visualFaction: 'twisteds', nightmareVisual: 'monarch' };
          board[0][7] = { color: 'b', type: 'longShelly', visualFaction: 'twisteds', nightmareVisual: 'longShelly' };

          for (let c = 0; c < 8; c++) {
            board[1][c] = { color: 'b', type: 'p', visualFaction: 'twisteds', nightmareVisual: 'lostGinger' };
          }
          // Special pawn-line slots remain Faceless Shrimpos and Lost Tisha; the other pawns use Lost Ginger.
          board[1][2] = { color: 'b', type: 'facelessShrimpo', visualFaction: 'twisteds', nightmareVisual: 'facelessShrimpo' };
          board[1][6] = { color: 'b', type: 'facelessShrimpo', visualFaction: 'twisteds', nightmareVisual: 'facelessShrimpo' };
          board[1][3] = { color: 'b', type: 'lostTisha', visualFaction: 'twisteds', nightmareVisual: 'lostTisha' };
        }

        return board;
      }

      function getPieceSVG(piece, extraClass = '') {
        const masteryProgress = piece && piece.color === 'w' ? getMasteryProgress(piece.type) : null;
        const monochromeClass = masteryProgress && masteryProgress.equipped ? 'mastery-monochrome' : '';
        const cls = `piece-svg ${monochromeClass} ${extraClass}`.trim();

        if (state.specialMode === 'nightmare' && piece.visualFaction === 'twisteds' && piece.nightmareVisual === 'longShelly') {
          return `<svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
            <path d="M47 43 C46 54 46 64 48 73 M47 53 C35 58 29 69 25 82 M49 55 C59 60 66 70 72 83 M47 70 C39 78 37 86 35 96 M50 70 C55 80 57 88 59 96" fill="none" stroke="#09090b" stroke-width="6" stroke-linecap="round"/>
            <path d="M28 17 L34 5 L72 5 L78 18 Z" fill="#34383d" stroke="#111318" stroke-width="3"/>
            <path d="M13 25 Q14 16 26 16 L79 16 Q84 16 88 22 L96 29 L87 43 Q83 48 75 48 L23 48 Q12 47 11 37 Z" fill="#f2d2b7" stroke="#171717" stroke-width="4"/>
          </svg>`;
        }
        if (state.specialMode === 'nightmare' && piece.visualFaction === 'twisteds' && piece.nightmareVisual === 'facelessShrimpo') {
          return `<svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
  <!-- Faceless Shrimpo: orange pointed head, blank white face, red shirt and long limbs -->
  <path d="M28 28 L18 6 Q17 2 22 4 L48 24 L76 3 Q81 0 82 7 L76 32 L65 42 L35 42Z" fill="#f58218" stroke="#171717" stroke-width="3.2" stroke-linejoin="round"/>
  <path d="M23 35 Q33 27 50 29 Q70 26 80 39 L77 60 Q63 69 36 63 Q22 57 23 35Z" fill="#fff" stroke="#171717" stroke-width="3.2"/>
  <path d="M29 39 Q50 34 74 40" fill="none" stroke="#f5f1ed" stroke-width="2" opacity=".8"/>
  <circle cx="35" cy="52" r="5.2" fill="#ffb5a4"/><circle cx="68" cy="51" r="5.2" fill="#ffb5a4"/>
  <path d="M38 64 L31 78 L42 82 L51 68 L60 82 L72 77 L65 63Z" fill="#b5210b" stroke="#171717" stroke-width="3" stroke-linejoin="round"/>
  <path d="M40 70 Q52 77 66 70" fill="none" stroke="#fff" stroke-width="4"/>
  <path d="M34 70 Q21 77 12 68 L7 57 Q4 51 9 49 Q14 48 18 56 L31 58 M67 69 Q79 77 87 65 L93 54 Q96 49 91 47 Q86 46 82 55 L70 59" fill="none" stroke="#f58218" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M43 80 L39 96 M62 80 L67 96" fill="none" stroke="#f3a18a" stroke-width="5.5" stroke-linecap="round"/>
  <path d="M31 96 Q38 100 45 96 M63 96 Q71 100 78 96" fill="none" stroke="#f58218" stroke-width="7" stroke-linecap="round"/>
</svg>`;
        }
        if (state.specialMode === 'nightmare' && piece.visualFaction === 'twisteds' && piece.nightmareVisual === 'lostTisha') {
          return `<svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
            <path d="M18 45 L12 13 L35 24 L50 12 L67 25 L88 17 L80 42 Q94 53 84 78 L66 86 L34 86 L15 75 Z" fill="#020203" stroke="#000" stroke-width="4"/>
            <path d="M38 79 L31 98 M65 79 L72 98" stroke="#050505" stroke-width="9" stroke-linecap="round"/>
            <circle cx="36" cy="50" r="7" fill="#fff"/><circle cx="66" cy="56" r="7" fill="#fff"/>
          </svg>`;
        }

        if (piece.type === 'longShelly') {
          // Длинная Шелли: вытянутая кремовая голова-цилиндр, маленький выступ справа,
          // тёмная верхняя деталь и тонкое почти чёрное тело с длинными ногами.
          return `<svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
            <path d="M47 43 C46 54 46 64 48 73" fill="none" stroke="#09090b" stroke-width="7" stroke-linecap="round"/>
            <path d="M47 53 C35 58 29 69 25 82 M49 55 C59 60 66 70 72 83" fill="none" stroke="#09090b" stroke-width="5.5" stroke-linecap="round"/>
            <path d="M47 70 C39 78 37 86 35 96 M50 70 C55 80 57 88 59 96" fill="none" stroke="#09090b" stroke-width="6" stroke-linecap="round"/>
            <path d="M30 96 L22 98 M59 96 L67 98 M25 82 L19 88 M72 83 L79 89" fill="none" stroke="#d4d4d8" stroke-width="3.5" stroke-linecap="round"/>
            <path d="M28 17 L34 5 L72 5 L78 18 Z" fill="#34383d" stroke="#111318" stroke-width="3" stroke-linejoin="round"/>
            <path d="M13 25 Q14 16 26 16 L79 16 Q84 16 88 22 L96 29 L87 43 Q83 48 75 48 L23 48 Q12 47 11 37 Z" fill="#f2d2b7" stroke="#171717" stroke-width="4" stroke-linejoin="round"/>
            <path d="M16 27 Q45 22 82 25" fill="none" stroke="#fff0dc" stroke-width="3" stroke-linecap="round" opacity=".8"/>
            <path d="M17 40 Q49 45 83 40" fill="none" stroke="#c99e86" stroke-width="2.5" stroke-linecap="round" opacity=".85"/>
            <path d="M87 23 L96 29 L87 43" fill="#e9b99b" stroke="#171717" stroke-width="2.5" stroke-linejoin="round"/>
            <path d="M43 49 L55 49" stroke="#d4d4d8" stroke-width="3" stroke-linecap="round"/>
          </svg>`;
        }
        if (piece.type === 'twistedPebble') {
          return `<svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
            <path d="M42 60 Q30 72 28 91 M58 60 Q68 72 72 91 M34 58 Q20 66 13 83 M66 55 Q83 63 89 78" fill="none" stroke="#18181b" stroke-width="8" stroke-linecap="round"/>
            <path d="M13 83 l-5 8 15 -2 M72 91 l-8 6 18 0 M89 78 l-2 12 9 -5" fill="#d4d4d8" stroke="#52525b" stroke-width="2"/>
            <path d="M23 33 Q24 17 47 20 Q73 14 82 34 L77 59 Q57 73 28 59 Z" fill="#a1a1aa" stroke="#27272a" stroke-width="4"/>
            <path d="M29 30 L18 9 L36 21 M59 23 L72 5 L77 26" fill="#e4e4e7" stroke="#71717a" stroke-width="3" stroke-linejoin="round"/>
            <ellipse cx="39" cy="42" rx="10" ry="12" fill="#f43f5e"/><ellipse cx="65" cy="42" rx="10" ry="12" fill="#f43f5e"/><circle cx="40" cy="42" r="5" fill="#09090b"/><circle cx="65" cy="42" r="5" fill="#09090b"/><circle cx="41" cy="42" r="2" fill="#ef4444"/><circle cx="66" cy="42" r="2" fill="#ef4444"/>
            <path d="M36 55 Q51 76 72 55 L68 69 Q50 84 34 68 Z" fill="#18181b" stroke="#71717a" stroke-width="2"/><path d="M39 59 L44 69 L49 62 L54 71 L60 61 L65 67" fill="#fafafa" stroke="#d4d4d8" stroke-width="2"/>
            <path d="M67 22 Q83 8 78 3 Q94 1 94 18 L84 31" fill="none" stroke="#18181b" stroke-width="6" stroke-linecap="round"/><path d="M77 3 L89 0 L97 15 L84 23 Z" fill="#d4d4d8" stroke="#71717a" stroke-width="3"/>
          </svg>`;
        }
        if (piece.type === 'lostTisha') {
          return `<svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
            <path d="M18 45 L12 13 L35 24 L50 12 L67 25 L88 17 L80 42 Q94 53 84 78 L66 86 L34 86 L15 75 Z" fill="#09090b" stroke="#020202" stroke-width="4" stroke-linejoin="round"/>
            <path d="M38 79 L31 98 M65 79 L72 98" stroke="#09090b" stroke-width="9" stroke-linecap="round"/>
            <circle cx="36" cy="50" r="7" fill="#f8fafc" stroke="#777" stroke-width="2"/><circle cx="66" cy="56" r="7" fill="#f8fafc" stroke="#777" stroke-width="2"/>
          </svg>`;
        }
        if (piece.type === 'facelessShrimpo') {
          return `<svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
            <path d="M47 29 Q20 9 23 5 Q42 4 54 24 Q67 -2 79 5 Q90 25 70 35" fill="#f97316" stroke="#18181b" stroke-width="3" stroke-linejoin="round"/>
            <path d="M20 42 Q45 23 77 40 L82 72 Q52 84 24 70 Z" fill="#fff7ed" stroke="#18181b" stroke-width="3"/>
            <path d="M30 66 L16 75 L7 66 M72 66 L87 77 L94 67" fill="none" stroke="#f97316" stroke-width="9" stroke-linecap="round"/>
            <path d="M39 76 L34 96 M64 76 L69 96" stroke="#f97316" stroke-width="7" stroke-linecap="round"/>
            <circle cx="36" cy="52" r="5" fill="#ffb4a2"/><circle cx="65" cy="52" r="5" fill="#ffb4a2"/>
          </svg>`;
        }

        // Внешний вид определяется фракцией, а не техническим цветом клетки.
        // В партии за Твистедов игроковые фигуры имеют цвет 'w' после разворота доски,
        // но должны сохранять Твистед-спрайты; Мультяшки при этом остаются мультяшками.
        const isToonVisual = piece.visualFaction
          ? piece.visualFaction === 'toons'
          : (state.playerFaction === 'twisteds'
            ? piece.color === 'b'
            : piece.color === 'w');

        if (state.specialMode === 'nightmare' && !isToonVisual && piece.nightmareVisual === 'lostGinger') {
          return `<svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
  <!-- Lost Ginger: dark monochrome lost figure, oversized gray head covering the eyes -->
  <path d="M38 59 Q28 66 26 82 L33 85 L43 70 L48 87 L55 70 L66 84 L73 79 Q69 65 61 58Z" fill="#171719" stroke="#09090b" stroke-width="3"/>
  <path d="M38 63 L30 78 L26 91 L34 95 L44 76 M61 63 L69 79 L74 92 L66 96 L56 76" fill="none" stroke="#171719" stroke-width="6" stroke-linecap="round"/>
  <path d="M39 82 L36 96 M61 82 L65 96" stroke="#aeb0b2" stroke-width="5" stroke-linecap="round"/>
  <path d="M31 91 L43 93 M61 93 L73 91" stroke="#242528" stroke-width="4" stroke-linecap="round"/>
  <path d="M24 22 Q29 8 48 8 Q67 7 76 22 L83 43 Q84 57 69 62 L31 62 Q16 57 18 42Z" fill="#777a7e" stroke="#252629" stroke-width="3.5" stroke-linejoin="round"/>
  <path d="M34 14 Q40 3 52 7 Q63 10 64 24 L61 40 L37 40Z" fill="#aeb0b2" stroke="#55585d" stroke-width="2.5"/>
  <path d="M21 25 Q27 13 37 12 L31 39 L18 47 Q14 37 21 25Z" fill="#8c8f93" stroke="#4a4c50" stroke-width="2.5"/>
  <path d="M62 13 Q75 17 80 31 L78 48 L65 40Z" fill="#55585d" stroke="#303237" stroke-width="2.5"/>
  <path d="M17 42 Q47 37 82 43 L80 60 Q53 68 22 60Z" fill="#4a4c51" stroke="#202125" stroke-width="3.5"/>
  <path d="M20 46 Q48 42 79 47" fill="none" stroke="#aeb0b2" stroke-width="2" opacity=".55"/>
  <ellipse cx="25" cy="43" rx="2.8" ry="3.8" fill="#090a0d"/><circle cx="25.5" cy="42" r="1.1" fill="#c9cacc"/>
  <path d="M29 61 Q49 67 70 61 L67 73 L32 74Z" fill="#101114"/>
  <path d="M43 78 Q49 74 55 78" fill="none" stroke="#bfc0c1" stroke-width="3" stroke-linecap="round"/>
  <path d="M24 59 L18 70 L26 74 L34 64 M70 63 L78 72 L71 78 L63 67" fill="#d2d3d4" stroke="#34363a" stroke-width="2.5" stroke-linejoin="round"/>
</svg>`;
        }

        // These replacement models are exclusive to the Nightmare mode and to the Twisted faction.
        if (state.specialMode === 'nightmare' && !isToonVisual && piece.nightmareVisual === 'facelessDandy') {
          return `<svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
            <path d="M50 24 C39 8 22 13 27 29 C15 24 7 37 20 47 C7 57 16 72 31 66 C31 83 48 88 55 73 C67 87 84 78 77 63 C94 60 94 43 78 39 C85 23 68 13 58 27 Z" fill="#020203" stroke="#000" stroke-width="4" stroke-linejoin="round"/>
            <path d="M50 29 C38 17 26 25 31 39 C20 36 17 49 29 55 C22 66 35 75 45 64 C52 78 68 72 67 59 C82 57 82 43 69 39 C72 26 58 21 50 33 Z" fill="#050506"/>
            <ellipse cx="39" cy="47" rx="4.8" ry="6.8" fill="#fff"/>
            <ellipse cx="62" cy="47" rx="4.8" ry="6.8" fill="#fff"/>
            <path d="M35 69 Q50 77 65 69 L69 94 L31 94 Z" fill="#020203" stroke="#000" stroke-width="3"/>
          </svg>`;
        }
        if (state.specialMode === 'nightmare' && !isToonVisual && piece.nightmareVisual === 'halfFaceSprout') {
          return `<svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
  <!-- Stalker Sprout is the ordinary Sprout model with the right half of its face torn away. -->
  <path d="M30 24 C24 10 38 6 45 16 C48 6 58 6 60 16 C68 8 80 14 72 26 Z" fill="#86efac" stroke="#18181b" stroke-width="2.8" stroke-linejoin="round"/>
  <path d="M32 24 Q42 32 50 24 Q58 32 68 24 Q50 18 32 24Z" fill="#86efac" stroke="#18181b" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M26 30 C26 18 73 18 74 30 C76 43 69 53 60 59 L51 63 L39 61 C29 56 24 45 26 30Z" fill="#e11d48" stroke="#18181b" stroke-width="3"/>
  <!-- intact left eye -->
  <ellipse cx="40" cy="41" rx="7.5" ry="9.5" fill="#fff" stroke="#18181b" stroke-width="2.6"/>
  <ellipse cx="41" cy="41" rx="4.5" ry="6" fill="#18181b"/>
  <path d="M47 54 Q42 58 37 54" fill="none" stroke="#18181b" stroke-width="2.4" stroke-linecap="round"/>
  <!-- torn-away right side, ragged cut edge and dark cavity -->
  <path d="M53 25 L65 30 L59 37 L68 43 L59 49 L66 56 L54 64 L51 56 L53 48 L50 41Z" fill="#09090b" stroke="#18181b" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M54 31 L63 36 L56 42 L64 47 L55 53" fill="none" stroke="#454545" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M36 68 L24 84 L35 88 L43 72 Z" fill="#fbcfe8" stroke="#18181b" stroke-width="2.4" stroke-linejoin="round"/>
  <rect x="36" y="68" width="28" height="24" rx="10" fill="#fb7185" stroke="#18181b" stroke-width="2.8"/>
  <path d="M38 74 Q50 80 62 74" fill="none" stroke="#fce7f3" stroke-width="2.2" opacity=".8"/>
</svg>`;
        }
        if (state.specialMode === 'nightmare' && !isToonVisual && piece.nightmareVisual === 'monarch') {
          return `<svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
  <!-- Monarch: pale round head, enormous shadowed eyes, teal body and long legs -->
  <path d="M36 58 Q27 67 28 82 L35 84 L42 68 L48 86 L54 68 L62 84 L70 81 Q70 65 61 57Z" fill="#d9d4cf" stroke="#171719" stroke-width="2.5"/>
  <path d="M38 57 L30 70 L22 75 L27 82 L42 72 M62 57 L72 70 L79 75 L73 82 L59 71" fill="#eee9e2" stroke="#19191b" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M40 54 L35 70 Q50 77 65 69 L60 53Z" fill="#087f83" stroke="#123c43" stroke-width="3"/>
  <path d="M39 54 L50 65 L62 54 L58 48 L43 48Z" fill="#9a477d" stroke="#412b50" stroke-width="2.5"/>
  <path d="M17 34 Q14 23 25 20 Q34 19 39 31 L38 49 Q30 58 21 51Z" fill="#e9e3dd" stroke="#171719" stroke-width="3"/>
  <path d="M62 30 Q70 17 81 24 Q89 31 82 48 Q76 58 66 51Z" fill="#e9e3dd" stroke="#171719" stroke-width="3"/>
  <path d="M24 28 Q27 8 48 7 Q69 6 77 26 Q83 43 70 54 Q57 64 37 55 Q20 49 24 28Z" fill="#cbd7ce" stroke="#202023" stroke-width="3.5"/>
  <path d="M27 27 Q34 11 49 13 Q60 15 62 28 Q61 41 49 47 Q35 50 27 39Z" fill="#101016"/>
  <path d="M55 27 Q65 11 76 24 Q82 36 70 48 Q58 52 54 41Z" fill="#101016"/>
  <ellipse cx="39" cy="32" rx="8" ry="12" fill="#030408"/><ellipse cx="66" cy="32" rx="8" ry="12" fill="#030408"/>
  <circle cx="37" cy="28" r="2" fill="#172d37" opacity=".7"/><circle cx="64" cy="28" r="2" fill="#172d37" opacity=".7"/>
  <path d="M42 54 Q50 59 58 53" fill="none" stroke="#4b293f" stroke-width="3" stroke-linecap="round"/>
  <path d="M40 70 Q36 82 34 96 M61 70 Q65 82 69 96" fill="none" stroke="#17191d" stroke-width="6" stroke-linecap="round"/>
  <path d="M31 96 L42 96 M65 96 L76 96" stroke="#252529" stroke-width="4" stroke-linecap="round"/>
</svg>`;
        }
        if (state.specialMode === 'nightmare' && !isToonVisual && piece.nightmareVisual === 'longToodles') {
          return `<svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true"><image href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAYAAADDPmHLAAAjVklEQVR42u19eXRc13nf77v3vvdmwY4BARDczZ2yKIm2bG0GtXmJlyw16MhpYjtp3NRO6qTpSU6d00LIOXVOEzdp/7AbO23sP9z4BGja1LGjnKS2BcfZnFISJZHiToIb9gFmwbzt3vv1j/dmAFJUJKWyjKHmO2cEcDY9vG//fcsFWtSiFrWoRS1qUYta1KIWtahFbyCi1i14EYmRkZEX3ZeJiQkGYFu3p7mF/SUFfmRkRDLzP6gQIyMjsmUBmkybh4eHxYYNG3hiYsLUnxweHlYAMDk5ySMjIxgfH7dExABQKAzt6t+84RBZvFtIYdmyMpb/Pvar//PMmTNXR0dHxdjYGG4Va0C3oECL4eFhOnz4sB0bG7M3vOYCCG/2wTftOfCu/g19n3Jc52FBwtVxDBDBGgNjLbTWyyu12m+98Nwzn6kL160gBHSLMZ/XPtHd3X1gx9Yd9ziOepfrebvAtiMKozlt7fdKlUpxebny54VCb9/mzZt/qaOrc9gyo1qpwPd9GwaBZWthrIW1loSUUiqBldrK+MWzZz9Vq9VmbgUhuCUEYGRkRNZN/MatW+/Z1D94ez6TeZ9S6t3ZbFYxgDiOYa2FFAIggrEG5WoNjuOiq7MTKysrDIJVUokgDMj3fTAzjLEAGMzMbLVxM54qlUrHTp88+Q4A5ZsJXksAXkcaHh5Wk5OTGkDhgXcc/mqh0POI0RqCJBgMy2yMMdBak7UmYao2VhsNY1jGseY4ilgQSaEk2ts74HkuyuUyjDawzDAm+VwiCDZWjusszC98feriuQ8NDw9Hk5OTplmFoJkFgJgZRMR79uy5d9/+/b+fz+f3LBYXOPAD29PTi3xbu7DWUhxFMFojjALEOobWGjrWiKIYWhuAGWwtYmNgrUVbWxtc10UQRLDWJu9JrACYGdbY2HEdp7y09Ntnz5/55TVC2HxRcjNe9OjoqADARESPPvqex9/y1rf9n3w+v2dubsZEYUg7d+6UQ5s2yYznkZISnufBy2SQyeTgOh6UdKGUA8dRkFKChICQEkopAECpXIK1Fp7rgYggpWjoCzPDslVxHOuOzo5P7t6x+6GU+bIlAK8T88fGxmxbW1vfh3/iI3+2/8D+Ucdxs0EQWGut3LJlC3p7ewBmeJ6HTCYDx1FQSsFxXCjpQggFISSkEHCkhCMlhBAgQXBdFwSC7/twXCd5nqjxEwCEEGQtC2utl23LfmXz5s0bmdk24/1stgumsbExu21gYOuHPvThbw8MDDy6uLCgwyBkY4wY3DiE3bv3ApQwy1EqfThQUkHQqqYLIqj0d6USSyCQMpsEwiAEM8N1XQgSkEJASQEhBAQRBEForY0QYrCjveOrRMSjo6NN51abSQBodHSU8vl8/7t/+Ee+2VcoHFhaWNBgKLAlaxl79+yDEBKu4yHrZeFIBUUCihJNV5LgSIISgFQKEAokJUg6ENKBIAliAUkSJjaAtfAcF0pKOKnQCFAS7jEAEjKOY+067jv27ds3NjY2ZkdHR5tKAJrGb42OjqqxsTFz5MiP/+ddb9r58PS1mZiEcNhaLC0tob+/H3v37sVKtQrP8+BICUkEEqKhksYymC2stQBz8hqlDAWBrQWDYbRBHMfI5rLIZjNgZmitAQZsgguAiGA5/SDYuo77oOM43/za1752Kb2v3LIAr2GePzY2ph966KH37N6186MLCwtaKulIIRAEAYrFIt582+1whAMpHUghIKSAchIXoJRKfk9jAaUcOCp5H5L4HswWSIWBmWGtBVuGIJG4Cpm6CSEglYIQAgDDMkgbCwIhn89/GgCPjIy0XMBrafrTG9p/x8E7PiellFEcC9dzEUURisUiHMfB0NBGMDOUlCAISCkhhYRM/TuRSAI/KaGkhJASghKtt9bAWpPyn5OfzOBUiaWS8DIepJRwHAdKSZAgCJkYUMuQYRQZ13HftW3Ltn89MTFhhoeHVf2RFpHWpWtQTWD65ZEjR/RP/sRHfn3rlm3bL16c0tlsTkVhgNm5aWgTQUgCrIEUgCMJWlsYmzCPiBLNBqdRPAEECAIkpe4h1XQDm/r25D3dXd0QUkKbpI4kpAAZAqW8FCQhBGCMgWUWCoKyufy/LxQK/31ycnK6GSyAagbT/8ADD9x7x513fqRSrRoSQjqOi/m52SRVcxzUVmqo1WrwXLdhvhs+fo3qCUEQIn2G65k9rWK5CbCEOE4wnY6ODgRBgDB5CUJICGFAQkAKCcsWggQsWTCDtDHWdZXb3t7+sO/7f7F1844PZjLu7WEYLU3PXv1MsVhcd9DxehYAGh8fZyJy7r33vi+0tbV5i4uLti2fJ9/3cW36GgQJI4SgMArF5UuXsGfXbsBwwnSixI+nCB6hnsuLBNYlAhElyi4I0IngkCAEtRoKvQV0tLcj8H04UiJFHWEbvwOGNYxNnmcGrGURBhGHfvh7m4c21zo623oc5SLfRlgqLf4FgG+mbte0YoCXofHxcUFE9mMf+9gnD9x2221zs7PGdR3hZTxcunwJxhjb3d0tXdcTRMQr1SqM1gkTk+g8xe+pEegBVLfuqOdyXLcDRA0rwNaiUCg0AkWZgkaJBUkAI4AacYRIg0nLQKwN5XL5jDa6Z2ZmxpRKpTAMApPJ5LaktYt1FQusVwGgI0eOmFwuN3DHnXf+ehAEbMkKN+NiemYaC4vz3NXZKRbm5v+mvLR8RglJjudxsVJGaaWKyFpERiO2GqGJENoYlhnWmkZcQCRgUmw/6SIgSHLAhqBcFwMbBxHpGMJRQBrwSSGTzwoBpIIgHAGSBCYLywZSKXgZl2u1GltjpY5iycYICdneygJeReAHgD760Y++f+vWbe2Li4u2s7OTlKNw7sI5m2/L09zs7J89+d3J+5787uRdgsR3unq66dr0NWvZQhuNMIqgk0YOaKORPG9gLSfCwLYhDIIIxIASEmEYoL2jHZs2b4axBq7jQioFJdMMwnGgpANXuQnWIBKUsC4YnusgDEKq1XzqaO9ILA2DtInWpbtdlxd14sQJBsDXpqff8vVvfB2Xpi5xoVBAqVTC4sIient6Mbsw/1upHa96nqdPnzqFufkF7unpRldXF6xlQBC01gjDCMyMOI5hjEFkNHTaHyDS9JCFhaYYYRxgcW4RCwvzGBjYiIX5eQAE3w+gOQQkw4EAOIKVEootYC2UlNAMkJCItYHreGCAhRAiimM/qkXfBIDJycl11UCy7pDAtLnDvvOd73zwHcOHf3NhfkEwswzDENZaKCWJmdHV1vGuQnfvR7s6un+sUOh7oLqyIgkQUkl4XgYQSdNHvZDDALSxYAYYCchTB4zYAtoY1PwarGEQGLOzs/BrIZaXSzDGQkgJJ+Mlfh9IBIjtaorBDFjAWEAphXwuB7bWeq4r/cD/5oUrF/7j6OioWG8CsO7AifHxcXnkyBHziU/8/O/ddegt/+zq1SvaWqsq1RJqKzVUqzVEUYRadQWL84sw1qKnpwdhGMKygdYxlJIQQq2GetbCWkasdSMOANs0HyPEUZy4BsuQUkEpAT8I4Pu11O8DQip4mQy6u7rR09MDawxqvg9tNOIoQhiGiIIAcRyDk0CTlZRsrI3KC8sHLs1dupDe75YAvMz1MIDOT//avz2dy7Vt8P0aB0FAQlgIIWAMYWFhEVcuXeJyucxRGLO1LBkGzImGEzjRdL4+3eY640kkHGKboIFJkohGvd/aBC8gBhgw1qTYgkj6BDwPPT096OrqgtYafhAgDEL4tSp0HAFEVkipHcdxS+XS58+dP/NJrNP+QbXOtF8cOXLEfPjDP/Vzg4MbN1y5ctUQQcZxBD+ogkBQKlPv1CWA04BcwloGkVxFWOp1mvSeJ9AuGjX9pD0sAYIY9RqABREgJTVSxCRYTNM/JLWAml9D6UIJruchm8nA8zJgtgjDEMzWZDNZKYRwa7WVY+fOn/nFlPnrsji0ngSAjhw5YgDk9u7d/wvGGAhBRERwXQ9EFr7vY2lpCcViMYnsUzZJgYT5vNq2lQTfSCFgNAChOvZHlGg9ox6oM0CrCpoAO2uNUt06MKRQIDdJoPwgQBRFKdjEnM9mpdb6Bd+vTSzNLf0egBjruHF03QjAyMiImJiYMD/6oz/+rr4NfUNLS4vWcRxhjIGUEsweOjo8xLFdLc+mUTzX8XtwUq+vV/mYE+VLGZzM/STMFEiAn7qboDqTG71/qx4yQfqSgI+IAWIQcaMkrI0GAOsqh8Iw/srJc7OfABYrN7i1dUliHZl/BoA3337bpxxHQceaEy1NIV0LRJFGpVyBjmMQA0Qi7ecTDfiXRIr21R9rcL+1YU9S66szuP4fAbAAINKY4HpitmDY1K0kJeS6GBFBRGFQPXnuxM8Di5VDhw45aIKW8fUiAIKI7N69e3f39RXurlTKzGBBoMQHc1LICYIAlWoVfhAkQdlaIEe8/vHsjUEmiGShfWgDADp69KhGEzSFrAsBSLt86b4HHnpvoVDIRlFkpJBEacGmXrwL/MTfWpNE/KnkoG4p6AeX1BAzMwmRc7NcSBnfFM026+IiH3/8cQOAt2/d8oFkCMMSiYTxUkoIEvD9AEvLy2mPPoFvpltEawz9918YbrgEJiFghdOJJiKxPq6B0Ne3aWdvb+HuUmmZiYSoI3hKKRARKuUqgiBKJ37EGibwmhSv7uPpdbG9IrVOlPoDQQTXVZuTV4epJQCvLPgjIvC73/nIr+Xz2VypVLIidehJa3fSm5/M6q02dDaSvOsAH3rdES5O88jVbILuT17Z0BRNoT/oNFAcOXLE7Ny5c9NbD931gVJxicMwFNbaRhMHCIjiGNpoEIlGV27dBwiilzDMr48L4NWSMqWTxG9OXp2wLQvwyoI/PPbBx963d8/ennK5bIhAURg2yrhRFMH3fURhCGt0A627qe9fExjUG0BuwrIbvDe9wlid/oHvI4BB1hgWxHv7u/tva5ZAcF1cYHehYHPted6ydTM629pgTYzADxCGIfyaj/m5WQR+DToKYU0MQUlaSI0MYJUdRGINo1YbQ+lFArD6Gq82CF5nRATJRo0ALBot43UkEXwdrkAMwyCbjSne+Dp7ouZGAuMoEMpRlMvnMOgOgoTA1ekZ6EijUqmgWCwiHfFu5P/8qj0sv0ij64h/gvStCgGBbsjxqQH+XIfsrPkH0WpdmIjiVhbwKuji5UthfSEDAPT19WHTpk1ob29fxe8bTHqt83267mfju4luqsSM61NNuvkXNs3I3Q/UAqSdP7hw5tT5aqUCKaUMggBxrNHWlofruFhaWkoGMKJo1VT/A6x8qXdQWit4kWLzKr8bPaS85iVKzQ2lLoOxWlPgunu57nubygKsCxdgDDEjWcfSaL82DJCAIJVU31J/X4/6xU1yciYC0vLtKifrbeF1jJ+vKwJdXyWgG1zCTYJG4rSnAInXN43lIFYIKYw2lxYWFo6m7173mcC6MFXZbLZx81c1NmnHro9ifb9iKlrrv+nGgJ9vcBDXC0Nj6GjNtxnLZQB+KwZ4VQLgsBBkYXm1xz4d6qiPc1E6l/99kYA13vzGny9O+a4PIwXVF0cwCyEgpbySav66bQJZdwIwP7+k8vk20dHZYcCwUjmNgQulFKQSrx2vbwLlNQZBG00kq30AL3ogmSkQlG4bS+cGmZOFE66rUqaPtizAy9HExIRlZjp+6vjx5557/mh7R5fqGxgUSjkGYAgBSJXc2LUrWl4qybOc1vjr4z9Ur98nsYBlhqnDyQQQbNr/Bziq7m5UQ/gYDG0M4jhCzfcRhjHi2CLwI5TLK5ifW4CxQHtbF3LZPNo7OpHN5FQCcjWHC6B1cg0MoP3Ikcd+8t777vvUwYMHd09PT9tqtSquXL6M48dPoFIqwQ98xFGcahxf99OwhV1V4Ub8VReaBEZeDRhJAMboxv5AYwwCP0QYRoiiENYkSyAcx2lE/FImU95RHCezBtZi8+bNkFKBCDab9UQURaePPff0AQAaTdAQQuvoOuo3qveXfulX/usjDx7+keXlZXvx4kXx/PHjWFhcQBiESdt1arLZJmGjkhIkqRHx1xc8mnTtm9YaWhtYw4jjCMZaGKMRpAJVLzJJoUBCNPoN2vJtUI4CmBqIIVsLIolicQl9fX1gBjzPRT6fs0pJobU5+8yzR/djnfcCrqs0sI7ifvzjH1df/OIXF3/nd37zg365/OR9999/r9HauMqR6Xo2KEdBCokgDNJ1Lkmvv1+tYWWlAmsSZloG4lg3BkbZ8mrlLsF0QWDIdNkDZJpuCsAIhhAKrivTBTD1WoOFlBJ+ECKKIvT09CCOwzRwtWAW4PUz+NtUAgAA/MUvfjE+dOiQc/To0fhb3/rWFwTR/blcLtY6ltlMDpYJly5dwuLiHPzAT2HkKHUFtgETKyGRzeUhpGhgxslwh0R1pQodxwC4kVVkMjl4ngtjY7BJt4JIUZ8nXpXRtDJZLBYxODgALyMBko3dQpY1mm118LobDZuenrYjIyPyL//qL5/NOplCW1v72yMdaxJSeJksLl26jNnZq9DGJIwkoLunB9bUx70k8m1tcB23ARyJtG5T8330FXpx6NBdeOtb34Jt27dioH8QS0tlRGGYLo9AY5wMkAAnwSMzQymJSrmCrs4ubN++DVEUJPMFSYOoVUoKa8wzs3NzX0rHwFpp4D82OxgdHaXv/N13P3Xu4vmv5/J5RUQa1uLA/v3I57ogpEwGM7K5ZNQ73efrui6klPUNXskIt5CwOsYD992Du996CJKAaqWCK5cuI5vNYGBgALE26SyAbTx0HCOMosbGkCAIkc3lsHPnTmgdNyxO42YKAQYFLRfwGriDsbExMDMT0QeVUn80MDj03mrNjzrbO5zdu3fT8Reehed5YGZEUYhMJgNYA9dzIUS9cSQRAm00QICJQ5w+eRlxGsW3d3Zh6uIUKpVa4zP1mkACRBlYtiCYdKaQsfNNu2DZwlgDIQjWUmNDiJQS1uimWhm7nqtWTEkOF/75t/78g9euTH2jvc1zWRraumOz3rR5iIN0+bOxBlISpJJp1B83Nn8Zo6G1hhAC8wuLmJ6dw0JxCcvlCq5cuYLZuRms1CpwXZluE6PVLWGpFbFsEAYBBgc3wnUdxFG4ilDWaxRpf4IxJm4mAVjv0lrvqonPT134X7093Z7w5M6Ozvb2ru5u8gMf1WoVRhsIEKRYBefre3zqPt1aRqlcSTIDYxoFn+RhV/cFre4DbqyB07HBpk1bUOjrRRgEq/uHrm9KsEoq4YfBFxYWFv8GgJyamrItAXiNUkQA8YWLF/8iCqKvxXEsMpnsxq7Oro4oDpjZkjUGSqnrNHctcijTHUD1PT9rH6tgETUAHyJCGEZQUmFo0yb0bSgkM4BIThGpZxGru4eSTpKVWvVzxeLy6ampqaY4TaRZGhcYAA0PD6sLFy6c/uvv/vXPv/D88Xv37Nm7kKyCd9j13Ou2eq9lqki1W6zB9K9HCdcUdSiJGarVKjo7O7F3317092+A0boBKSc5/2qxKrUcwloTV6v+ueugyJYAvHZCUN/LPz4+Ls+dOzfz4cc+VPnlX/xXNDSwkZV00gnhVd9cZy6lrkHcUNipTw4nK18ZAgLWWJjYYuebdmHv3r3wXC9dPsFgNsn6WJFsHq0vm2KGlVKxtXbZ9/1ra4S2FQN8v9LEwcHBzDsfefSTh+66q+vRhx7hjJOnmZkFOE5yVEwdCk7yeUqXQtAaxqWNpSJJFYkBKZIzBd60400YHBhEFEWIdbwmVtDpZLCC4zhYWakijiO4rmsdR4lKtfrbV65cfWJkZESeOHGiZQG+z4ARlZYXXTIGp0+9gG9/+1tga5DN5NFX6EdvTwH5XBsCP4RfC6Bj03gYzTCaYbWFYNGI4sMwhKMUent6EEcRTDL2DU7Xx9Q7iaQUWF4u4eSp07h48aLNZrMiCIKZF1449VsAaGJiomngwKYTgJGREQGAHnjgnoO7dm8fmJ+d5v/02c+K6WvXoLVG4AdYLpYQhyGILR64/37s27MHg/392DgwgJ7uLuTzORR6e7Fp02bs3rUbQwND6elgwMLCAubm5uC4buP/SWsrzEhiiZmZ6aRT2Rh2HIfiMPpNAJX0+prmACnVbALwiU98giYmJvhnf+Znfmjr1u3ip/7pR3SpUlGdXe0IIw1jNaI4xEq1DMdVuPPOO3HhwgUEgZ+OkVloY3lpecm6yRlBrJQDRyoZsyblKJy/cAGu56GruxtRFCGMwpSlMm0cFfXzhWxXV5cUQsxcmZ7+/WbT/ma0APTggw/qnp6ejjvuuOOjn/mN/4Bjzz0n8x3tCKIAkU4eTEnVUMcapVIJtVrNBH6g4zg2xaUS5/Lt9La33SNJCOm5ngrDWDEzKSngOBJRHOHZ55/DqVNnEIUxspk8lHJhNMCsYC2hv38QPd29dvfOPQjC6A+XlpZKzab9TRcEjo+Py4mJCf70r/7qj588deon/9uXvhR1tHeIa1evEShZFGWMhjEaDEapXMamTZvw9nvuESsrKyKbyYjKSo2efuapT/f391kp5fxiceF/LxeXx401e6UQnRbMQigSQqJcrmB2fg5hGKKtLY9MJttIKaWQdnBwQEoll86cOXOkWq369Tb3ZqKmcgHHjx8nALh6bWbD9546Sv39Q96Vi1NYKlUsQwrH9ZImEGMQW4NMLsd/8sQTNFcsTna1t88szM0HC0uLX5idnf6bP/jqH/zG2u/eNDj0biJs0YYtOyQFAOW40LHGzOwMFhYXMbRxIzLZDIwxnM/lwcBKaan0yZmZmfn6aWbNJgDUhNfLANq3bt3+L13X7bhw/tz7iGh/Jpu1ruOIeiWPAQglrbFWVJaX3w/g62u/Jz0qng8cOOD09fXZqfMX/kQI+e6a7xvDVpq084eZYdMzhOIoSnYGstV9vX3K85wvXb56+adTRWrKgyNvhbODewj0x8pxHshms1YQCU42d+lMNqNiaz67bdOWx7XWcV9fn01r9OYGN2j27NnzgWw298fFYpG1NkLrpKZjky4wGKMJRsMwI9Yxh0FAUsoZz3PvqtVq02jSM4RVkzKdhoeHZbVapaNHjxYZ/H5mPGmsPQghrLVW6LTg4znO8WeffXbl5bQ0CILywOBGssxcLpchpICOIiZByTJKUsYSWBFJ100OnTI67jbGeDdYp5YAvI6wcP1vKLW155+xlu+w1hrLLOp7/aSU2Zf7LgCoVCpn4ji+2tXVNZTP51kIQSsrVZqZnplWhG7puZkwAnL5HKxlWy6XiK0xYMTNbD4Fmp80ACeTybwlaeGGqDdoEABJ8uUCMzsyMiKLxeJVML6eTibFruvCddyrMzPLb2EdH7Ra/0Icx18oFAorBw4cEH19fSyV+h++78+kbsQ2481TTc58CcAMDg6+DaD92mgrhBBaxxDEEGDE8ct3aM3NzREAioLatOdKwBq2OkZQ878M+NeuLfgAcBoANseb/1AQ/fG+ffs7BMEvl0smPT28ZQF+EK4AADo6un6WAcFpD1h9R/Ar3SKxYcMGBsBhHDxttIEQJK01MLH5JgBKt36qQ4cOOceOHfv22dNnPxBFYamnu+eHAXiHDx+2zapMzSwABMDu2LGjUxB9IApD1NfLvVqamJgAAFSr/ow2mgGIlepKMDtzpQyAjx49agDoo0ePxiMjI/Lk2ZOTZ8+dvcf3/TO37d37u2n+r1sC8DpSCrvCdd0fIaAriiKDl5jifgVfZwFgenp6RmvtCyGEVPLqQqn0zFpLkwqLGRkZkWfOnHnh6WePvUMq1X7X7bf/1Zv37XsETbYdpKkFIPXbcKTzdj/wAbYsiMFWQxCDCMIyM7M4fyMTb+ZKRkdHRRAEV43m7+a8HMPgy/UA8cbPTkxMmDT+wLHnn/9gGARfYea4lQa+juZ/cnJS79y501NSPFyr1SBEOtaRlPyQ/JPIRuno0MvQk08+KQDoKIr+NNbxO+eKC18BwHX3cBOqWxw+fvr0f7nRmrQswOtw3dls9jZt7fYgCLWUkuqdusxgIQQxc1EHwaVXYAHqbkVmcplpPwiuTE1NzaT9ZfZlglAaHh5WzXovm1UAGAA8zwujKFJgVkTEyQbRxAwIIUGghVIYvhIXgMOHD9uJiQkjQT/Glv8WQDB8+LB8BYJTB6VsSwBeZwGYn58/W15e/rzjqO+ysWJ10wczCQnDdDb11fImGcTa4FCMjY3Z+95+34d7eno/5FdWvrwmPWxRM1DOzfyKpxztuY7JZtyovb2d2zo6fq3OYGauP+glhIEeffiRv3p4+MHfBVbX2LZo/ZNMfTD27tozvn3zVu7Mt0UbChu4v3/w3+zYt29Xf39/fu0H2tra+tDT03Gz73oVqeMtQeoW+BvMnj17nMnJSfGe9/3QomLCsaeeoUBH8OPoM0vl8lh7b+/Fww8+fHJudhbG6l4dm32+73/16WLxk+lJpfXysEnmUekNY/pvCTP32GOPMQCby+RcSIFL01cwMzeH6WvXcP7MGUcYs+tf/Nw/f//73/ve9+/Ytv3ezvb2bklUXIsn1DX/jcT8W8UCrHJP0sp999+P4tISFhcWMb8wj/n5eQ79gKuVKi8tLcH3A62NccM4XHip4PKNRLeEBfj85z/PAHD8+PFvM4O3bdsmMhkP+XwW7e15CgJfaB3KtvaMlJIlYCmKIoUW3RoWYP/+/QwAURQd82srBoAiAguRrBgIoxCnTh3H88eP8cLivJyaumwWi6VJYP0d594SgP8POnXqVBT4lbDQ26G6uzuw4pcRRiGy2SxmZ+dw9uwFrFRrVK2uWK31Ykv/bxEXMDY2ZsfHx+XZs2evnDt38o8uX72M546fMBcvXEIUxvC8LHK5dkSRQa0Wgkgg0+L9rSMAAPC5z32OAOD0hat/e+XaDK5NX4Xv+zBGI5PxsGPHDmzbuh0bN27k7u4ekevp6Wux/xYSgDplpNQ97R1wpYJSEswWhd5eDA1txMGDB2nHjh12cGBA5vP5XQAwMjJCLQG4Bejw4cMAgA39hY5du3Zh65Yt6NuwAZ3dXdi6dTNirVHzfWitKYxC1GrlGWC1G6glAE1Ojz/+uAVAm4a2PLRxcBC3HzxIQ0NDKPQVsBIEqK7UIB1lc215sRIGM+fPX/q/6UdtSwBugb+DiCyAQW3M4crKCoSUwg8CkJCIohhPPPEEjh17FidOnOTFxaV/B6B0s26fNxrdEv6vjuffd/fdB++8++6nypUyCUF44YWTVK6U8WM/+k/wjW/8qS0WiyIIwqm52ekdqebTG10AxC0iAACAA3fc9fHqSk2cOHHS/v33/p6efuppDA5sxF13HcLevXuxc+dOdHZ2BmjS3UgtAXiJv+HIkSNmaGho04HbDvy0STaFiuXlZURRsufvueefg+t5yOSysDZ+w2v9LSUA4+PjBACPPvrQfYW+Qmb7ju1m+47tlMvnsWHDBrgZD5Pf+Q6OPvUUTp0+iXK1QngD1ftveQHoS5ZG0P5du7c7QnLGcbizswPdPT3YuWsXtmzZgjCK4HpKWGMYwLaO3o6DtyoO8mqp6WsB8wcOMAB+4dS5jVem56laq6K4WMTi/Dw2btyEbDaH3p4elEtkdRTRSqVkXXLL6cff8K6g2U2hBGAOHTr44P59tz8xdfmyUyotiSAI4K+sIIoN2jo6cNubb4OjJE6+cAJLxYVqqbSyrVKpLLaygCY3gaOjowQAt+2/7VHlOq5SynZ0diKXzaK7uxdt7R0oFov43t99D0HNL3tSlUykfyNlvmhZgOZPh8TU1JQ9sGv3rg19fe9bKpU0QFIqBcuA1toqpWh5aWn+ueeevdez9rOX5+b/rGX+bxEBmJqaYgCiXKudKfT0bO3p7r4jiEIbxrGJ4yg9S5LZc91KoVAYO3/5cqml+beWBQAAlEql4Nnnn/+jLUNDuXxb/n4plFBSCEdJaY0ROg6Wzp07/3kk83wt5t9KWUDKUEqPnf/Vuw7c/i0v532MAY7jWFTL5aVqrfwlALWW9t/i1JrmeeOlgS+itMJ3HU1MTCTHfLSoRS1qUYta1KIWtahFLWpRi1rUoha1qEUtalGLWtSiFrWoRS1qUYta9Mag/wc/iucpdtIGPAAAAABJRU5ErkJggg==" x="0" y="0" width="100" height="100" preserveAspectRatio="xMidYMid meet"/></svg>`;
        }
        if (state.specialMode === 'nightmare' && !isToonVisual && piece.nightmareVisual === 'partyPebble') {
          return `<svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
  <!-- Party Pebble: squat gray pebble-dog with a bright party hat -->
  <path d="M22 57 Q15 66 13 83 L24 89 L34 78 L42 91 L53 79 L65 87 L76 74 L84 83 L91 75 Q88 57 77 48 Z" fill="#77796d" stroke="#292a28" stroke-width="3.5" stroke-linejoin="round"/>
  <path d="M16 53 Q16 37 31 32 Q47 25 65 31 Q83 34 88 51 L84 69 Q69 80 42 76 Q23 74 16 63 Z" fill="#858678" stroke="#292a28" stroke-width="3.5" stroke-linejoin="round"/>
  <path d="M26 44 Q29 34 41 36 Q49 38 51 49 Q50 60 39 61 Q27 60 26 44Z" fill="#f2eadc"/>
  <path d="M59 43 Q63 32 75 37 Q84 42 82 53 Q78 63 67 60 Q58 55 59 43Z" fill="#f2eadc"/>
  <path d="M30 46 Q32 36 42 38 Q48 41 48 48" fill="none" stroke="#101113" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M63 45 Q66 35 76 40 Q81 44 79 51" fill="none" stroke="#101113" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M50 53 L56 53 L53 59 Z" fill="#171717"/>
  <path d="M53 59 Q46 69 40 61 M53 59 Q62 69 69 60" fill="none" stroke="#171717" stroke-width="3" stroke-linecap="round"/>
  <path d="M52 62 Q58 62 58 69 Q54 72 51 67Z" fill="#e45b62"/>
  <path d="M23 18 L28 5 Q29 2 32 6 L65 34 L23 43 Z" fill="#df171d" stroke="#821216" stroke-width="3" stroke-linejoin="round"/>
  <path d="M28 31 L61 35" stroke="#f3d9b8" stroke-width="4" opacity=".8"/>
  <circle cx="33" cy="19" r="3.5" fill="#8c54c6"/><path d="M43 17 l3 -5 3 6 6 1 -5 4 1 6 -5 -4 -5 2 2 -6Z" fill="#f8d52c"/>
  <path d="M31 77 L25 93 L38 94 L44 79 M67 78 L68 94 L81 92 L79 76" fill="#d5c9a8" stroke="#292a28" stroke-width="3" stroke-linejoin="round"/>
</svg>`;
        }

        if (isToonVisual) {
          switch (piece.type) {
            case 'k':
              return `
                <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                  <circle cx="50" cy="20" r="14" fill="#fb7185" stroke="#18181b" stroke-width="3" />
                  <circle cx="77" cy="36" r="14" fill="#fb923c" stroke="#18181b" stroke-width="3" />
                  <circle cx="72" cy="68" r="14" fill="#facc15" stroke="#18181b" stroke-width="3" />
                  <circle cx="28" cy="68" r="14" fill="#60a5fa" stroke="#18181b" stroke-width="3" />
                  <circle cx="23" cy="36" r="14" fill="#a78bfa" stroke="#18181b" stroke-width="3" />
                  <path d="M30 74 Q50 92 70 74 L64 88 L36 88 Z" fill="#22c55e" stroke="#18181b" stroke-width="3" stroke-linejoin="round" />
                  <circle cx="50" cy="48" r="22" fill="#fefce8" stroke="#18181b" stroke-width="3" />
                  <path d="M36 44 Q41 38 46 44" stroke="#18181b" stroke-width="3.2" fill="none" stroke-linecap="round" />
                  <path d="M54 44 Q59 38 64 44" stroke="#18181b" stroke-width="3.2" fill="none" stroke-linecap="round" />
                  <circle cx="35" cy="52" r="4" fill="#bbf7d0" />
                  <circle cx="65" cy="52" r="4" fill="#bbf7d0" />
                  <path d="M39 55 Q50 66 61 55 Z" fill="#ffffff" stroke="#18181b" stroke-width="2.6" stroke-linejoin="round" />
                  <path d="M45 56 V61 M50 56 V62 M55 56 V61" stroke="#18181b" stroke-width="2.2" />
                </svg>
              `;
            case 'gourdy':
              return `
                <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                  <path d="M46 20 C43 10 37 8 34 11 C31 14 37 20 42 22" fill="#78350f" stroke="#18181b" stroke-width="2.6" stroke-linejoin="round" />
                  <path d="M50 18 C56 9 68 9 70 15 C65 18 59 17 54 22" fill="#65a30d" stroke="#18181b" stroke-width="2.4" stroke-linejoin="round" />
                  <path d="M68 82 C82 82 86 68 78 65 C70 63 68 76 80 84 C86 88 90 87 93 85" fill="none" stroke="#4d7c0f" stroke-width="3.2" stroke-linecap="round" />
                  <path d="M22 42 C22 22 78 22 78 42 C82 64 68 80 50 80 C32 80 18 64 22 42 Z" fill="#f97316" stroke="#18181b" stroke-width="3" />
                  <circle cx="36" cy="50" r="10.5" fill="#09090b" />
                  <circle cx="37" cy="50" r="6" fill="#ffffff" />
                  <circle cx="64" cy="50" r="10.5" fill="#09090b" />
                  <circle cx="63" cy="50" r="6" fill="#ffffff" />
                  <path d="M41 65 L45 68 L48 66 L52 66 L55 68 L59 65" fill="none" stroke="#18181b" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
                  <rect x="36" y="78" width="28" height="16" rx="7" fill="#f97316" stroke="#18181b" stroke-width="2.8" />
                  <polygon points="22,74 14,72 21,79" fill="#84cc16" stroke="#18181b" stroke-width="2" />
                  <polygon points="78,74 86,72 79,79" fill="#84cc16" stroke="#18181b" stroke-width="2" />
                </svg>
              `;
            case 'q':
              return `
                <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                  <path d="M50 12 C24 6 12 34 18 62 C22 80 14 90 28 90 C40 90 46 84 54 84" fill="none" stroke="#d6a86c" stroke-width="5.5" stroke-linecap="round" />
                  <circle cx="50" cy="14" r="6" fill="#d6a86c" stroke="#18181b" stroke-width="2.5" />
                  <circle cx="52" cy="48" r="29" fill="#d6a86c" stroke="#18181b" stroke-width="3" />
                  <circle cx="52" cy="48" r="23" fill="#f8fafc" stroke="#18181b" stroke-width="2.5" />
                  <line x1="52" y1="29" x2="52" y2="33" stroke="#ef4444" stroke-width="2.5" />
                  <line x1="71" y1="48" x2="67" y2="48" stroke="#22c55e" stroke-width="2.5" />
                  <line x1="52" y1="67" x2="52" y2="63" stroke="#3b82f6" stroke-width="2.5" />
                  <line x1="33" y1="48" x2="37" y2="48" stroke="#eab308" stroke-width="2.5" />
                  <circle cx="43" cy="44" r="6.5" fill="#18181b" />
                  <circle cx="61" cy="44" r="6.5" fill="#18181b" />
                  <rect x="37" y="37" width="12" height="5" rx="2" fill="#475569" />
                  <rect x="55" y="37" width="12" height="5" rx="2" fill="#475569" />
                  <path d="M52 49 L41 58 M52 49 L63 54" stroke="#18181b" stroke-width="2.8" stroke-linecap="round" />
                  <path d="M36 77 L68 77 L74 94 L30 94 Z" fill="#1e293b" stroke="#18181b" stroke-width="2.8" stroke-linejoin="round" />
                </svg>
              `;
            case 'bessie':
              return `
                <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                  <path d="M26 24 C20 12 34 8 42 18 C46 9 58 9 62 18 C72 10 82 16 74 26 Z" fill="#a78bfa" stroke="#18181b" stroke-width="2.4" stroke-linejoin="round" />
                  <circle cx="38" cy="18" r="4" fill="#f9a8d4" />
                  <circle cx="52" cy="15" r="4" fill="#86efac" />
                  <circle cx="64" cy="19" r="4" fill="#f9a8d4" />
                  <path d="M24 30 C12 42 12 68 18 72 C23 75 26 56 26 42" fill="#9a5b3c" stroke="#18181b" stroke-width="2.8" stroke-linejoin="round" />
                  <path d="M76 30 C88 42 88 68 82 72 C77 75 74 56 74 42" fill="#9a5b3c" stroke="#18181b" stroke-width="2.8" stroke-linejoin="round" />
                  <rect x="24" y="22" width="52" height="42" rx="14" fill="#a16242" stroke="#18181b" stroke-width="3" />
                  <circle cx="39" cy="41" r="9.5" fill="#ffffff" stroke="#18181b" stroke-width="2.6" />
                  <circle cx="40" cy="41" r="5.8" fill="#18181b" />
                  <circle cx="61" cy="41" r="9.5" fill="#ffffff" stroke="#18181b" stroke-width="2.6" />
                  <circle cx="60" cy="41" r="5.8" fill="#18181b" />
                  <path d="M43 54 Q46 50 50 54 Q54 58 57 54" fill="none" stroke="#18181b" stroke-width="2.5" stroke-linecap="round" />
                  <path d="M35 64 H65 L68 77 H32 Z" fill="#7c3aed" stroke="#18181b" stroke-width="2.6" stroke-linejoin="round" />
                  <path d="M28 76 C28 90 50 95 50 95 C50 95 72 90 72 76 C62 80 54 76 50 74 C46 76 38 80 28 76 Z" fill="#f9a8d4" stroke="#18181b" stroke-width="2.6" stroke-linejoin="round" />
                </svg>
              `;
            case 'b':
              return `
                <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                  <path d="M74 36 C89 34 92 56 76 58" fill="none" stroke="#f5d0a9" stroke-width="7" stroke-linecap="round" />
                  <path d="M18 24 Q52 16 80 24 L76 56 Q52 66 22 56 Z" fill="#f7d7b5" stroke="#18181b" stroke-width="3" stroke-linejoin="round" />
                  <circle cx="36" cy="40" r="9.5" fill="#ffffff" stroke="#18181b" stroke-width="2.8" />
                  <circle cx="37" cy="40" r="5.5" fill="#18181b" />
                  <circle cx="62" cy="40" r="9.5" fill="#ffffff" stroke="#18181b" stroke-width="2.8" />
                  <circle cx="61" cy="40" r="5.5" fill="#18181b" />
                  <path d="M40 52 Q49 61 58 52 Z" fill="#ffffff" stroke="#18181b" stroke-width="2.5" stroke-linejoin="round" />
                  <path d="M32 64 L68 64 L74 90 L26 90 Z" fill="#7c5838" stroke="#18181b" stroke-width="3" stroke-linejoin="round" />
                </svg>
              `;
            case 'sprout':
              return `
                <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                  <path d="M30 24 C24 10 38 6 45 16 C48 6 58 6 60 16 C68 8 80 14 72 26 Z" fill="#86efac" stroke="#18181b" stroke-width="2.8" stroke-linejoin="round" />
                  <path d="M26 30 C26 18 74 18 74 30 C76 48 64 64 50 64 C36 64 24 48 26 30 Z" fill="#e11d48" stroke="#18181b" stroke-width="3" />
                  <path d="M32 24 Q42 32 50 24 Q58 32 68 24 Q50 18 32 24 Z" fill="#86efac" stroke="#18181b" stroke-width="2.4" stroke-linejoin="round" />
                  <ellipse cx="40" cy="41" rx="7.5" ry="9.5" fill="#ffffff" stroke="#18181b" stroke-width="2.6" />
                  <ellipse cx="41" cy="41" rx="4.5" ry="6" fill="#18181b" />
                  <ellipse cx="60" cy="41" rx="7.5" ry="9.5" fill="#ffffff" stroke="#18181b" stroke-width="2.6" />
                  <ellipse cx="59" cy="41" rx="4.5" ry="6" fill="#18181b" />
                  <circle cx="31" cy="50" r="1.4" fill="#18181b" />
                  <circle cx="35" cy="52" r="1.4" fill="#18181b" />
                  <circle cx="69" cy="50" r="1.4" fill="#18181b" />
                  <circle cx="65" cy="52" r="1.4" fill="#18181b" />
                  <path d="M45 53 Q50 59 55 53" fill="none" stroke="#18181b" stroke-width="2.6" stroke-linecap="round" />
                  <path d="M36 68 L24 84 L35 88 L43 72 Z" fill="#fbcfe8" stroke="#18181b" stroke-width="2.4" stroke-linejoin="round" />
                  <rect x="36" y="68" width="28" height="24" rx="10" fill="#fb7185" stroke="#18181b" stroke-width="2.8" />
                  <rect x="33" y="61" width="34" height="9" rx="4" fill="#ffffff" stroke="#18181b" stroke-width="2.5" />
                  <rect x="40" y="61" width="6" height="9" fill="#f9a8d4" />
                  <rect x="54" y="61" width="6" height="9" fill="#f9a8d4" />
                </svg>
              `;
            case 'n':
              return `
                <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                  <circle cx="46" cy="46" r="24" fill="#18181b" />
                  <path d="M30 24 C15 30 12 46 16 56" fill="none" stroke="#8b7ec8" stroke-width="6" stroke-linecap="round" />
                  <circle cx="16" cy="58" r="6" fill="#8b7ec8" stroke="#18181b" stroke-width="2.5" />
                  <path d="M26 26 C32 8 64 8 68 26 L26 28 Z" fill="#8b7ec8" stroke="#18181b" stroke-width="3" stroke-linejoin="round" />
                  <rect x="25" y="24" width="44" height="6" rx="3" fill="#7c6ec0" stroke="#18181b" stroke-width="2.2" />
                  <path d="M26 28 A27 27 0 1 0 74 45 A21 21 0 1 1 26 28 Z" fill="#67e8f9" stroke="#18181b" stroke-width="3" />
                  <circle cx="48" cy="46" r="21" fill="#67e8f9" />
                  <path d="M34 34 Q39 30 44 34" stroke="#18181b" stroke-width="2.8" fill="none" stroke-linecap="round" />
                  <circle cx="39" cy="45" r="8.5" fill="#ffffff" stroke="#18181b" stroke-width="2.8" />
                  <circle cx="40" cy="45" r="4.8" fill="#18181b" />
                  <ellipse cx="63" cy="45" rx="9.5" ry="13" fill="#09090b" stroke="#18181b" stroke-width="2.4" />
                  <path d="M57.5 45 H68.5 M63 38 V52" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" />
                  <path d="M40 58 Q49 53 58 58 Q49 62 40 58 Z" fill="#ffffff" stroke="#18181b" stroke-width="2.5" stroke-linejoin="round" />
                  <path d="M46 56.5 V59.5 M51 56.5 V60" stroke="#18181b" stroke-width="2" />
                  <path d="M32 66 L68 66 L72 92 L28 92 Z" fill="#8b7ec8" stroke="#18181b" stroke-width="3" stroke-linejoin="round" />
                </svg>
              `;
            case 'bobette':
              return `
                <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                  <circle cx="50" cy="50" r="45" fill="none" stroke="#f87171" stroke-width="2.4" stroke-dasharray="6 4" opacity="0.72" />
                  <rect x="62" y="6" width="16" height="9" rx="3" transform="rotate(34 62 6)" fill="#e2e8f0" stroke="#18181b" stroke-width="2.4" />
                  <path d="M70 8 C76 1 83 4 77 12" fill="none" stroke="#94a3b8" stroke-width="2.4" stroke-linecap="round" />
                  <circle cx="50" cy="40" r="28" fill="#ef4444" stroke="#18181b" stroke-width="3" />
                  <path d="M24 32 Q36 28 50 32 Q64 36 76 32" fill="none" stroke="#dc2626" stroke-width="2.8" stroke-linecap="round" />
                  <path d="M25 50 Q38 54 50 50 Q62 46 75 50" fill="none" stroke="#dc2626" stroke-width="2.8" stroke-linecap="round" />
                  <circle cx="39" cy="39" r="8.5" fill="#ffffff" stroke="#18181b" stroke-width="2.4" />
                  <circle cx="40.5" cy="39" r="5" fill="#18181b" />
                  <circle cx="61" cy="39" r="8.5" fill="#ffffff" stroke="#18181b" stroke-width="2.4" />
                  <circle cx="59.5" cy="39" r="5" fill="#18181b" />
                  <path d="M45 49 Q50 55 55 49" fill="none" stroke="#18181b" stroke-width="2.6" stroke-linecap="round" />
                  <path d="M28 68 H72 L77 94 H23 Z" fill="#16a34a" stroke="#18181b" stroke-width="3" stroke-linejoin="round" />
                  <path d="M50 75 V89 M43 82 H57 M45 77 L55 87 M55 77 L45 87" stroke="#14532d" stroke-width="2.2" stroke-linecap="round" />
                  <rect x="30" y="64" width="40" height="10" rx="5" fill="#f8fafc" stroke="#18181b" stroke-width="2.4" />
                  <circle cx="39" cy="69" r="1.5" fill="#4ade80" />
                  <circle cx="50" cy="70" r="1.5" fill="#4ade80" />
                  <circle cx="61" cy="69" r="1.5" fill="#4ade80" />
                </svg>
              `;
            case 'ginger':
              return `
                <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                  <path d="M22 36 C16 14 42 8 54 14 C72 10 86 24 80 42 C72 52 56 44 48 34 L38 40 Z" fill="#f8fafc" stroke="#18181b" stroke-width="2.8" stroke-linejoin="round" />
                  <circle cx="68" cy="24" r="1.5" fill="#e11d48" />
                  <circle cx="73" cy="27" r="1.3" fill="#e11d48" />
                  <circle cx="69" cy="30" r="1.4" fill="#e11d48" />
                  <path d="M24 38 C20 26 38 22 44 34 Q36 38 32 42 Q27 40 24 38 Z" fill="#f4a261" stroke="#18181b" stroke-width="2.6" stroke-linejoin="round" />
                  <path d="M44 32 C56 26 74 30 74 44 C74 58 62 66 48 66 C34 66 24 56 24 44" fill="#f4a261" stroke="#18181b" stroke-width="2.8" stroke-linejoin="round" />
                  <ellipse cx="56" cy="46" rx="10" ry="11" fill="#ffffff" stroke="#18181b" stroke-width="2.4" />
                  <path d="M46 42 H66 V37 Q56 34 46 37 Z" fill="#e11d48" />
                  <circle cx="57" cy="47" r="6" fill="#18181b" />
                  <circle cx="59" cy="45" r="2" fill="#ffffff" />
                  <circle cx="65" cy="56" r="5" fill="#f9a8d4" opacity="0.85" />
                  <path d="M44 57 Q48 61 52 57" fill="none" stroke="#18181b" stroke-width="2.4" stroke-linecap="round" />
                  <path d="M62 64 C74 68 76 84 66 90 C58 92 56 80 60 70 Z" fill="#f8fafc" stroke="#18181b" stroke-width="2.6" stroke-linejoin="round" />
                  <circle cx="65" cy="78" r="1.4" fill="#e11d48" />
                  <circle cx="68" cy="82" r="1.3" fill="#e11d48" />
                  <circle cx="64" cy="84" r="1.4" fill="#e11d48" />
                  <path d="M36 66 L64 66 L70 84 L30 84 Z" fill="#e11d48" stroke="#18181b" stroke-width="2.8" stroke-linejoin="round" />
                  <path d="M42 66 Q50 72 58 66 Q54 62 50 65 Q46 62 42 66 Z" fill="#ffffff" stroke="#18181b" stroke-width="2" />
                  <rect x="38" y="84" width="8" height="11" rx="3" fill="#f9a8d4" stroke="#18181b" stroke-width="2.2" />
                  <rect x="54" y="84" width="8" height="11" rx="3" fill="#f9a8d4" stroke="#18181b" stroke-width="2.2" />
                </svg>
              `;
            case 'r':
              return `
                <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                  <path d="M38 26 L28 12 L20 18" fill="none" stroke="#52525b" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
                  <circle cx="20" cy="18" r="4.5" fill="#a1a1aa" stroke="#18181b" stroke-width="2" />
                  <path d="M62 26 L74 10" fill="none" stroke="#52525b" stroke-width="3.5" stroke-linecap="round" />
                  <circle cx="74" cy="10" r="4.5" fill="#a1a1aa" stroke="#18181b" stroke-width="2" />
                  <rect x="20" y="26" width="60" height="44" rx="9" fill="#bbf7d0" stroke="#18181b" stroke-width="3" />
                  <rect x="26" y="32" width="48" height="32" rx="5" fill="#18181b" />
                  <path d="M33 44 H47 A7 7 0 0 1 33 44 Z" fill="none" stroke="#4ade80" stroke-width="2.8" />
                  <path d="M53 44 H67 A7 7 0 0 1 53 44 Z" fill="none" stroke="#4ade80" stroke-width="2.8" />
                  <path d="M42 54 Q50 61 58 53" fill="none" stroke="#4ade80" stroke-width="3" stroke-linecap="round" />
                  <path d="M32 72 L68 72 L72 93 L28 93 Z" fill="#86efac" stroke="#18181b" stroke-width="3" stroke-linejoin="round" />
                  <polygon points="50,72 36,79 44,83" fill="#22c55e" stroke="#18181b" stroke-width="2" />
                  <polygon points="50,72 64,79 56,83" fill="#22c55e" stroke="#18181b" stroke-width="2" />
                </svg>
              `;
            case 'brusha':
              return `
                <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                  <path d="M24 34 C22 14 38 8 46 14 C54 8 66 14 68 20 C78 18 82 30 76 38 Z" fill="#f8fafc" stroke="#18181b" stroke-width="2.8" stroke-linejoin="round" />
                  <path d="M25 26 C32 24 38 18 44 26 C48 31 52 24 52 34 C46 42 30 42 25 34 Z" fill="#86198f" />
                  <path d="M58 20 C66 18 72 24 70 33 C64 36 58 34 58 26 Z" fill="#6b21a8" />
                  <rect x="22" y="34" width="56" height="9" rx="3" fill="#e7cbb5" stroke="#18181b" stroke-width="2.6" />
                  <path d="M26 43 H74 L70 67 H30 Z" fill="#d6b49c" stroke="#18181b" stroke-width="2.8" stroke-linejoin="round" />
                  <circle cx="40" cy="50" r="7" fill="#ffffff" stroke="#18181b" stroke-width="2.4" />
                  <circle cx="41" cy="50" r="4.2" fill="#18181b" />
                  <circle cx="60" cy="50" r="7" fill="#ffffff" stroke="#18181b" stroke-width="2.4" />
                  <circle cx="59" cy="50" r="4.2" fill="#18181b" />
                  <path d="M46 61 Q50 57 54 61" fill="none" stroke="#18181b" stroke-width="2.4" stroke-linecap="round" />
                  <path d="M35 67 L65 67 L68 80 L32 80 Z" fill="#ffffff" stroke="#18181b" stroke-width="2.6" stroke-linejoin="round" />
                  <path d="M33 80 L67 80 L70 94 L30 94 Z" fill="#701a75" stroke="#18181b" stroke-width="2.6" stroke-linejoin="round" />
                </svg>
              `;
            case 'gigi':
              return `
                <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                  <path d="M25 30 C25 12 75 12 75 30 Z" fill="#cbd5e1" fill-opacity="0.72" stroke="#18181b" stroke-width="2.8" stroke-linejoin="round" />
                  <rect x="23" y="27" width="54" height="7" rx="3" fill="#dc2626" stroke="#18181b" stroke-width="2.4" />
                  <circle cx="50" cy="46" r="21" fill="#e11d48" stroke="#18181b" stroke-width="3" />
                  <circle cx="41" cy="44" r="7.5" fill="#ffffff" stroke="#18181b" stroke-width="2.4" />
                  <circle cx="42" cy="44" r="4.5" fill="#18181b" />
                  <circle cx="59" cy="44" r="7.5" fill="#ffffff" stroke="#18181b" stroke-width="2.4" />
                  <circle cx="58" cy="44" r="4.5" fill="#18181b" />
                  <path d="M44 55 Q50 61 56 55" fill="none" stroke="#18181b" stroke-width="2.5" stroke-linecap="round" />
                  <path d="M30 67 H70 L74 93 H26 Z" fill="#67e8f9" stroke="#18181b" stroke-width="2.8" stroke-linejoin="round" />
                  <polygon points="50,72 52.4,77.2 58,77.8 53.8,81.5 55.1,87 50,84.1 44.9,87 46.2,81.5 42,77.8 47.6,77.2" fill="#fde047" stroke="#18181b" stroke-width="1.6" stroke-linejoin="round" />
                </svg>
              `;
            case 'boxten':
              return `
                <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                  <rect x="20" y="16" width="60" height="52" rx="7" fill="#a855f7" stroke="#18181b" stroke-width="3" />
                  <rect x="26" y="22" width="48" height="40" rx="4" fill="none" stroke="#d8b4fe" stroke-width="2" />
                  <rect x="44" y="14" width="12" height="11" rx="2.5" fill="#e2e8f0" stroke="#18181b" stroke-width="2.4" />
                  <circle cx="39" cy="40" r="9" fill="#ffffff" stroke="#18181b" stroke-width="2.6" />
                  <circle cx="40" cy="40" r="5.5" fill="#18181b" />
                  <circle cx="61" cy="40" r="9" fill="#ffffff" stroke="#18181b" stroke-width="2.6" />
                  <circle cx="60" cy="40" r="5.5" fill="#18181b" />
                  <path d="M55 28 Q61 31 66 28" fill="none" stroke="#18181b" stroke-width="2.4" stroke-linecap="round" />
                  <path d="M43 52 Q50 58 57 52" fill="none" stroke="#18181b" stroke-width="2.6" stroke-linecap="round" />
                  <rect x="34" y="68" width="32" height="16" rx="7" fill="#6b21a8" stroke="#18181b" stroke-width="2.8" />
                  <rect x="38" y="83" width="9" height="12" rx="4" fill="#7dd3fc" stroke="#18181b" stroke-width="2.4" />
                  <rect x="53" y="83" width="9" height="12" rx="4" fill="#7dd3fc" stroke="#18181b" stroke-width="2.4" />
                </svg>
              `;
            case 'p':
            default:
              return `
                <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                  <path d="M50 26 C36 10 14 14 22 30 C26 38 40 34 50 28 C60 34 74 38 78 30 C86 14 64 10 50 26 Z" fill="#f472b6" stroke="#18181b" stroke-width="2.8" stroke-linejoin="round" />
                  <rect x="45" y="22" width="10" height="9" rx="3" fill="#fde047" stroke="#18181b" stroke-width="2.2" />
                  <circle cx="50" cy="47" r="22" fill="#a5f3fc" stroke="#18181b" stroke-width="3" />
                  <circle cx="41" cy="45" r="6.5" fill="#ffffff" stroke="#18181b" stroke-width="2.4" />
                  <circle cx="42" cy="45" r="3.8" fill="#18181b" />
                  <circle cx="59" cy="45" r="6.5" fill="#ffffff" stroke="#18181b" stroke-width="2.4" />
                  <circle cx="58" cy="45" r="3.8" fill="#18181b" />
                  <path d="M41 55 Q50 63 59 55 Z" fill="#ffffff" stroke="#18181b" stroke-width="2.4" stroke-linejoin="round" />
                  <path d="M35 68 L65 68 L74 92 L26 92 Z" fill="#f472b6" stroke="#18181b" stroke-width="3" stroke-linejoin="round" />
                </svg>
              `;
          }
        }

        switch (piece.type) {
          case 'k':
            return `
              <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                <path d="M24 26 C22 12 78 12 76 26 L82 86 L18 86 Z" fill="#5c3d2e" stroke="#09090b" stroke-width="3" stroke-linejoin="round" />
                <path d="M46 14 L50 6 L54 14" fill="#5c3d2e" stroke="#09090b" stroke-width="2.5" stroke-linejoin="round" />
                <rect x="28" y="26" width="44" height="36" rx="10" fill="#fed7aa" stroke="#09090b" stroke-width="2.8" />
                <path d="M26 24 H74 V42 L68 36 L64 43 L36 43 L32 36 L26 42 Z" fill="#5c3d2e" stroke="#09090b" stroke-width="2.5" stroke-linejoin="round" />
                <path d="M30 40 H70 L66 47 L50 44 L34 47 Z" fill="#09090b" />
                <path d="M38 51 Q50 60 62 51 Z" fill="#ffffff" stroke="#09090b" stroke-width="2.4" stroke-linejoin="round" />
                <path d="M45 52 V56 M50 52 V57 M55 52 V56" stroke="#09090b" stroke-width="2" />
                <path d="M24 62 L76 62 L82 94 L18 94 Z" fill="#fce7f3" stroke="#09090b" stroke-width="3" stroke-linejoin="round" />
                <rect x="30" y="59" width="40" height="9" rx="4" fill="#fbcfe8" stroke="#09090b" stroke-width="2.4" />
                <path d="M52 68 L58 78 L52 94" fill="none" stroke="#09090b" stroke-width="2.5" />
                <circle cx="51" cy="82" r="2.8" fill="#09090b" />
                <circle cx="26" cy="79" r="7" fill="#18181b" stroke="#09090b" stroke-width="2.5" />
              </svg>
            `;
          case 'b':
            return `
              <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                <path d="M74 34 C89 32 92 54 76 56" fill="none" stroke="#e7c6a5" stroke-width="7" stroke-linecap="round" />
                <path d="M18 22 Q52 14 80 22 L76 54 Q52 64 22 54 Z" fill="#edd0b4" stroke="#09090b" stroke-width="3" stroke-linejoin="round" />
                <path d="M22 46 Q26 55 30 48 Q32 56 35 50" fill="#09090b" />
                <path d="M65 48 Q69 57 73 49 Q75 55 77 47" fill="#09090b" />
                <circle cx="36" cy="38" r="10" fill="#f43f5e" stroke="#09090b" stroke-width="2.8" />
                <circle cx="37" cy="38" r="4.5" fill="#09090b" />
                <circle cx="37" cy="38" r="1.8" fill="#ef4444" />
                <circle cx="62" cy="38" r="10" fill="#f43f5e" stroke="#09090b" stroke-width="2.8" />
                <circle cx="61" cy="38" r="4.5" fill="#09090b" />
                <circle cx="61" cy="38" r="1.8" fill="#ef4444" />
                <path d="M38 50 Q49 59 60 50 Q49 47 38 50 Z" fill="#ffffff" stroke="#09090b" stroke-width="2.5" stroke-linejoin="round" />
                <path d="M43 49 L46 53 L49 49 L52 53 L55 49" fill="none" stroke="#09090b" stroke-width="2" />
                <path d="M32 61 L68 61 L74 84 L26 84 Z" fill="#785a40" stroke="#09090b" stroke-width="3" stroke-linejoin="round" />
                <path d="M26 74 Q36 66 44 76 Q52 64 60 76 Q68 67 74 75 L76 92 L24 92 Z" fill="#09090b" />
              </svg>
            `;
          case 'q':
            return `
              <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                <polygon points="50,4 45,22 55,22" fill="#52525b" stroke="#09090b" stroke-width="2.4" stroke-linejoin="round" />
                <rect x="40" y="21" width="20" height="5" rx="2" fill="#71717a" stroke="#09090b" stroke-width="2" />
                <rect x="30" y="26" width="40" height="38" rx="4" fill="#cbd5e1" stroke="#09090b" stroke-width="3" />
                <line x1="62" y1="31" x2="68" y2="31" stroke="#ef4444" stroke-width="3" stroke-linecap="round" />
                <line x1="62" y1="37" x2="68" y2="37" stroke="#facc15" stroke-width="3" stroke-linecap="round" />
                <line x1="62" y1="43" x2="68" y2="43" stroke="#22c55e" stroke-width="3" stroke-linecap="round" />
                <line x1="62" y1="49" x2="68" y2="49" stroke="#3b82f6" stroke-width="3" stroke-linecap="round" />
                <line x1="62" y1="55" x2="68" y2="55" stroke="#a855f7" stroke-width="3" stroke-linecap="round" />
                <ellipse cx="41" cy="41" rx="6.5" ry="8.5" fill="#ffffff" stroke="#09090b" stroke-width="2.4" />
                <ellipse cx="42" cy="41" rx="4" ry="5.5" fill="#09090b" />
                <ellipse cx="55" cy="41" rx="6.5" ry="8.5" fill="#ffffff" stroke="#09090b" stroke-width="2.4" />
                <ellipse cx="54" cy="41" rx="4" ry="5.5" fill="#09090b" />
                <path d="M38 52 Q48 61 58 52 Z" fill="#ffffff" stroke="#09090b" stroke-width="2.4" stroke-linejoin="round" />
                <path d="M44 53 V57 M49 53 V58 M53 53 V57" stroke="#09090b" stroke-width="1.8" />
                <rect x="26" y="64" width="48" height="5" rx="2" fill="#64748b" stroke="#09090b" stroke-width="2.2" />
                <path d="M28 69 L72 69 L78 94 L22 94 Z" fill="#f8fafc" stroke="#09090b" stroke-width="2.8" stroke-linejoin="round" />
                <polygon points="41,69 59,69 55,94 45,94" fill="#18181b" />
              </svg>
            `;
          case 'n':
            return `
              <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                <circle cx="46" cy="46" r="24" fill="#09090b" />
                <path d="M26 26 C14 34 14 68 18 86 L34 86 L32 28 Z" fill="#6d5cae" stroke="#09090b" stroke-width="2.8" stroke-linejoin="round" />
                <path d="M26 26 C32 8 64 8 68 26 L26 28 Z" fill="#6d5cae" stroke="#09090b" stroke-width="3" stroke-linejoin="round" />
                <rect x="25" y="24" width="44" height="6" rx="3" fill="#7c6ec0" stroke="#09090b" stroke-width="2.2" />
                <circle cx="48" cy="46" r="22" fill="#67e8f9" stroke="#09090b" stroke-width="3" />
                <path d="M35 33 Q41 36 45 33" stroke="#09090b" stroke-width="2.6" fill="none" stroke-linecap="round" />
                <ellipse cx="40" cy="44" rx="8" ry="10" fill="#f43f5e" stroke="#09090b" stroke-width="2.6" />
                <circle cx="41" cy="44" r="4.5" fill="#09090b" />
                <circle cx="41" cy="44" r="1.6" fill="#ef4444" />
                <ellipse cx="63" cy="44" rx="9" ry="13" fill="#09090b" />
                <path d="M58 44 H68 M63 37 V51" stroke="#ef4444" stroke-width="2.8" stroke-linecap="round" />
                <path d="M43 58 Q50 53 57 58 Z" fill="#ffffff" stroke="#09090b" stroke-width="2.2" stroke-linejoin="round" />
                <path d="M32 66 L68 66 L72 92 L28 92 Z" fill="#1e1b4b" stroke="#09090b" stroke-width="3" stroke-linejoin="round" />
                <path d="M24 62 Q34 52 46 60 Q48 68 36 72 L24 70 Z" fill="#09090b" />
              </svg>
            `;
          case 'r':
            return `
              <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                <path d="M38 26 L28 10 L20 20 L20 42" fill="none" stroke="#27272a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
                <circle cx="20" cy="44" r="4.5" fill="#52525b" stroke="#09090b" stroke-width="2" />
                <path d="M62 26 L74 10 L78 40" fill="none" stroke="#27272a" stroke-width="3.2" stroke-linecap="round" />
                <circle cx="78" cy="42" r="4.5" fill="#52525b" stroke="#09090b" stroke-width="2" />
                <rect x="20" y="24" width="60" height="44" rx="8" fill="#a7f3d0" stroke="#09090b" stroke-width="3" />
                <rect x="26" y="30" width="48" height="32" rx="5" fill="#09090b" />
                <circle cx="39" cy="43" r="7.5" fill="#22c55e" />
                <line x1="33" y1="43" x2="43" y2="43" stroke="#ef4444" stroke-width="2.8" stroke-linecap="round" />
                <circle cx="61" cy="43" r="7.5" fill="#22c55e" />
                <line x1="57" y1="43" x2="67" y2="43" stroke="#ef4444" stroke-width="2.8" stroke-linecap="round" />
                <path d="M33 34 L45 38 M67 34 L55 38" stroke="#22c55e" stroke-width="2.6" stroke-linecap="round" />
                <path d="M41 56 Q50 49 59 56 Z" fill="none" stroke="#22c55e" stroke-width="2.6" stroke-linejoin="round" />
                <path d="M32 70 L68 70 L72 93 L28 93 Z" fill="#bbf7d0" stroke="#09090b" stroke-width="3" stroke-linejoin="round" />
                <path d="M34 74 Q42 84 50 74 Q58 84 66 74 L68 92 L32 92 Z" fill="#09090b" />
                <polygon points="50,71 36,65 36,77" fill="#4ade80" stroke="#09090b" stroke-width="2.2" />
                <polygon points="50,71 64,65 64,77" fill="#4ade80" stroke="#09090b" stroke-width="2.2" />
              </svg>
            `;
          case 'p':
          default:
            return `
              <svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">
                <path d="M28 66 L16 58 M72 66 L84 74" stroke="#ef4444" stroke-width="5" stroke-linecap="round" />
                <path d="M38 78 L34 94 M62 78 L66 94" stroke="#3b82f6" stroke-width="6" stroke-linecap="round" />
                <rect x="34" y="62" width="32" height="22" rx="8" fill="#cbd5e1" stroke="#09090b" stroke-width="2.8" />
                <rect x="22" y="16" width="56" height="48" rx="6" fill="#cbd5e1" stroke="#09090b" stroke-width="3" />
                <circle cx="38" cy="34" r="10.5" fill="#ffffff" stroke="#09090b" stroke-width="2.6" />
                <circle cx="39" cy="34" r="6.5" fill="#09090b" />
                <circle cx="30" cy="46" r="4" fill="#64748b" />
                <path d="M31 53 Q42 60 52 53 Z" fill="#ffffff" stroke="#09090b" stroke-width="2.4" stroke-linejoin="round" />
                <path d="M39 54 V57 M45 54 V57" stroke="#09090b" stroke-width="1.8" />
                <rect x="51" y="21" width="23" height="39" rx="3" fill="#64748b" stroke="#09090b" stroke-width="2.5" />
                <rect x="55" y="32" width="4" height="16" rx="1.5" fill="#18181b" />
                <circle cx="70" cy="27" r="1.8" fill="#18181b" />
                <circle cx="70" cy="40" r="1.8" fill="#18181b" />
                <circle cx="70" cy="54" r="1.8" fill="#18181b" />
              </svg>
            `;
        }
      }

      function cloneBoard(board) {
        return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
      }

      // Король — неприкосновенная фигура обеих фракций.
      // Денди и Делайла используют type 'k'; Горди — особый король 'gourdy'.
      function isKingPiece(piece) {
        return Boolean(piece && (piece.type === 'k' || piece.type === 'gourdy' || piece.isKing === true || piece.role === 'king'));
      }

      function findKing(board, color) {
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const p = board[r][c];
            if (p && p.color === color && (p.type === 'k' || p.type === 'gourdy')) {
              return { r, c };
            }
          }
        }
        return null;
      }

      function isSquareAttacked(board, targetR, targetC, attackerColor) {
        const pawnDir = attackerColor === 'w' ? -1 : 1;
        const pr = targetR - pawnDir;
        if (pr >= 0 && pr < 8) {
          for (const dc of [-1, 1]) {
            const pc = targetC + dc;
            if (pc >= 0 && pc < 8) {
              const p = board[pr][pc];
              if (p && p.color === attackerColor && (p.type === 'p' || p.type === 'gigi')) return true;
            }
          }
        }

        const knightJumps = [
          [-2, -1], [-2, 1], [-1, -2], [-1, 2],
          [1, -2], [1, 2], [2, -1], [2, 1]
        ];
        for (const [dr, dc] of knightJumps) {
          const nr = targetR + dr;
          const nc = targetC + dc;
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const p = board[nr][nc];
            if (p && p.color === attackerColor && p.type === 'n') return true;
          }
        }

        const bobetteOffsets = [
          [-2, -1], [-2, 1], [-1, -2], [-1, 2],
          [1, -2], [1, 2], [2, -1], [2, 1],
          [-1, 0], [1, 0], [0, -1], [0, 1]
        ];
        for (const [dr, dc] of bobetteOffsets) {
          const nr = targetR + dr;
          const nc = targetC + dc;
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const p = board[nr][nc];
            if (p && p.color === attackerColor && p.type === 'bobette') return true;
          }
        }

        // Атака королей, Горди и Джинджер (вокруг себя на 1 клетку)
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const kr = targetR + dr;
            const kc = targetC + dc;
            if (kr >= 0 && kr < 8 && kc >= 0 && kc < 8) {
              const p = board[kr][kc];
              if (
                p &&
                p.color === attackerColor &&
                (p.type === 'k' || p.type === 'gourdy' || p.type === 'ginger')
              ) {
                return true;
              }
            }
          }
        }

        const straightDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (const [dr, dc] of straightDirs) {
          let r = targetR + dr;
          let c = targetC + dc;
          let dist = 1;
          while (r >= 0 && r < 8 && c >= 0 && c < 8) {
            const p = board[r][c];
            if (p) {
              if (p.color === attackerColor) {
                if (p.type === 'r' || p.type === 'q' || p.type === 'ginger') return true;
                if (p.type === 'bessie' && dist >= 2) return true;
              }
              break;
            }
            r += dr;
            c += dc;
            dist++;
          }
        }

        const forward = attackerColor === 'w' ? -1 : 1;
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const p = board[r][c];
            if (!p || p.color !== attackerColor) continue;
            if (p.type === 'gourdy') {
              if (targetR === r && Math.abs(targetC - c) === 1) return true;
            } else if (p.type === 'bessie') {
              if (targetC === c && (targetR === r + forward || targetR === r - forward)) return true;
            } else if (p.type === 'sprout') {
              if (
                (targetR === r + forward && Math.abs(targetC - c) <= 1) ||
                (targetR === r - forward && targetC === c)
              ) {
                return true;
              }
            } else if (p.type === 'boxten') {
              for (const dc of [-1, 1]) {
                const r1 = r + forward;
                const c1 = c + dc;
                if (r1 === targetR && c1 === targetC) return true;
                if (r1 >= 0 && r1 < 8 && c1 >= 0 && c1 < 8 && !board[r1][c1]) {
                  if (r + forward * 2 === targetR && c + dc * 2 === targetC) return true;
                }
              }
            } else if (p.type === 'brusha') {
              if (targetR === r && Math.abs(targetC - c) === 1) return true;
              const r1 = r + forward;
              if (r1 === targetR && c === targetC) return true;
              if (r1 >= 0 && r1 < 8 && !board[r1][c]) {
                if (r + forward * 2 === targetR && c === targetC) return true;
              }
            }
          }
        }

        const diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
        for (const [dr, dc] of diagDirs) {
          let r = targetR + dr;
          let c = targetC + dc;
          let dist = 1;
          while (r >= 0 && r < 8 && c >= 0 && c < 8) {
            const p = board[r][c];
            if (p) {
              if (p.color === attackerColor) {
                if (p.type === 'b' || p.type === 'q') return true;
                if (p.type === 'bessie' && dist >= 2) return true;
              }
              break;
            }
            r += dr;
            c += dc;
            dist++;
          }
        }

        // Особые атаки новых Твистедов: Длинная Шелли и Пеббл.
        for (let sr = 0; sr < 8; sr++) for (let sc = 0; sc < 8; sc++) {
          const p = board[sr][sc];
          if (!p || p.color !== attackerColor) continue;
          if (p.type === 'longShelly') {
            if (targetC === sc && targetR !== sr) {
              const step = targetR > sr ? 1 : -1;
              let clear = true;
              for (let rr = sr + step; rr !== targetR; rr += step) if (board[rr][sc]) { clear = false; break; }
              if (clear) return true;
            }
            const forwardStep = p.color === 'w' ? -1 : 1;
            if (Math.abs(targetC - sc) === 2 && (targetR === sr || targetR === sr + forwardStep)) return true;
          } else if (p.type === 'lostTisha') {
            // Тиша бьёт ровно на две клетки по прямой, если промежуточная клетка свободна.
            const dr = targetR - sr, dc = targetC - sc;
            if (((Math.abs(dr) === 2 && dc === 0) || (Math.abs(dc) === 2 && dr === 0)) &&
                !board[sr + dr / 2][sc + dc / 2]) return true;
          } else if (p.type === 'facelessShrimpo') {
            // Шримпо атакует соседние клетки во всех направлениях, кроме шага назад.
            const dr = targetR - sr, dc = targetC - sc;
            const backward = p.color === 'b' ? dr === -1 : dr === 1;
            if (Math.max(Math.abs(dr), Math.abs(dc)) === 1 && (dr !== 0 || dc !== 0) && !backward) return true;
          } else if (p.type === 'twistedPebble') {
            if (targetR === sr || targetC === sc) {
              const dr = Math.sign(targetR - sr), dc = Math.sign(targetC - sc);
              let rr = sr + dr, cc = sc + dc, clear = true;
              while (rr !== targetR || cc !== targetC) { if (board[rr][cc]) { clear = false; break; } rr += dr; cc += dc; }
              if (clear) return true;
            }
            if (Math.max(Math.abs(targetR - sr), Math.abs(targetC - sc)) === 2) return true;
          }
        }
        return false;
      }

      function getPseudoLegalMoves(board, r, c, castlingState, enPassantTarget, ruleState = state) {
        const piece = board[r][c];
        if (!piece) return [];
        const moves = [];
        const color = piece.color;
        const enemy = color === 'w' ? 'b' : 'w';

        if (piece.type === 'p' || piece.type === 'gigi') {
          const dir = color === 'w' ? -1 : 1;
          const startRow = color === 'w' ? 6 : 1;
          const promoRow = color === 'w' ? 0 : 7;

          const fr = r + dir;
          if (fr >= 0 && fr < 8 && !board[fr][c]) {
            if (fr === promoRow) {
              moves.push({ r: fr, c, promotion: true });
            } else {
              moves.push({ r: fr, c });
              const dr2 = r + dir * 2;
              if (r === startRow && !board[dr2][c]) {
                moves.push({ r: dr2, c, isDoublePawn: true });
              }
            }
          }

          if (piece.type === 'gigi') {
            const br = r - dir;
            if (br >= 0 && br < 8 && !board[br][c]) {
              moves.push({ r: br, c });
            }
          }

          for (const dc of [-1, 1]) {
            const nc = c + dc;
            if (fr >= 0 && fr < 8 && nc >= 0 && nc < 8) {
              const target = board[fr][nc];
              if (target && target.color === enemy) {
                moves.push({ r: fr, c: nc, promotion: fr === promoRow });
              } else if (
                enPassantTarget &&
                enPassantTarget.r === fr &&
                enPassantTarget.c === nc
              ) {
                moves.push({ r: fr, c: nc, isEnPassant: true });
              }
            }
          }
        } else if (piece.type === 'longShelly') {
          // Длинная Шелли: вертикальная ладья + 4 прыжка через одну клетку по горизонтали.
          for (const dr of [-1, 1]) {
            let nr = r + dr;
            while (nr >= 0 && nr < 8) {
              const target = board[nr][c];
              if (!target) moves.push({ r: nr, c });
              else { if (target.color === enemy) moves.push({ r: nr, c }); break; }
              nr += dr;
            }
          }
          const forward = color === 'w' ? -1 : 1;
          for (const dc of [-2, 2]) for (const dr of [0, forward]) {
            const nr = r + dr, nc = c + dc;
            if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
            const target = board[nr][nc];
            if (!target || target.color === enemy) moves.push({ r: nr, c: nc });
          }
        } else if (piece.type === 'twistedPebble') {
          // Пеббл: ходы ладьи плюс прыжок на 16 клеток внешнего кольца радиуса 2.
          for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
            let nr = r + dr, nc = c + dc;
            while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
              const target = board[nr][nc];
              if (!target) moves.push({ r: nr, c: nc });
              else { if (target.color === enemy) moves.push({ r: nr, c: nc }); break; }
              nr += dr; nc += dc;
            }
          }
          for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
            if (Math.max(Math.abs(dr), Math.abs(dc)) !== 2) continue;
            const nr = r + dr, nc = c + dc;
            if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
            const target = board[nr][nc];
            if (!target || target.color === enemy) moves.push({ r: nr, c: nc });
          }
        } else if (piece.type === 'lostTisha') {
          for (const [dr, dc] of [[-2,0],[2,0],[0,-2],[0,2]]) {
            const nr = r + dr, nc = c + dc;
            if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
            const mr = r + dr / 2, mc = c + dc / 2;
            if (board[mr][mc]) continue;
            const target = board[nr][nc];
            if (!target || target.color === enemy) moves.push({ r: nr, c: nc });
          }
        } else if (piece.type === 'facelessShrimpo') {
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (dr === 0 && dc === 0) continue;
              if ((piece.color === 'b' && dr === -1) || (piece.color === 'w' && dr === 1)) continue; // запрещён ход назад относительно стороны
              const nr = r + dr, nc = c + dc;
              if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
              const target = board[nr][nc];
              if (!target || target.color === enemy) moves.push({ r: nr, c: nc });
            }
          }
        } else if (piece.type === 'n') {
          const jumps = [
            [-2, -1], [-2, 1], [-1, -2], [-1, 2],
            [1, -2], [1, 2], [2, -1], [2, 1]
          ];
          for (const [dr, dc] of jumps) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
              const target = board[nr][nc];
              if (!target || target.color === enemy) {
                moves.push({ r: nr, c: nc });
              }
            }
          }
        } else if (piece.type === 'bobette') {
          const circleOffsets = [
            [-2, -1], [-2, 1], [-1, -2], [-1, 2],
            [1, -2], [1, 2], [2, -1], [2, 1],
            [-1, 0], [1, 0], [0, -1], [0, 1]
          ];
          for (const [dr, dc] of circleOffsets) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
              const target = board[nr][nc];
              if (!target || target.color === enemy) {
                if (!moves.some((m) => m.r === nr && m.c === nc)) {
                  moves.push({ r: nr, c: nc });
                }
              }
            }
          }
        } else if (piece.type === 'ginger') {
          // Джинджер: как ладья по вертикали и горизонтали + вокруг себя как король (1 клетка в 8 сторон)
          const straightDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
          for (const [dr, dc] of straightDirs) {
            let nr = r + dr;
            let nc = c + dc;
            while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
              const target = board[nr][nc];
              if (!target) {
                if (!moves.some((m) => m.r === nr && m.c === nc)) {
                  moves.push({ r: nr, c: nc });
                }
              } else {
                if (target.color === enemy && !moves.some((m) => m.r === nr && m.c === nc)) {
                  moves.push({ r: nr, c: nc });
                }
                break;
              }
              nr += dr;
              nc += dc;
            }
          }

          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (dr === 0 && dc === 0) continue;
              const nr = r + dr;
              const nc = c + dc;
              if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
                const target = board[nr][nc];
                if (!target || target.color === enemy) {
                  if (!moves.some((m) => m.r === nr && m.c === nc)) {
                    moves.push({ r: nr, c: nc });
                  }
                }
              }
            }
          }
        } else if (piece.type === 'b' || piece.type === 'r' || piece.type === 'q') {
          const dirs = [];
          if (piece.type === 'b' || piece.type === 'q') {
            dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
          }
          if (piece.type === 'r' || piece.type === 'q') {
            dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
          }
          for (const [dr, dc] of dirs) {
            let nr = r + dr;
            let nc = c + dc;
            while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
              const target = board[nr][nc];
              if (!target) {
                moves.push({ r: nr, c: nc });
              } else {
                if (target.color === enemy) {
                  moves.push({ r: nr, c: nc });
                }
                break;
              }
              nr += dr;
              nc += dc;
            }
          }
        } else if (piece.type === 'bessie') {
          const allDirs = [
            [-1, -1], [-1, 1], [1, -1], [1, 1],
            [-1, 0], [1, 0], [0, -1], [0, 1]
          ];
          for (const [dr, dc] of allDirs) {
            let nr = r + dr;
            let nc = c + dc;
            let dist = 1;
            while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
              const target = board[nr][nc];
              if (dist >= 2) {
                if (!target) {
                  moves.push({ r: nr, c: nc });
                } else {
                  if (target.color === enemy) {
                    moves.push({ r: nr, c: nc });
                  }
                  break;
                }
              } else if (target) {
                break;
              }
              nr += dr;
              nc += dc;
              dist++;
            }
          }

          const dir = color === 'w' ? -1 : 1;
          for (const fr of [r + dir, r - dir]) {
            if (fr >= 0 && fr < 8) {
              const target = board[fr][c];
              if (!target || target.color === enemy) {
                if (!moves.some((m) => m.r === fr && m.c === c)) {
                  moves.push({ r: fr, c });
                }
              }
            }
          }

          if (!ruleState.bessieAteAllyOnce && !ruleState.bessiePendingReturnPiece) {
            for (let ar = 0; ar < 8; ar++) {
              for (let ac = 0; ac < 8; ac++) {
                if (ar === r && ac === c) continue;
                const ally = board[ar][ac];
                if (ally && ally.color === color && ally.type !== 'k' && ally.type !== 'gourdy') {
                  moves.push({ r: ar, c: ac, isAllyCapture: true });
                }
              }
            }
          }
        } else if (piece.type === 'k' || piece.type === 'gourdy') {
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (dr === 0 && dc === 0) continue;
              const nr = r + dr;
              const nc = c + dc;
              if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
                const target = board[nr][nc];
                if (!target || target.color === enemy) {
                  moves.push({ r: nr, c: nc });
                }
              }
            }
          }

          if (piece.type === 'gourdy') {
            for (const dc of [-1, 1]) {
              const nc = c + dc;
              if (nc >= 0 && nc < 8) {
                const target = board[r][nc];
                if (!target || target.color === enemy) {
                  if (!moves.some((m) => m.r === r && m.c === nc)) {
                    moves.push({ r, c: nc });
                  }
                }
              }
            }
          }

          const homeRow = color === 'w' ? 7 : 0;
          const canKingSide = color === 'w' ? castlingState.wK : castlingState.bK;
          const canQueenSide = color === 'w' ? castlingState.wQ : castlingState.bQ;

          if (r === homeRow && c === 4 && !isSquareAttacked(board, r, 4, enemy)) {
            const kingSideRook = board[r][7];
          const queenSideRook = board[r][0];
          const canCastleWith = (rook) =>
            Boolean(rook && rook.color === color &&
              ['r', 'brusha', 'ginger'].includes(rook.type));

          if (
              canKingSide &&
              canCastleWith(kingSideRook) &&
              !board[r][5] &&
              !board[r][6] &&
              !isSquareAttacked(board, r, 5, enemy) &&
              !isSquareAttacked(board, r, 6, enemy)
            ) {
              moves.push({ r, c: 6, isCastle: 'K' });
            }
            if (
              canQueenSide &&
              canCastleWith(queenSideRook) &&
              !board[r][3] &&
              !board[r][2] &&
              !board[r][1] &&
              !isSquareAttacked(board, r, 3, enemy) &&
              !isSquareAttacked(board, r, 2, enemy)
            ) {
              moves.push({ r, c: 2, isCastle: 'Q' });
            }
          }
        } else if (piece.type === 'sprout') {
          const dir = color === 'w' ? -1 : 1;
          const offsets = [
            [dir, -1],
            [dir, 0],
            [dir, 1],
            [-dir, 0]
          ];
          for (const [dr, dc] of offsets) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
              const target = board[nr][nc];
              if (!target || target.color === enemy) {
                moves.push({ r: nr, c: nc });
              }
            }
          }
        } else if (piece.type === 'boxten') {
          const dir = color === 'w' ? -1 : 1;
          const promoRow = color === 'w' ? 0 : 7;
          for (const dc of [-1, 1]) {
            for (let step = 1; step <= 2; step++) {
              const nr = r + dir * step;
              const nc = c + dc * step;
              if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) break;
              const target = board[nr][nc];
              if (!target) {
                moves.push({ r: nr, c: nc, promotion: nr === promoRow, promoNoBishop: true });
              } else {
                if (target.color === enemy) {
                  moves.push({ r: nr, c: nc, promotion: nr === promoRow, promoNoBishop: true });
                }
                break;
              }
            }
          }
        } else if (piece.type === 'brusha') {
          const dir = color === 'w' ? -1 : 1;
          for (let step = 1; step <= 2; step++) {
            const nr = r + dir * step;
            if (nr < 0 || nr >= 8) break;
            const target = board[nr][c];
            if (!target) {
              moves.push({ r: nr, c });
            } else {
              if (target.color === enemy) {
                moves.push({ r: nr, c });
              }
              break;
            }
          }
          for (const dc of [-1, 1]) {
            const nc = c + dc;
            if (nc >= 0 && nc < 8) {
              const target = board[r][nc];
              if (!target || target.color === enemy) {
                moves.push({ r, c: nc });
              }
            }
          }
        }

        // Ни одна фигура (включая специальные и магазинные) не может
        // получить клетку, занятую вражеским королём.
        return moves.filter((move) => {
          const target = board[move.r]?.[move.c];
          return !target || target.color === color || !isKingPiece(target);
        });
      }

      function applyMoveToState(board, from, move, castlingState, promoChoice = 'q') {
        const nextBoard = cloneBoard(board);
        const nextCastling = { ...castlingState };
        let nextEnPassant = null;
        let capturedPiece = null;
        let capturedAlly = null;

        const movingPiece = nextBoard[from.r][from.c];
        const destinationPiece = nextBoard[move.r]?.[move.c];
        // Защитная проверка на уровне применения хода: даже если ход
        // попадёт сюда в обход генератора, король останется на доске.
        if (destinationPiece && destinationPiece.color !== movingPiece?.color && isKingPiece(destinationPiece)) {
          return {
            board: cloneBoard(board),
            castling: nextCastling,
            enPassant: null,
            capturedPiece: null,
            capturedAlly: null,
            invalidKingCapture: true
          };
        }
        nextBoard[from.r][from.c] = null;

        if (move.isAllyCapture) {
          capturedAlly = nextBoard[move.r][move.c];
          nextBoard[move.r][move.c] = movingPiece;
          return {
            board: nextBoard,
            castling: nextCastling,
            enPassant: nextEnPassant,
            capturedPiece: null,
            capturedAlly
          };
        }

        if (move.isEnPassant) {
          const capturedRow = from.r;
          const capturedCol = move.c;
          capturedPiece = nextBoard[capturedRow][capturedCol];
          nextBoard[capturedRow][capturedCol] = null;
        } else if (nextBoard[move.r][move.c]) {
          capturedPiece = nextBoard[move.r][move.c];
        }

        if (move.isCastle) {
          const row = from.r;
          if (move.isCastle === 'K') {
            nextBoard[row][5] = nextBoard[row][7];
            nextBoard[row][7] = null;
          } else if (move.isCastle === 'Q') {
            nextBoard[row][3] = nextBoard[row][0];
            nextBoard[row][0] = null;
          }
        }

        const placedPiece = move.promotion
          ? { color: movingPiece.color, type: promoChoice }
          : movingPiece;
        nextBoard[move.r][move.c] = placedPiece;

        if (move.isDoublePawn) {
          nextEnPassant = {
            r: (from.r + move.r) / 2,
            c: from.c
          };
        }

        if (movingPiece.type === 'k' || movingPiece.type === 'gourdy') {
          if (movingPiece.color === 'w') {
            nextCastling.wK = false;
            nextCastling.wQ = false;
          } else {
            nextCastling.bK = false;
            nextCastling.bQ = false;
          }
        }
        if (movingPiece.type === 'r' || movingPiece.type === 'brusha' || movingPiece.type === 'ginger') {
          if (from.r === 7 && from.c === 7) nextCastling.wK = false;
          if (from.r === 7 && from.c === 0) nextCastling.wQ = false;
          if (from.r === 0 && from.c === 7) nextCastling.bK = false;
          if (from.r === 0 && from.c === 0) nextCastling.bQ = false;
        }
        if (move.r === 7 && move.c === 7) nextCastling.wK = false;
        if (move.r === 7 && move.c === 0) nextCastling.wQ = false;
        if (move.r === 0 && move.c === 7) nextCastling.bK = false;
        if (move.r === 0 && move.c === 0) nextCastling.bQ = false;

        return {
          board: nextBoard,
          castling: nextCastling,
          enPassant: nextEnPassant,
          capturedPiece,
          capturedAlly
        };
      }

      function getLegalMoves(board, r, c, castlingState, enPassantTarget, ignoreIchorStun = false) {
        const piece = board[r][c];
        if (!piece) return [];
        if (!ignoreIchorStun && board === state.board && isIchorStunnedAt(r, c, piece)) return [];

        const pseudoMoves = getPseudoLegalMoves(board, r, c, castlingState, enPassantTarget);
        const legalMoves = [];

        for (const move of pseudoMoves) {
          const target = board[move.r]?.[move.c];
          if (target && target.color !== piece.color && isKingPiece(target)) continue;
          const sim = applyMoveToState(board, { r, c }, move, castlingState, 'q');
          const kingPos = findKing(sim.board, piece.color);
          const enemyColor = piece.color === 'w' ? 'b' : 'w';

          if (!kingPos || !isSquareAttacked(sim.board, kingPos.r, kingPos.c, enemyColor)) {
            legalMoves.push(move);
          }
        }

        if (piece.color === 'w' && piece.type === 'sprout' && state.sproutMustCapture) {
          const captureMoves = legalMoves.filter(
            (m) => Boolean(board[m.r][m.c]) || Boolean(m.isEnPassant)
          );
          if (captureMoves.length > 0) {
            return captureMoves;
          }
        }

        return legalMoves;
      }

      function doesSproutHaveForcedCapture() {
        if (!state.sproutMustCapture || state.turn !== 'w') return false;
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const p = state.board[r][c];
            if (p && p.color === 'w' && p.type === 'sprout') {
              const moves = getLegalMoves(state.board, r, c, state.castling, state.enPassant);
              if (moves.some((m) => Boolean(state.board[m.r][m.c]) || Boolean(m.isEnPassant))) {
                return true;
              }
            }
          }
        }
        return false;
      }

      function getGigiSpawnPool() {
        const pool = [];
        const presentTypes = new Set();
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const cell = state.board[r][c];
            if (cell && cell.color === 'w' && cell.type !== 'k' && cell.type !== 'gourdy') {
              presentTypes.add(cell.type);
            }
          }
        }

        const candidateTypes = ['q', 'bessie', 'b', 'sprout', 'n', 'bobette', 'r', 'ginger', 'brusha', 'p', 'gigi', 'boxten'];
        candidateTypes.forEach((t) => {
          if (t === 'k' || t === 'gourdy') return;
          if (t === 'bessie' && !(rosterState.unlocked.bessie && rosterState.useBessie)) return;
          if (t === 'q' && rosterState.useBessie) return;
          if (t === 'bobette' && !(rosterState.unlocked.bobette && rosterState.useBobette)) return;
          if (t === 'n' && rosterState.useBobette) return;
          if (t === 'sprout' && (!rosterState.unlocked.sprout || rosterState.sproutSlot === 'none')) return;
          if (t === 'ginger' && !(rosterState.unlocked.ginger && rosterState.useGinger)) return;
          if (t === 'brusha' && (rosterState.useGinger || !rosterState.unlocked.brusha || rosterState.brushaSlot === 'none')) return;
          if (t === 'gigi' && !(rosterState.unlocked.gigi && rosterState.useGigi)) return;
          if (t === 'boxten' && (!rosterState.unlocked.boxten || rosterState.boxtenMode === 'none')) return;

          if (presentTypes.has(t)) {
            pool.push({ color: 'w', type: t });
          }
        });

        return pool;
      }

      function openGigiSpawnModal(targetSquare, onComplete) {
        const pool = getGigiSpawnPool();
        if (pool.length === 0 || !targetSquare || state.board[targetSquare.r][targetSquare.c]) {
          onComplete();
          return;
        }

        state.pendingGigiPrompt = { square: targetSquare, pool, onComplete };
        gigiModalDesc.textContent =
          `Гиги съела 3 чужие фигуры! Вытащить фигуру на клетку ${FILES[targetSquare.c]}${8 - targetSquare.r}?`;
        gigiModal.classList.remove('hidden');
        gigiModal.classList.add('flex');
      }

      function closeGigiSpawnModal() {
        state.pendingGigiPrompt = null;
        gigiModal.classList.add('hidden');
        gigiModal.classList.remove('flex');
      }

      function openSproutReviveModal(onComplete) {
        const candidates = state.captured.b.filter((p) => p.type !== 'sprout');
        if (candidates.length === 0) {
          onComplete();
          return;
        }

        const emptySlots = [];
        for (const r of [7, 6, 5, 4]) {
          for (let c = 0; c < 8; c++) {
            if (!state.board[r][c]) emptySlots.push({ r, c });
          }
        }
        if (emptySlots.length === 0) {
          onComplete();
          return;
        }

        state.pendingRevive = { candidates };
        reviveChoicesEl.innerHTML = '';

        candidates.forEach((cand, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className =
            'p-2 rounded-xl bg-[#2c1507] hover:bg-[#46210a] border border-rose-400/60 flex flex-col items-center justify-center cursor-pointer transition';
          btn.innerHTML = getPieceSVG(cand, 'w-11 h-11');
          btn.addEventListener('click', () => {
            const targetCell = emptySlots[0];
            state.board[targetCell.r][targetCell.c] = { color: cand.color, type: cand.type };
            state.captured.b.splice(idx, 1);
            if (state.mode === 'friend' || (state.mode === 'bot' && state.playerFaction === 'toons')) recordMasteryProgress('sprout', 'revives');
            state.pendingRevive = null;
            reviveModal.classList.add('hidden');
            reviveModal.classList.remove('flex');
            SoundFX.buy();
            statusBannerEl.textContent = `Спраут возродил союзника на клетке ${FILES[targetCell.c]}${8 - targetCell.r}!`;
            onComplete();
          });
          reviveChoicesEl.appendChild(btn);
        });

        reviveModal.classList.remove('hidden');
        reviveModal.classList.add('flex');
      }

      function hasAnyLegalMove(board, color, castlingState, enPassantTarget, ignoreIchorStun = false) {
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const p = board[r][c];
            if (p && p.color === color) {
              if (getLegalMoves(board, r, c, castlingState, enPassantTarget, ignoreIchorStun).length > 0) {
                return true;
              }
            }
          }
        }
        return false;
      }

      function spawnBlackFlakeBurst(xPx, yPx) {
        const optimizationLevel = getPerformanceLevel();
        const flakeCount = optimizationLevel === 'full' ? 0 : optimizationLevel === 'medium' ? 5 : optimizationLevel === 'light' ? 12 : 24;
        for (let i = 0; i < flakeCount; i++) {
          const flake = document.createElement('span');
          flake.className = 'black-flake';

          const size = 6 + Math.random() * 9;
          const angle = (Math.PI * 2 * i) / flakeCount + (Math.random() - 0.5) * 0.45;
          const dist = 28 + Math.random() * 68;
          const tx = Math.cos(angle) * dist;
          const ty = Math.sin(angle) * dist + 14;
          const rot = (Math.random() - 0.5) * 540;
          const dur = (1.1 + Math.random() * 0.75).toFixed(2) + 's';

          flake.style.width = `${size}px`;
          flake.style.height = `${size * (0.65 + Math.random() * 0.6)}px`;
          flake.style.left = `${xPx}px`;
          flake.style.top = `${yPx}px`;
          flake.style.borderRadius = `${Math.random() > 0.5 ? '3px' : '999px'}`;
          flake.style.setProperty('--tx', `${tx.toFixed(1)}px`);
          flake.style.setProperty('--ty', `${ty.toFixed(1)}px`);
          flake.style.setProperty('--rot', `${rot.toFixed(0)}deg`);
          flake.style.setProperty('--dur', dur);

          boardFxLayer.appendChild(flake);
          setTimeout(() => {
            flake.remove();
          }, 2000);
        }
      }

      function animatePieceMove(from, move, onComplete) {
        const movingPiece = state.board[from.r][from.c];
        if (!movingPiece) {
          onComplete();
          return;
        }
        if (getPerformanceLevel() === 'full') {
          onComplete();
          return;
        }

        const boardRect = boardEl.getBoundingClientRect();
        if (!boardRect.width || !boardRect.height) {
          onComplete();
          return;
        }

        const cellW = boardRect.width / 8;
        const cellH = boardRect.height / 8;

        const startX = from.c * cellW;
        const startY = from.r * cellH;
        const endX = move.c * cellW;
        const endY = move.r * cellH;

        const isEnemyCapture =
          Boolean(state.board[move.r][move.c] && state.board[move.r][move.c].color !== movingPiece.color) ||
          Boolean(move.isEnPassant);

        state.isAnimatingMove = true;
        state.selected = null;
        state.legalMoves = [];
        state.hiddenDestSquare = { r: move.r, c: move.c };
        renderBoard();

        const startIdx = from.r * 8 + from.c;
        const startCellBtn = boardEl.children[startIdx];
        if (startCellBtn) {
          const startSvg = startCellBtn.querySelector('.piece-svg');
          if (startSvg) startSvg.style.visibility = 'hidden';
        }

        const ghost = document.createElement('div');
        ghost.className = 'moving-piece-ghost';
        ghost.style.width = `${cellW}px`;
        ghost.style.height = `${cellH}px`;
        ghost.style.left = '0px';
        ghost.style.top = '0px';
        ghost.style.transform = `translate3d(${startX}px, ${startY}px, 0)`;
        ghost.innerHTML = getPieceSVG(movingPiece);
        boardFxLayer.appendChild(ghost);

        const optimizationLevel = getPerformanceLevel();
        const durationMs = optimizationLevel === 'medium' ? 110 : optimizationLevel === 'light' ? 185 : 240;
        const startTime = performance.now();

        function step(now) {
          const elapsed = now - startTime;
          const t = Math.min(1, elapsed / durationMs);
          const eased = 1 - Math.pow(1 - t, 3);

          const curX = startX + (endX - startX) * eased;
          const curY = startY + (endY - startY) * eased;
          ghost.style.transform = `translate3d(${curX}px, ${curY}px, 0)`;

          if (t < 1) {
            requestAnimationFrame(step);
          } else {
            ghost.remove();
            state.isAnimatingMove = false;
            state.hiddenDestSquare = null;

            if (isEnemyCapture) {
              SoundFX.capture();
              const centerX = endX + cellW / 2;
              const centerY = endY + cellH / 2;
              spawnBlackFlakeBurst(centerX, centerY);
            } else {
              SoundFX.move();
            }

            onComplete();
          }
        }

        requestAnimationFrame(step);
      }

      function playElevatorTransition(onMidpoint, onFinish) {
        if (state.isAnimatingElevator) return;
        state.isAnimatingElevator = true;

        elevatorOverlay.classList.remove('hidden');
        elevatorDoor.classList.remove('elevator-animating');
        void elevatorDoor.offsetWidth;
        elevatorDoor.classList.add('elevator-animating');

        setTimeout(() => {
          if (typeof onMidpoint === 'function') onMidpoint();
        }, 900);

        setTimeout(() => {
          elevatorDoor.classList.remove('elevator-animating');
          elevatorOverlay.classList.add('hidden');
          state.isAnimatingElevator = false;
          if (typeof onFinish === 'function') onFinish();
        }, 2350);
      }

      let matchRepairRaf = null;
      let matchRepairPos = 0;
      let matchRepairDir = 1;
      let matchRepairHits = 0;
      let matchRepairSafe = 0;
      let matchRepairGold = 0;
      let matchRepairLastFrame = 0;

      function openMatchRepairModal() {
        const modal = document.getElementById('match-repair-modal');
        matchRepairHits = 0; matchRepairPos = 0; matchRepairDir = 1; matchRepairLastFrame = performance.now();
        matchRepairSafe = 30 + Math.random() * 45;
        matchRepairGold = matchRepairSafe + 8 + Math.random() * 10;
        document.getElementById('match-repair-safe').style.left = matchRepairSafe + '%';
        document.getElementById('match-repair-safe').style.width = '28%';
        document.getElementById('match-repair-gold').style.left = matchRepairGold + '%';
        document.getElementById('match-repair-gold').style.width = '7%';
        document.getElementById('match-repair-progress').textContent = 'Успешные импульсы: 0/3';
        document.getElementById('match-repair-hint').textContent = 'Поймай импульс в золотой или зелёной зоне.';
        modal.classList.remove('hidden'); modal.classList.add('flex');
        const tick = (now) => {
          if (modal.classList.contains('hidden')) { matchRepairRaf = null; return; }
          const dt = Math.min(.05, (now - matchRepairLastFrame) / 1000); matchRepairLastFrame = now;
          matchRepairPos += matchRepairDir * 82 * dt;
          if (matchRepairPos >= 100) { matchRepairPos = 100; matchRepairDir = -1; }
          if (matchRepairPos <= 0) { matchRepairPos = 0; matchRepairDir = 1; }
          document.getElementById('match-repair-needle').style.left = `calc(${matchRepairPos}% - 2px)`;
          matchRepairRaf = requestAnimationFrame(tick);
        };
        if (matchRepairRaf) cancelAnimationFrame(matchRepairRaf);
        matchRepairRaf = requestAnimationFrame(tick);
      }

      function finishMatchRepair() {
        const modal = document.getElementById('match-repair-modal');
        modal.classList.add('hidden'); modal.classList.remove('flex');
        if (matchRepairRaf) cancelAnimationFrame(matchRepairRaf); matchRepairRaf = null;
        SoundFX.powerOn();
        rosterState.ichor += 1;
        rosterState.machinesRepaired += 1;
        saveProgress();
        statusBannerEl.textContent = 'Машина починена! +1 Ихор. Партия продолжается.';
        renderBoard();
        if (state.mode === 'bot' && state.turn === 'b' && !state.gameOver) {
          state.isBotThinking = true; updateStatusUI(); setTimeout(makeBotMove, 420);
        }
      }

      function hitMatchRepair() {
        const inGold = matchRepairPos >= matchRepairGold && matchRepairPos <= matchRepairGold + 7;
        const inSafe = matchRepairPos >= matchRepairSafe && matchRepairPos <= matchRepairSafe + 28;
        if (inGold) { matchRepairHits += 2; SoundFX.buy(); document.getElementById('match-repair-hint').textContent = 'Идеально! Золотой импульс!'; }
        else if (inSafe) { matchRepairHits += 1; SoundFX.move(); document.getElementById('match-repair-hint').textContent = 'Хорошо! Импульс пойман.'; }
        else { SoundFX.fail(); document.getElementById('match-repair-hint').textContent = 'Мимо! Попробуй ещё раз.'; }
        document.getElementById('match-repair-progress').textContent = `Успешные импульсы: ${Math.min(3, matchRepairHits)}/3`;
        if (matchRepairHits >= 3) finishMatchRepair();
      }

      document.getElementById('btn-match-repair-hit').addEventListener('click', hitMatchRepair);
      document.getElementById('btn-floor-clear-ok').addEventListener('click', () => {
        const modal = document.getElementById('floor-clear-modal'); modal.classList.add('hidden'); modal.classList.remove('flex');
      });

      function resetMatchState() {
        state.board = createInitialBoard();
        state.specialMovesCount = 0;
        state.blackoutTurns = 0;
        state.ichorCells = [];
        state.ichorStunned = [];
        state.ichorSideMoves = { w: 0, b: 0 };
        state.repairPending = false;
        if (state.specialMode === '100floor') {
          [0, 7].forEach((row) => {
            const pieces = state.board[row].slice();
            for (let i = pieces.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
            }
            state.board[row] = pieces;
          });
          state.difficulty = 'hard';
        }
        if (state.playerFaction === 'twisteds') {
          state.board = state.board.slice().reverse().map((row) =>
            row.slice().reverse().map((piece) => piece ? { ...piece, color: piece.color === 'w' ? 'b' : 'w' } : null)
          );
        }
        state.turn = 'w';
        state.selected = null;
        state.legalMoves = [];
        state.lastMove = null;
        state.castling = state.specialMode === '100floor'
          ? { wK: false, wQ: false, bK: false, bQ: false }
          : { wK: true, wQ: true, bK: true, bQ: true };
        state.enPassant = null;
        state.captured = { w: [], b: [] };
        state.purpleCells = [];
        state.sproutMustCapture = false;
        state.extraWhiteTurn = false;
        state.bessieAteAllyOnce = false;
        state.bessiePendingReturnPiece = null;
        state.bessieReturnSquare = null;
        state.gigiEnemyCaptures = 0;
        state.gigiFirstCaptureSquare = null;
        state.pendingGigiPrompt = null;
        state.pendingPromotion = null;
        state.pendingRevive = null;
        state.isAnimatingMove = false;
        state.hiddenDestSquare = null;
        state.isBotThinking = false;
        state.gameOver = false;
        state.rewardGrantedThisMatch = false;
        closeMatchResultModal();
      }

      function closeMatchResultModal() {
        matchResultModal.classList.add('hidden');
        matchResultModal.classList.remove('flex');
      }

      function awardBotVictoryIchor() {
        if (state.mode !== 'bot' || state.rewardGrantedThisMatch) return;
        state.rewardGrantedThisMatch = true;

        const baseByDiff = {
          easy: 2,
          medium: 5,
          hard: 10
        };
        const baseReward = baseByDiff[state.difficulty] || 2;

        // Серия побед: за каждую победу +2 ихора, максимальная серия побед 5
        rosterState.winStreak = Math.min(5, rosterState.winStreak + 1);
        const streakBonus = rosterState.winStreak * 2;
        const totalReward = baseReward + streakBonus;

        rosterState.ichor += totalReward;
        saveProgress();
        SoundFX.buy();

        return { baseReward, streakBonus, totalReward, streak: rosterState.winStreak };
      }

      function resetWinStreakOnLoss() {
        if (state.mode !== 'bot') return;
        rosterState.winStreak = 0;
        saveProgress();
      }

      function openMatchResultModal(winnerColor, reasonText) {
        state.gameOver = true;

        // Мастерство короля засчитывается только за победу игрока-мультяшки
        // над ботом; учитываем, кто именно заменял короля в этой партии.
        if (state.mode === 'bot' && state.playerFaction === 'toons' && winnerColor === 'w') {
          const whiteKing = state.board.flat().find((piece) => piece && piece.color === 'w' && (piece.type === 'k' || piece.type === 'gourdy'));
          if (whiteKing && whiteKing.type === 'k' && state.difficulty === 'medium') {
            recordMasteryProgress('k', 'mediumWins');
          } else if (whiteKing && whiteKing.type === 'gourdy') {
            if (state.difficulty === 'medium') recordMasteryProgress('gourdy', 'mediumWins');
            if (state.difficulty === 'hard') recordMasteryProgress('gourdy', 'hardWins');
          }
        }

        const badgeEl = document.getElementById('match-result-badge');
        const titleEl = document.getElementById('match-result-title');
        const subEl = document.getElementById('match-result-subtitle');
        const rewardBox = document.getElementById('match-ichor-reward-box');

        rewardBox.classList.add('hidden');
        rewardBox.innerHTML = '';

        if (state.mode === 'bot') {
          if (winnerColor === 'w') {
            if (state.specialMode === '100floor') {
              const firstFloorClear = !rosterState.cleared100Floor;
              if (firstFloorClear) {
                rosterState.ichor += 150;
                rosterState.cleared100Floor = true;
                rosterState.pending100FloorCongrats = true;
                saveProgress();
                document.getElementById('floor-clear-modal').classList.remove('hidden');
                document.getElementById('floor-clear-modal').classList.add('flex');
              }
              badgeEl.textContent = '100 этажей пройдены!';
              titleEl.textContent = 'Невероятная победа!';
              subEl.textContent = 'Ты одолел испытание 100 этажей!';
              rewardBox.classList.remove('hidden');
              rewardBox.innerHTML = firstFloorClear ? '<div>+150 Ихора!</div>' : '<div>Награда за это испытание уже была получена.</div>';
            } else {
            const rewardInfo = awardBotVictoryIchor();
            badgeEl.textContent = 'Победа над ботом!';
            badgeEl.className =
              'inline-block px-3.5 py-1 rounded-full text-xs font-display font-bold uppercase tracking-wider bg-emerald-400 text-[#052e16]';
            titleEl.textContent = 'Победа!';
            subEl.textContent = reasonText || (state.playerFaction === 'twisteds' ? 'Твои Твистеды поставили мат Мультяшкам!' : 'Твои мультяшки поставили мат Твистедам!');
            if (rewardInfo) {
              rewardBox.classList.remove('hidden');
              rewardBox.innerHTML = `
                <div>+${rewardInfo.totalReward} Ихора получено!</div>
                <div class="text-xs text-amber-200/80 font-normal mt-0.5">
                  База: +${rewardInfo.baseReward} • Серия побед (${rewardInfo.streak}/5): +${rewardInfo.streakBonus}
                </div>
              `;
            }
            }
          } else {
            resetWinStreakOnLoss();
            badgeEl.textContent = 'Поражение';
            badgeEl.className =
              'inline-block px-3.5 py-1 rounded-full text-xs font-display font-bold uppercase tracking-wider bg-rose-500 text-white';
            titleEl.textContent = 'Поражение!';
            subEl.textContent = reasonText || 'Твистеды поставили мат твоему королю. Серия побед сброшена.';
          }
        } else {
          badgeEl.textContent = 'Партия окончена';
          badgeEl.className =
            'inline-block px-3.5 py-1 rounded-full text-xs font-display font-bold uppercase tracking-wider bg-amber-400 text-[#240e02]';
          titleEl.textContent = winnerColor === 'w' ? 'Победа Мультяшек!' : 'Победа Твистедов!';
          subEl.textContent = reasonText || 'Поставлен шах и мат!';
        }

        matchResultModal.classList.remove('hidden');
        matchResultModal.classList.add('flex');
      }

      function renderCaptured() {
        const renderList = (container, list) => {
          if (!list.length) {
            container.innerHTML = '<span class="text-amber-100/50">Пока пусто</span>';
            return;
          }
          container.innerHTML = '';
          list.forEach((p) => {
            const chip = document.createElement('span');
            chip.className =
              'w-7 h-7 rounded-lg bg-[#2a160b] border border-amber-400/30 flex items-center justify-center';
            chip.innerHTML = getPieceSVG(p, 'w-6 h-6');
            container.appendChild(chip);
          });
        };

        renderList(capturedByWhiteEl, state.captured.w);
        renderList(capturedByBlackEl, state.captured.b);
      }

      function isIchorStunnedAt(r, c, piece) {
        return Boolean(piece && state.ichorStunned.some((entry) => entry.r === r && entry.c === c && entry.color === piece.color));
      }

      function spawnIchorPuddle() {
        const empty = [];
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
          const alreadyIchor = state.ichorCells.some((pt) => pt.r === r && pt.c === c);
          if (!state.board[r][c] && !alreadyIchor && !state.purpleCells.some((pt) => pt.r === r && pt.c === c)) empty.push({ r, c });
        }
        for (let i = empty.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1)); [empty[i], empty[j]] = [empty[j], empty[i]];
        }
        const freshPuddles = empty.slice(0, 6).map((pt) => ({ ...pt, life: 3 }));
        state.ichorCells.push(...freshPuddles);
        if (freshPuddles.length) SoundFX.ichor();
      }

      function advanceSpecialEvents(moverColor, destination) {
        if (state.specialMode !== 'realistic' && state.specialMode !== '100floor') return;
        state.specialMovesCount += 1;
        state.ichorSideMoves[moverColor] = (state.ichorSideMoves[moverColor] || 0) + 1;
        state.ichorStunned = state.ichorStunned.filter((entry) => entry.color !== moverColor || entry.releaseAt > state.ichorSideMoves[moverColor]);
        const steppedOnIchor = Boolean(destination && state.ichorCells.some((cell) => cell.r === destination.r && cell.c === destination.c));
        state.ichorCells = state.ichorCells.map((cell) => ({ ...cell, life: cell.life - 1 })).filter((cell) => cell.life > 0);
        if (steppedOnIchor && !state.ichorStunned.some((entry) => entry.r === destination.r && entry.c === destination.c && entry.color === moverColor)) {
          state.ichorStunned.push({ r: destination.r, c: destination.c, color: moverColor, releaseAt: (state.ichorSideMoves[moverColor] || 0) + 1 });
          statusBannerEl.textContent = 'Фигура увязла в ихоре и пропустит свой следующий ход!';
          SoundFX.ichor();
        }
        if (state.blackoutTurns > 0) {
          state.blackoutTurns -= 1;
          if (state.blackoutTurns === 0) { SoundFX.powerOn(); statusBannerEl.textContent = 'Генератор снова заработал. Свет вернулся!'; }
        } else {
          const blackoutChance = state.specialMode === '100floor' ? 0.48 : 0.06;
          if (Math.random() < blackoutChance) {
            state.blackoutTurns = 3;
            SoundFX.sparks(); setTimeout(() => SoundFX.blackout(), 170);
          }
        }
        const ichorChance = state.specialMode === '100floor' ? 0.72 : 0.08;
        if (Math.random() < ichorChance) spawnIchorPuddle();
        if (state.specialMovesCount % 10 === 0) state.repairPending = true;
      }

      function renderBoard() {
        if (!WINTER_EVENT_ACTIVE && state.specialMode === 'ice-rink') state.specialMode = 'normal';
        boardEl.classList.toggle('ice-rink-board', WINTER_EVENT_ACTIVE && state.mode === 'bot' && state.specialMode === 'ice-rink');
        boardEl.innerHTML = '';
        const wKing = findKing(state.board, 'w');
        const bKing = findKing(state.board, 'b');
        const wInCheck = wKing && isSquareAttacked(state.board, wKing.r, wKing.c, 'b');
        const bInCheck = bKing && isSquareAttacked(state.board, bKing.r, bKing.c, 'w');
        const legalMoveBySquare = new Map(state.legalMoves.map((move) => [move.r * 8 + move.c, move]));
        const purpleSquareKeys = new Set(state.purpleCells.map((pt) => pt.r * 8 + pt.c));
        const ichorSquareKeys = new Set(state.ichorCells.map((pt) => pt.r * 8 + pt.c));
        const trainingExpected = trainingSession && !trainingSession.complete ? trainingSession.steps[trainingSession.stepIndex] : null;
        const fragment = document.createDocumentFragment();

        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const isLightTile = (r + c) % 2 === 0;
            const piece = state.board[r][c];
            const isSelected = state.selected && state.selected.r === r && state.selected.c === c;
            const squareKey = r * 8 + c;
            const legalMove = legalMoveBySquare.get(squareKey);

            const isLastMoveSq =
              state.lastMove &&
              ((state.lastMove.from.r === r && state.lastMove.from.c === c) ||
                (state.lastMove.to.r === r && state.lastMove.to.c === c));

            const isKingInCheck =
              (piece && piece.color === 'w' && (piece.type === 'k' || piece.type === 'gourdy') && wInCheck) ||
              (piece && piece.color === 'b' && piece.type === 'k' && bInCheck);

            const hasPurplePaint = purpleSquareKeys.has(squareKey);
            const hasIchor = ichorSquareKeys.has(squareKey);
            const isTrainingPiece = Boolean(trainingExpected && trainingExpected.from.r === r && trainingExpected.from.c === c);
            const isTrainingTarget = Boolean(trainingExpected && trainingExpected.to.r === r && trainingExpected.to.c === c);
            const isHiddenDest =
              state.hiddenDestSquare && state.hiddenDestSquare.r === r && state.hiddenDestSquare.c === c;

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = [
              'square-btn relative w-full h-full flex items-center justify-center cursor-pointer focus:outline-none',
              isLightTile ? 'tile-yellow' : 'tile-brown',
              hasPurplePaint ? 'tile-purple-paint' : '',
              hasIchor ? 'tile-ichor' : '',
              state.blackoutTurns > 0 ? 'blackout-square' : '',
              isSelected ? 'highlight-selected' : '',
              isLastMoveSq ? 'highlight-last-move' : '',
              isKingInCheck ? 'highlight-check' : '',
              isTrainingPiece ? 'training-piece-highlight' : '',
              isTrainingTarget ? 'training-target-highlight' : ''
            ]
              .filter(Boolean)
              .join(' ');
            btn.setAttribute('role', 'gridcell');
            const squareName = state.playerFaction === 'twisteds'
              ? `${FILES[7 - c]}${r + 1}`
              : `${FILES[c]}${8 - r}`;
            btn.setAttribute('aria-label', squareName);

            if (piece) {
              if (state.blackoutTurns > 0) {
                btn.innerHTML = '<span class="blackout-dot" aria-label="Неизвестная фигура"></span>';
              } else {
                btn.innerHTML = getPieceSVG(piece);
                if (isHiddenDest) {
                  const svgEl = btn.querySelector('.piece-svg');
                  if (svgEl) svgEl.style.visibility = 'hidden';
                }
              }
            }
            if (hasIchor) btn.classList.add('ichor-splash');

            if (legalMove && !state.isAnimatingMove) {
              const marker = document.createElement('span');
              if (legalMove.isAllyCapture) {
                marker.className =
                  'pointer-events-none absolute inset-1 rounded-full border-4 border-rose-400/90 animate-pulse';
              } else if (piece || legalMove.isEnPassant) {
                marker.className =
                  'pointer-events-none absolute inset-1 rounded-full border-4 border-sky-400/90 animate-pulse';
              } else {
                marker.className =
                  'pointer-events-none w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-sky-400/90 shadow-[0_0_10px_rgba(56,189,248,0.95)]';
              }
              btn.appendChild(marker);
            }

            btn.addEventListener('click', () => handleSquareClick(r, c));
            fragment.appendChild(btn);
          }
        }

        boardEl.appendChild(fragment);
        renderCaptured();
        updateStatusUI();
      }

      function updateStatusUI() {
        const diffNames = { easy: 'Лёгкий', medium: 'Средний', hard: 'Тяжёлый' };
        modeBadgeEl.textContent = state.mode === 'training' ? 'Тренировка' : (state.mode === 'bot' ? (state.specialMode === 'nightmare' ? '⟊̷̿͠҉▒̸͟⟁̴' : state.specialMode === 'realistic' ? 'Realistic Dandy’s World' : state.specialMode === '100floor' ? '100 этаж edition' : state.specialMode === 'ice-rink' ? '❄ Каток' : `Бот (${diffNames[state.difficulty]})`) : 'С другом');

        if (trainingSession) {
          turnIndicatorEl.textContent = trainingSession.complete ? 'Позиция завершена' : 'Твой ход';
          statusBannerEl.textContent = trainingSession.complete
            ? 'Отлично! Позиция пройдена. Можно вернуться к энциклопедии или начать её заново.'
            : (trainingSession.message || 'Найди подсвеченную фигуру и сделай указанный ход.');
          return;
        }

        if (state.gameOver) {
          turnIndicatorEl.textContent = 'Партия завершена';
          return;
        }

        const playerSide = state.playerFaction === 'twisteds' ? 'Твистеды' : 'Мультяшки';
        const botSide = playerSide === 'Твистеды' ? 'Мультяшки' : 'Твистеды';
        const toonSide = state.playerFaction === 'twisteds' ? botSide : playerSide;
        const sideLabel = state.turn === 'w' ? playerSide : botSide;
        turnIndicatorEl.textContent = state.extraWhiteTurn
          ? `Ход: ${toonSide} (доп. ход!)`
          : `Ход: ${sideLabel}`;

        const kingPos = findKing(state.board, state.turn);
        const enemyColor = state.turn === 'w' ? 'b' : 'w';
        const inCheck = kingPos && isSquareAttacked(state.board, kingPos.r, kingPos.c, enemyColor);

        if (state.isBotThinking) {
          statusBannerEl.textContent = `${botSide} обдумывают ход...`;
        } else if (state.turn === 'w' && doesSproutHaveForcedCapture()) {
          statusBannerEl.textContent = 'Союзника съели! Спраут обязан съесть вражескую фигуру.';
        } else if (state.extraWhiteTurn) {
          statusBannerEl.textContent = 'Противник наступил на фиолетовую краску Браши и пропустил ход! Ходят Мультяшки.';
        } else if (inCheck) {
          statusBannerEl.textContent = `Внимание! Шек королю стороны «${sideLabel}»!`;
        } else if (state.selected) {
          const selPiece = state.board[state.selected.r][state.selected.c];
          if (selPiece && selPiece.type === 'bessie') {
            statusBannerEl.textContent =
              'Бесси: красный круг — съесть союзника для возврата после победы над врагом, синий — обычный ход/взятие.';
          } else {
            statusBannerEl.textContent = 'Выбери подсвеченную клетку для хода.';
          }
        } else {
          statusBannerEl.textContent = `Ходят ${sideLabel}. Нажми на фигуру, чтобы увидеть ходы.`;
        }
      }

      function finalizeTurnAfterMove(from, move, simResult, promoChoice) {
        const movingPiece = state.board[from.r][from.c];
        const moverColor = movingPiece.color;
        const enemyColor = moverColor === 'w' ? 'b' : 'w';
        const hadEnemyCapture = Boolean(simResult.capturedPiece);
        const masteryEligible = moverColor === 'w' && (state.mode === 'friend' || (state.mode === 'bot' && state.playerFaction === 'toons'));
        if (masteryEligible) {
          recordMasteryProgress(movingPiece.type, 'moves');
          if (hadEnemyCapture) recordMasteryProgress(movingPiece.type, 'captures');
        }

        if (move.isAllyCapture && simResult.capturedAlly) {
          state.bessieAteAllyOnce = true;
          state.bessiePendingReturnPiece = { ...simResult.capturedAlly };
          state.bessieReturnSquare = { r: move.r, c: move.c };
        } else if (
          moverColor === 'w' &&
          movingPiece.type === 'bessie' &&
          hadEnemyCapture &&
          state.bessiePendingReturnPiece &&
          state.bessieReturnSquare
        ) {
          const retSq = state.bessieReturnSquare;
          // Не теряем съеденного союзника, если сохранённая клетка пока занята.
          // Вернём его при следующем взятии Бесси, когда клетка освободится.
          if (!simResult.board[retSq.r][retSq.c]) {
            simResult.board[retSq.r][retSq.c] = { ...state.bessiePendingReturnPiece };
            state.bessiePendingReturnPiece = null;
            state.bessieReturnSquare = null;
          }
        }

        state.board = simResult.board;
        state.castling = simResult.castling;
        state.enPassant = simResult.enPassant;
        state.lastMove = { from: { r: from.r, c: from.c }, to: { r: move.r, c: move.c } };
        if (simResult.capturedPiece) {
          state.ichorStunned = state.ichorStunned.filter((entry) => !(entry.r === move.r && entry.c === move.c));
        }
        advanceSpecialEvents(moverColor, { r: move.r, c: move.c });

        if (simResult.capturedPiece) {
          state.captured[moverColor].push(simResult.capturedPiece);
        }

        if (moverColor === 'w' && movingPiece.type === 'brusha' && hadEnemyCapture) {
          const exists = state.purpleCells.some((pt) => pt.r === move.r && pt.c === move.c);
          if (!exists) {
            state.purpleCells.push({ r: move.r, c: move.c });
            if (masteryEligible) recordMasteryProgress('brusha', 'paints');
          }
        }

        let steppedOnPurple = false;
        if (moverColor === 'b') {
          const hitIdx = state.purpleCells.findIndex((pt) => pt.r === move.r && pt.c === move.c);
          if (hitIdx !== -1) {
            state.purpleCells.splice(hitIdx, 1);
            steppedOnPurple = true;
          }
        }

        let gigiTriggeredPrompt = false;
        if (moverColor === 'w' && movingPiece.type === 'gigi' && hadEnemyCapture) {
          if (state.gigiEnemyCaptures === 0) {
            state.gigiFirstCaptureSquare = { r: move.r, c: move.c };
          }
          state.gigiEnemyCaptures += 1;
          if (state.gigiEnemyCaptures === 3 && state.gigiFirstCaptureSquare) {
            gigiTriggeredPrompt = true;
          }
        }

        if (moverColor === 'b' && hadEnemyCapture) {
          const hasSprout = state.board.some((row) =>
            row.some((cell) => cell && cell.color === 'w' && cell.type === 'sprout')
          );
          if (hasSprout) {
            state.sproutMustCapture = true;
          }
        }
        if (moverColor === 'w' && movingPiece.type === 'sprout' && hadEnemyCapture) {
          state.sproutMustCapture = false;
        }

        const continueAfterEffects = () => {
          const sproutCaptured =
            simResult.capturedPiece &&
            simResult.capturedPiece.color === 'w' &&
            simResult.capturedPiece.type === 'sprout';

          const afterSproutRevive = () => {
            if (state.extraWhiteTurn) {
              state.extraWhiteTurn = false;
              state.turn = 'w';
              renderBoard();
              return;
            }

            if (steppedOnPurple) {
              state.extraWhiteTurn = true;
              state.turn = 'w';
              renderBoard();
              statusBannerEl.textContent =
                'Твистеды попали на фиолетовую краску Браши и пропускают ход! Ходят Мультяшки.';
              return;
            }

            state.turn = enemyColor;
            renderBoard();

            const nextKing = findKing(state.board, state.turn);
            const oppColor = state.turn === 'w' ? 'b' : 'w';
            const inCheckNow = nextKing && isSquareAttacked(state.board, nextKing.r, nextKing.c, oppColor);
            const hasMovesNow = hasAnyLegalMove(state.board, state.turn, state.castling, state.enPassant);
            if (masteryEligible && moverColor === 'w' && inCheckNow) recordMasteryProgress(movingPiece.type, 'checks');

            if (!hasMovesNow) {
              // Если все доступные ходы заблокированы только эффектом ихора,
              // сторона пропускает ход вместо ошибочного объявления мата/пата.
              const movesWithoutIchor = (state.specialMode === 'realistic' || state.specialMode === '100floor') &&
                hasAnyLegalMove(state.board, state.turn, state.castling, state.enPassant, true);
              if (movesWithoutIchor && !inCheckNow) {
                statusBannerEl.textContent = 'Фигуры увязли в ихоре — сторона пропускает ход!';
                advanceSpecialEvents(state.turn, null);
                state.turn = oppColor;
                renderBoard();
                if (state.repairPending && (state.specialMode === 'realistic' || state.specialMode === '100floor') && !state.gameOver) {
                  state.repairPending = false;
                  openMatchRepairModal();
                  return;
                }
                if (state.mode === 'bot' && state.turn === 'b' && !state.gameOver) {
                  state.isBotThinking = true;
                  updateStatusUI();
                  setTimeout(makeBotMove, 420);
                }
                return;
              }
              if (inCheckNow) {
                if (masteryEligible && moverColor === 'w') recordMasteryProgress(movingPiece.type, 'mates');
                const winner = oppColor;
                const loserName = state.turn === 'w' ? 'Мультяшкам' : 'Твистедам';
                openMatchResultModal(winner, `Мат! Поставлен мат королю стороны «${loserName}».`);
              } else {
                openMatchResultModal(null, 'Пат! Допустимых ходов нет — ничья.');
              }
              return;
            }

            if (state.repairPending && (state.specialMode === 'realistic' || state.specialMode === '100floor') && !state.gameOver) {
              state.repairPending = false;
              openMatchRepairModal();
              return;
            }
            if (state.mode === 'bot' && state.turn === 'b' && !state.gameOver) {
              state.isBotThinking = true;
              updateStatusUI();
              setTimeout(makeBotMove, 420);
            }
          };

          if (sproutCaptured && state.captured.b.some((p) => p.type !== 'sprout')) {
            openSproutReviveModal(afterSproutRevive);
          } else {
            afterSproutRevive();
          }
        };

        if (gigiTriggeredPrompt) {
          openGigiSpawnModal(state.gigiFirstCaptureSquare, continueAfterEffects);
        } else {
          continueAfterEffects();
        }
      }

      function getIceSlideDestination(board, from, move, simResult) {
        // На катке взятия должны работать ровно как в обычной партии:
        // после съедения фигура не получает дополнительного случайного заноса.
        // Это также сохраняет исходную клетку взятия для специальных эффектов.
        const isCapture = Boolean(board[move.r]?.[move.c]) || Boolean(move.isEnPassant);
        if (isCapture) return null;
        if (state.mode !== 'bot' || state.specialMode !== 'ice-rink' || move.promotion || move.isCastle || move.isCastling || move.isEnPassant) return null;
        const piece = simResult.board[move.r][move.c];
        if (!piece) return null;
        const distance = Math.max(Math.abs(move.r - from.r), Math.abs(move.c - from.c));
        if (distance < 2) return null;
        const chance = Math.min(0.24, 0.035 + distance * 0.035);
        if (Math.random() >= chance) return null;
        const maxSlide = Math.min(3, Math.max(1, Math.floor(distance / 2)));
        const dirs = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
        const candidates = [];
        for (const [dr, dc] of dirs) {
          for (let step = 1; step <= maxSlide; step++) {
            const r = move.r + dr * step, c = move.c + dc * step;
            if (r < 0 || r > 7 || c < 0 || c > 7) break;
            if (simResult.board[r][c]) break;
            const testBoard = simResult.board.map(row => row.slice());
            testBoard[move.r][move.c] = null;
            testBoard[r][c] = piece;
            const ownKing = findKing(testBoard, piece.color);
            const enemy = piece.color === 'w' ? 'b' : 'w';
            if (ownKing && isSquareAttacked(testBoard, ownKing.r, ownKing.c, enemy)) continue;
            candidates.push({ r, c, step });
          }
        }
        if (!candidates.length) return null;
        const maxAvailable = Math.max(...candidates.map(x => x.step));
        const preferred = candidates.filter(x => x.step === maxAvailable || Math.random() < 0.35);
        return preferred[Math.floor(Math.random() * preferred.length)];
      }

      function animateIceSlide(from, to, piece, onComplete) {
        const rect = boardEl.getBoundingClientRect();
        if (!rect.width || !rect.height || getPerformanceLevel() === 'full') { onComplete(); return; }
        const cw = rect.width / 8, ch = rect.height / 8;
        const sx = from.c * cw, sy = from.r * ch, ex = to.c * cw, ey = to.r * ch;
        const ghost = document.createElement('div');
        ghost.className = 'moving-piece-ghost ice-slide-ghost';
        ghost.style.width = `${cw}px`; ghost.style.height = `${ch}px`;
        ghost.style.left = '0px'; ghost.style.top = '0px';
        ghost.style.transform = `translate3d(${sx}px, ${sy}px, 0)`;
        ghost.innerHTML = getPieceSVG(piece);
        boardFxLayer.appendChild(ghost);
        state.isAnimatingMove = true;
        const duration = getPerformanceLevel() === 'medium' ? 180 : 320;
        const start = performance.now();
        const step = now => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 2.2);
          const wobble = Math.sin(t * Math.PI) * 9;
          ghost.style.transform = `translate3d(${sx + (ex - sx) * eased}px, ${sy + (ey - sy) * eased}px, 0) rotate(${wobble}deg)`;
          if (t < 1) requestAnimationFrame(step);
          else { ghost.remove(); state.isAnimatingMove = false; SoundFX.move(); onComplete(); }
        };
        requestAnimationFrame(step);
      }

      function executeMove(from, move, promoChoice = 'q') {
        if (state.gameOver || state.isAnimatingMove) return;
        const simResult = applyMoveToState(state.board, from, move, state.castling, promoChoice);
        const slideTo = getIceSlideDestination(state.board, from, move, simResult);
        const movingPiece = simResult.board[move.r][move.c] ? { ...simResult.board[move.r][move.c] } : null;
        animatePieceMove(from, move, () => {
          if (!slideTo || !movingPiece) {
            finalizeTurnAfterMove(from, move, simResult, promoChoice);
            return;
          }
          animateIceSlide({ r: move.r, c: move.c }, slideTo, movingPiece, () => {
            simResult.board[move.r][move.c] = null;
            simResult.board[slideTo.r][slideTo.c] = movingPiece;
            const slidMove = { ...move, r: slideTo.r, c: slideTo.c };
            finalizeTurnAfterMove(from, slidMove, simResult, promoChoice);
          });
        });
      }

      function openPromotionModal(from, move) {
        const piece = state.board[from.r][from.c];
        if (!piece) return;
        state.pendingPromotion = { from, move };
        promotionChoicesEl.innerHTML = '';

        const types = move.promoNoBishop ? ['q', 'r', 'n'] : ['q', 'r', 'b', 'n'];
        promotionModalTitle.textContent = move.promoNoBishop
          ? 'Превращение Бокстена (без Шелли)'
          : 'Превращение пешки';

        types.forEach((t) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className =
            'p-2 rounded-xl bg-[#2c1507] hover:bg-[#46210a] border border-amber-400/50 flex items-center justify-center cursor-pointer transition';
          btn.innerHTML = getPieceSVG({ color: piece.color, type: t }, 'w-11 h-11');
          btn.addEventListener('click', () => {
            const pending = state.pendingPromotion;
            state.pendingPromotion = null;
            promotionModal.classList.add('hidden');
            promotionModal.classList.remove('flex');
            if (pending) {
              executeMove(pending.from, pending.move, t);
            }
          });
          promotionChoicesEl.appendChild(btn);
        });

        promotionModal.classList.remove('hidden');
        promotionModal.classList.add('flex');
      }

      function handleSquareClick(r, c) {
        if (trainingSession) {
          handleTrainingSquareClick(r, c);
          return;
        }
        if (
          state.gameOver ||
          state.isBotThinking ||
          state.isAnimatingElevator ||
          state.isAnimatingMove ||
          state.pendingPromotion ||
          state.pendingRevive ||
          state.pendingGigiPrompt
        ) {
          return;
        }
        if (state.mode === 'bot' && state.turn === 'b') return;

        const clickedPiece = state.board[r][c];

        if (state.selected) {
          const matchedMove = state.legalMoves.find((m) => m.r === r && m.c === c);
          if (matchedMove) {
            const from = { ...state.selected };
            if (matchedMove.promotion) {
              state.selected = null;
              state.legalMoves = [];
              renderBoard();
              openPromotionModal(from, matchedMove);
              return;
            }
            executeMove(from, matchedMove);
            return;
          }
        }

        if (clickedPiece && clickedPiece.color === state.turn) {
          if (isIchorStunnedAt(r, c, clickedPiece)) {
            statusBannerEl.textContent = 'Эта фигура увязла в ихоре и пропускает ход!';
            return;
          }
          state.selected = { r, c };
          state.legalMoves = getLegalMoves(state.board, r, c, state.castling, state.enPassant);
          renderBoard();
        } else {
          state.selected = null;
          state.legalMoves = [];
          renderBoard();
        }
      }

      function evaluateBoardForBlack(board) {
        let score = 0;
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const p = board[r][c];
            if (!p) continue;
            const val = PIECE_VALUES[p.type] || 100;
            const centerBonus = (3.5 - Math.abs(3.5 - r)) * 4 + (3.5 - Math.abs(3.5 - c)) * 4;
            if (p.color === 'b') {
              score += val + centerBonus;
            } else {
              score -= val + centerBonus;
            }
          }
        }
        return score;
      }

      function makeBotMove() {
        if (state.gameOver || state.turn !== 'b') {
          state.isBotThinking = false;
          return;
        }

        const allMoves = [];
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const p = state.board[r][c];
            if (p && p.color === 'b') {
              const moves = getLegalMoves(state.board, r, c, state.castling, state.enPassant);
              for (const m of moves) {
                allMoves.push({ from: { r, c }, move: m });
              }
            }
          }
        }

        if (allMoves.length === 0) {
          state.isBotThinking = false;
          const kingPos = findKing(state.board, 'b');
          const inCheck = kingPos && isSquareAttacked(state.board, kingPos.r, kingPos.c, 'w');
          const movesWithoutIchor = (state.specialMode === 'realistic' || state.specialMode === '100floor') &&
            hasAnyLegalMove(state.board, 'b', state.castling, state.enPassant, true);
          if (movesWithoutIchor && !inCheck) {
            statusBannerEl.textContent = 'Фигуры бота увязли в ихоре — бот пропускает ход!';
            advanceSpecialEvents('b', null);
            state.turn = 'w';
            renderBoard();
            if (state.repairPending && (state.specialMode === 'realistic' || state.specialMode === '100floor') && !state.gameOver) {
              state.repairPending = false;
              openMatchRepairModal();
            }
          } else if (inCheck) {
            openMatchResultModal('w', 'Мат! Король Твистедов повержен.');
          } else {
            openMatchResultModal(null, 'Пат! Ничья.');
          }
          return;
        }

        let chosen = null;

        if (state.difficulty === 'easy') {
          chosen = allMoves[Math.floor(Math.random() * allMoves.length)];
        } else if (state.difficulty === 'medium') {
          const scored = allMoves.map((item) => {
            const sim = applyMoveToState(state.board, item.from, item.move, state.castling, 'q');
            const captureGain = sim.capturedPiece ? (PIECE_VALUES[sim.capturedPiece.type] || 100) : 0;
            const jitter = Math.random() * 90;
            return { item, rating: captureGain + jitter };
          });
          scored.sort((a, b) => b.rating - a.rating);
          const topSlice = scored.slice(0, Math.min(3, scored.length));
          chosen = topSlice[Math.floor(Math.random() * topSlice.length)].item;
        } else if (state.difficulty === 'nightmare') {
          // Four-ply minimax with alpha-beta pruning and capture-first move ordering.
          // This is intentionally isolated from the normal Hard bot.
          const orderedMoves = (board, color, castlingState, enPassantTarget) => {
            const moves = [];
            for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
              const piece = board[r][c];
              if (!piece || piece.color !== color) continue;
              for (const move of getLegalMoves(board, r, c, castlingState, enPassantTarget)) {
                const target = board[move.r]?.[move.c];
                const captureValue = target ? (PIECE_VALUES[target.type] || 100) : 0;
                moves.push({ from: { r, c }, move, order: captureValue + (move.promotion ? 900 : 0) });
              }
            }
            moves.sort((a, b) => b.order - a.order);
            return moves;
          };

          const search = (board, side, depth, alpha, beta, castlingState, enPassantTarget) => {
            if (depth <= 0) return evaluateBoardForBlack(board);
            const moves = orderedMoves(board, side, castlingState, enPassantTarget);
            if (!moves.length) {
              const king = findKing(board, side);
              const checked = king && isSquareAttacked(board, king.r, king.c, side === 'b' ? 'w' : 'b');
              if (!checked) return 0;
              return side === 'b' ? -100000 - depth : 100000 + depth;
            }

            if (side === 'b') {
              let best = -Infinity;
              for (const entry of moves) {
                const sim = applyMoveToState(board, entry.from, entry.move, castlingState, 'q');
                const score = search(sim.board, 'w', depth - 1, alpha, beta, sim.castling, sim.enPassant);
                if (score > best) best = score;
                if (best > alpha) alpha = best;
                if (beta <= alpha) break;
              }
              return best;
            }

            let best = Infinity;
            for (const entry of moves) {
              const sim = applyMoveToState(board, entry.from, entry.move, castlingState, 'q');
              const score = search(sim.board, 'b', depth - 1, alpha, beta, sim.castling, sim.enPassant);
              if (score < best) best = score;
              if (best < beta) beta = best;
              if (beta <= alpha) break;
            }
            return best;
          };

          let bestScore = -Infinity;
          const bestCandidates = [];
          const rootMoves = orderedMoves(state.board, 'b', state.castling, state.enPassant);
          for (const entry of rootMoves) {
            const sim = applyMoveToState(state.board, entry.from, entry.move, state.castling, 'q');
            const score = search(sim.board, 'w', 3, bestScore, Infinity, sim.castling, sim.enPassant);
            if (score > bestScore) {
              bestScore = score;
              bestCandidates.length = 0;
              bestCandidates.push(entry);
            } else if (Math.abs(score - bestScore) < 1e-6) {
              bestCandidates.push(entry);
            }
          }
          chosen = bestCandidates.length
            ? bestCandidates[Math.floor(Math.random() * bestCandidates.length)]
            : allMoves[Math.floor(Math.random() * allMoves.length)];
        } else {
          let bestScore = -Infinity;
          const bestCandidates = [];

          for (const item of allMoves) {
            const sim1 = applyMoveToState(state.board, item.from, item.move, state.castling, 'q');
            let worstReplyScore = evaluateBoardForBlack(sim1.board);

            let hasWhiteReply = false;
            for (let wr = 0; wr < 8; wr++) {
              for (let wc = 0; wc < 8; wc++) {
                const wp = sim1.board[wr][wc];
                if (wp && wp.color === 'w') {
                  const wMoves = getLegalMoves(sim1.board, wr, wc, sim1.castling, sim1.enPassant);
                  for (const wm of wMoves) {
                    hasWhiteReply = true;
                    const sim2 = applyMoveToState(sim1.board, { r: wr, c: wc }, wm, sim1.castling, 'q');
                    const s2 = evaluateBoardForBlack(sim2.board);
                    if (s2 < worstReplyScore) {
                      worstReplyScore = s2;
                    }
                  }
                }
              }
            }

            if (!hasWhiteReply) {
              const wKing = findKing(sim1.board, 'w');
              const checkW = wKing && isSquareAttacked(sim1.board, wKing.r, wKing.c, 'b');
              worstReplyScore = checkW ? 100000 : 0;
            }

            if (worstReplyScore > bestScore) {
              bestScore = worstReplyScore;
              bestCandidates.length = 0;
              bestCandidates.push(item);
            } else if (Math.abs(worstReplyScore - bestScore) < 1e-6) {
              bestCandidates.push(item);
            }
          }

          chosen = bestCandidates[Math.floor(Math.random() * bestCandidates.length)];
        }

        state.isBotThinking = false;
        if (chosen) {
          executeMove(chosen.from, chosen.move, chosen.move.promotion ? 'q' : 'q');
        }
      }

      // --- Обработчики кнопок и событий ---
      document.getElementById('btn-open-daily').addEventListener('click', () => {
        openDailyModal();
      });

      document.getElementById('btn-close-daily').addEventListener('click', () => {
        closeDailyModal();
      });

      document.getElementById('btn-claim-daily').addEventListener('click', () => {
        syncDailyLoginState(Date.now());
        if (rosterState.dailyClaimedToday) return;
        const reward = getDailyRewardForIndex(rosterState.dailyDayIndex);
        rosterState.ichor += reward;
        rosterState.dailyClaimedToday = true;
        rosterState.dailyLastClaimMs = Date.now();
        saveProgress();
        SoundFX.buy();
        openDailyModal();
      });


      // Bobette's seasonal gift-packing mini-game. Names are drawn from the Dandy's World Toon roster.
      const giftToons=['Poppy','Boxten','Astro','Pebble','Shelly','Sprout','Vee','Cosmo','Finn','Flutter','Gigi','Glisten','Goob','Looey','Razzle & Dazzle','Rodger','Scraps','Shrimpo','Teagan','Tisha','Toodles','Yatta','Brightney','Connie','Brusha','Blot','Squirm','Waxwell','Bobette','Coal','Ginger','Rudie','Cocoa','Eggson','Flyte','Bassie','Eclipse','Gourdy','Ribecca','Soulvester'];
      const giftToys=[['bracelet','Браслет','Bracelet','Pulsera','📿'],['plush','Плюшевая игрушка','Plush toy','Peluche','🧸'],['snow','Снежный шар','Snow globe','Bola de nieve','🔮'],['bell','Колокольчик','Bell','Campanilla','🔔'],['cookie','Печенье','Cookie','Galleta','🍪'],['star','Звёздочка','Little star','Estrellita','⭐'],['scarf','Шарфик','Scarf','Bufanda','🧣'],['music','Шкатулка','Music box','Caja musical','🎵'],['candy','Карамелька','Candy','Caramelo','🍬'],['ornament','Ёлочная игрушка','Tree ornament','Adorno','🎄']];
      const giftBoxes=[['blue','Синяя коробка','Blue box','Caja azul','🟦'],['red','Красная коробка','Red box','Caja roja','🟥'],['green','Зелёная коробка','Green box','Caja verde','🟩'],['gold','Золотая коробка','Gold box','Caja dorada','🟨'],['purple','Фиолетовая коробка','Purple box','Caja morada','🟪'],['silver','Серебряная коробка','Silver box','Caja plateada','⬜']];
      const giftState={orders:[],n:0,sel:{toy:null,box:null,name:null},speed:1,start:0,raf:0,done:false};
      const giftLang=()=>({ru:0,en:1,es:2}[currentLanguage]??0),giftText=(a)=>a[giftLang()];
      const giftShuffle=a=>a.slice().sort(()=>Math.random()-.5);
      function giftMake(){giftState.orders=[];let pool=giftShuffle(giftToons);for(let i=0;i<10;i++)giftState.orders.push({toy:giftToys[Math.floor(Math.random()*giftToys.length)],box:giftBoxes[Math.floor(Math.random()*giftBoxes.length)],name:pool[i]});}
      function giftDraw(){let o=giftState.orders[giftState.n],sets=[['gift-toys',giftShuffle(giftToys).slice(0,5),o.toy,'toy'],['gift-boxes',giftShuffle(giftBoxes).slice(0,4),o.box,'box'],['gift-names',giftShuffle(giftToons).slice(0,6),o.name,'name']];sets.forEach(([id,arr,correct,kind])=>{if(!arr.some(x=>(kind==='name'?x:x[0])===(kind==='name'?correct:correct[0])))arr[0]=correct;let el=document.getElementById(id);el.innerHTML='';arr.forEach(x=>{let b=document.createElement('button');b.className='gift-part';let val=kind==='name'?x:giftText(x.slice(1,4))+' '+x[4];b.textContent=val;b.onclick=()=>{giftState.sel[kind]=kind==='name'?x:x[0];el.querySelectorAll('button').forEach(q=>q.classList.remove('selected'));b.classList.add('selected');giftSlots();};el.appendChild(b);});});document.getElementById('gift-order').textContent=giftText(o.toy.slice(1,4))+' • '+giftText(o.box.slice(1,4))+' • '+o.name;document.getElementById('gift-progress').textContent=giftState.n+' / 10';giftSlots();}
      function giftSlots(){let toy=giftToys.find(x=>x[0]===giftState.sel.toy),box=giftBoxes.find(x=>x[0]===giftState.sel.box);[['gift-slot-toy',toy?toy[4]+' '+giftText(toy.slice(1,4)):'🧸 Игрушка',!!toy],['gift-slot-box',box?box[4]+' '+giftText(box.slice(1,4)):'📦 Коробка',!!box],['gift-slot-name',giftState.sel.name||'🏷️ Имя',!!giftState.sel.name]].forEach(([id,t,ok])=>{let e=document.getElementById(id);e.textContent=t;e.classList.toggle('filled',ok);});}
      /* ================= WINTER EVENT GAMEPLAY ================= */
      function giftStart(){
        if (!WINTER_EVENT_ACTIVE) { showScreen(menuScreen); return; }
        giftMake();giftState.n=0;giftState.sel={toy:null,box:null,name:null};giftState.speed=1;giftState.done=false;giftState.start=performance.now();let en=currentLanguage==='en',es=currentLanguage==='es',ui=en?['Bobette’s Gift Workshop','Pack 10 gifts using the notes!','HOW TO PLAY: Choose a toy on the top belt, a box in the middle and a name sticker on the bottom. Then pack the gift. Complete 10 orders as quickly as you can!','Got it!','NEXT NOTE','1. TOYS — TOP CONVEYOR','2. WRAPPING — MIDDLE CONVEYOR','3. NAMES — BOTTOM CONVEYOR','PACKING TABLE','🧸 Toy','📦 Box','🏷️ Name','− Slower','+ Faster','Pack gift!','Leave workshop','Choose all three parts.']:es?['Taller de regalos de Bobette','¡Prepara 10 regalos siguiendo las notas!','CÓMO JUGAR: Elige un juguete arriba, una caja en el centro y una etiqueta abajo. Después prepara el regalo. ¡Completa 10 pedidos rápido!','¡Entendido!','SIGUIENTE NOTA','1. JUGUETES — CINTA SUPERIOR','2. ENVOLTORIOS — CINTA CENTRAL','3. NOMBRES — CINTA INFERIOR','MESA DE EMPAQUETADO','🧸 Juguete','📦 Caja','🏷️ Nombre','− Más lento','+ Más rápido','¡Preparar regalo!','Salir del taller','Elige las tres piezas.']:['Мастерская подарков Бобетт','Собери 10 подарков по запискам!','КАК ИГРАТЬ: Выбери игрушку сверху, коробку посередине и наклейку снизу. Затем упакуй подарок. Собери 10 заказов как можно быстрее!','Понятно!','СЛЕДУЮЩАЯ ЗАПИСКА','1. ИГРУШКИ — ВЕРХНИЙ КОНВЕЙЕР','2. УПАКОВКА — СРЕДНИЙ КОНВЕЙЕР','3. ИМЕНА — НИЖНИЙ КОНВЕЙЕР','СТОЛ УПАКОВКИ','🧸 Игрушка','📦 Коробка','🏷️ Имя','− Медленнее','+ Быстрее','Упаковать подарок!','Выйти из мастерской','Выбери три детали.'];let ids=['gift-title','gift-subtitle','gift-slot-toy','gift-slot-box','gift-slot-name','gift-slower','gift-faster','gift-pack','gift-exit'];let vals=[ui[0],ui[1],ui[9],ui[10],ui[11],ui[12],ui[13],ui[14],ui[15]];ids.forEach((id,i)=>{const el=document.getElementById(id);if(el)el.textContent=vals[i];});document.getElementById('gift-tutorial').innerHTML='<b>'+ui[2].split(':')[0]+'</b>:'+ui[2].split(':').slice(1).join(':')+' <button id="gift-tutorial-close" class="block mt-2 rounded-lg bg-sky-200 text-sky-950 px-3 py-1 font-bold">'+ui[3]+'</button>';document.getElementById('gift-feedback').textContent=ui[16];document.getElementById('gift-tutorial').classList.remove('hidden');document.getElementById('gift-tutorial-close').onclick=()=>document.getElementById('gift-tutorial').classList.add('hidden');giftDraw();document.getElementById('gift-speed').textContent='x1';showScreen(giftGameScreen);if(giftState.raf)cancelAnimationFrame(giftState.raf);let tick=()=>{if(giftState.done)return;document.getElementById('gift-timer').textContent=((performance.now()-giftState.start)/1000).toFixed(1)+' s';giftState.raf=requestAnimationFrame(tick);};tick();}
      function giftFinish(){giftState.done=true;cancelAnimationFrame(giftState.raf);let sec=(performance.now()-giftState.start)/1000;let reward=Math.max(10,Math.min(45,Math.round(45-Math.max(0,sec-35)*35/115)));rosterState.ichor+=reward;rosterState.giftWorkshopCompleted=true;saveProgress();let bal=document.getElementById('ichor-balance-display');if(bal)bal.textContent=rosterState.ichor;let overlay=document.createElement('div');overlay.className='fixed inset-0 z-[120] flex items-center justify-center bg-black/85 p-4';overlay.innerHTML=`<div class="max-w-sm rounded-3xl border-2 border-amber-300 bg-gradient-to-b from-emerald-950 to-red-950 p-6 text-center"><div class="text-5xl">🎁🎄</div><h2 class="mt-3 text-xl font-black text-amber-100">${currentLanguage==='en'?'All 10 gifts are ready!':currentLanguage==='es'?'¡Los 10 regalos están listos!':'ВСЕ 10 ПОДАРКОВ ГОТОВЫ!'}</h2><p class="mt-3 text-amber-100">${currentLanguage==='en'?'Reward':currentLanguage==='es'?'Recompensa':'Награда'}: <b>${reward} ${currentLanguage==='en'?'Ichor':'Ихора'}</b></p><button id="gift-result-back" class="mt-5 rounded-xl bg-amber-300 px-5 py-3 font-black text-amber-950">${currentLanguage==='en'?'Back to shop':currentLanguage==='es'?'Volver a la tienda':'Вернуться в магазин'}</button></div>`;document.body.appendChild(overlay);overlay.querySelector('button').onclick=()=>{
        overlay.remove();showScreen(shopScreen);
        const farewell=currentLanguage==='en'
          ? 'WE DID IT! Thank you so much for helping with all those presents! Have a wonderful New Year, and may it be full of happy surprises!'
          : currentLanguage==='es'
            ? '¡LO LOGRAMOS! ¡Muchísimas gracias por ayudarme con todos los regalos! ¡Que tengas un Año Nuevo maravilloso, lleno de sorpresas felices!'
            : 'МЫ СПРАВИЛИСЬ! Огромное спасибо, что помог с подарками! Поздравляю с наступающим Новым годом! Пусть он принесёт много радости, чудес и приятных сюрпризов!';
        triggerShopDialogue(null,farewell);
      };}
      document.getElementById('gift-pack').onclick=()=>{let o=giftState.orders[giftState.n];if(giftState.sel.toy!==o.toy[0]||giftState.sel.box!==o.box[0]||giftState.sel.name!==o.name){document.getElementById('gift-feedback').textContent=currentLanguage==='en'?"That doesn't match the note! Try again.":currentLanguage==='es'?'¡No coincide con la nota!':'Не совпадает с запиской! Попробуй ещё раз.';return;}giftState.n++;giftState.sel={toy:null,box:null,name:null};document.getElementById('gift-feedback').textContent=currentLanguage==='en'?'Great! Gift packed!':currentLanguage==='es'?'¡Regalo preparado!':'Отлично! Подарок готов!';if(giftState.n===10){giftState.done=true;document.getElementById('gift-progress').textContent='10 / 10';giftFinish();}else giftDraw();};
      document.getElementById('gift-slower').onclick=()=>{giftState.speed=Math.max(.5,giftState.speed-.25);document.getElementById('gift-speed').textContent='x'+giftState.speed;document.querySelectorAll('.gift-part').forEach(e=>e.style.animationDuration=(5/giftState.speed)+'s');};
      document.getElementById('gift-faster').onclick=()=>{giftState.speed=Math.min(2.5,giftState.speed+.25);document.getElementById('gift-speed').textContent='x'+giftState.speed;document.querySelectorAll('.gift-part').forEach(e=>e.style.animationDuration=(5/giftState.speed)+'s');};
      document.getElementById('gift-exit').onclick=()=>{giftState.done=true;if(giftState.raf)cancelAnimationFrame(giftState.raf);showScreen(shopScreen);};
      /* =============== END WINTER EVENT GAMEPLAY =============== */
      document.getElementById('btn-talk-bobette').addEventListener('click',()=>{
        const line=currentLanguage==='en'
          ? (WINTER_EVENT_ACTIVE ? (rosterState.giftWorkshopCompleted?'Hi-hi! I still smile when I think about our gift-making day. Happy New Year!':'Hi-hi! Welcome to our shop! The holidays are almost here!') : 'Hi-hi! Welcome to our shop! Take a look around!')
          : currentLanguage==='es'
            ? (WINTER_EVENT_ACTIVE ? (rosterState.giftWorkshopCompleted?'¡Hola! Todavía sonrío al recordar nuestro día preparando regalos. ¡Feliz Año Nuevo!':'¡Hola! ¡Bienvenido a nuestra tienda! ¡Se acercan las fiestas!') : '¡Hola! ¡Bienvenido a nuestra tienda! ¡Echa un vistazo!')
            : (WINTER_EVENT_ACTIVE ? (rosterState.giftWorkshopCompleted?'Привет-привет! До сих пор вспоминаю, как здорово мы собрали подарки вместе! С наступающим Новым годом!':'Привет-привет! Добро пожаловать в нашу лавку! Скоро праздник!') : 'Привет-привет! Добро пожаловать в нашу лавку! Осматривайся!');
        triggerShopDialogue(null,line);
      });

      document.getElementById('btn-open-shop').addEventListener('click', () => {
        if (state.isAnimatingElevator) return;
        playElevatorTransition(() => {
          showScreen(shopScreen);
          shopCatalogPanel.classList.add('hidden');
          setShopNotice('');
          if (rosterState.pending100FloorCongrats) {
            triggerShopDialogue('ЧТО?! Ты прошёл 100 этажей?! ХА-ХА! Вот это мощь! Я знал, что ты справишься!', 'ПОЗДРАВЛЯЮ! Ты доказал, что можешь пройти даже самое безумное испытание. Твои 150 Ихора уже у тебя!', true);
            rosterState.pending100FloorCongrats = false;
            saveProgress();
          } else {
            triggerShopDialogue(
              'БУ! Испугался? Хе-хе-хе! Заглядывай в каталог за новыми мультяшками!',
              'Счастливых праздников! Чем мы с Горди можем тебе помочь?',
              true
            );
          }
        });
      });

      document.getElementById('btn-shop-back-menu').addEventListener('click', () => {
        if (state.isAnimatingElevator) return;
        playElevatorTransition(() => {
          showScreen(menuScreen);
        });
      });

      document.getElementById('btn-talk-gourdy').addEventListener('click', () => {
        const line = GOURDY_LINES[Math.floor(Math.random() * GOURDY_LINES.length)];
        triggerShopDialogue(line, null);
      });



      document.getElementById('btn-switch-delaila-shop').addEventListener('click', () => {
        if (state.isAnimatingElevator) return;
        SoundFX.move();
        shopCatalogPanel.classList.add('hidden');
        document.getElementById('shop-main-stall').classList.add('hidden');
        shopDialogueArea.classList.add('hidden');
        document.getElementById('shop-delaila-stall').classList.remove('hidden');
        document.getElementById('shop-delaila-dialogue-area').classList.remove('hidden');
        triggerDelailaDialogue('both');
      });
      document.getElementById('btn-switch-main-shop').addEventListener('click', () => {
        SoundFX.move();
        document.getElementById('shop-delaila-stall').classList.add('hidden');
        document.getElementById('shop-delaila-dialogue-area').classList.add('hidden');
        document.getElementById('shop-main-stall').classList.remove('hidden');
        shopDialogueArea.classList.remove('hidden');
        triggerShopDialogue(null, 'Снова ты! Горди и я уже заждались. Удачных покупок!');
      });
      document.getElementById('shop-delaila-stall').addEventListener('click', (event) => {
        if (event.target.closest('#btn-switch-main-shop')) return;
        const svg = event.target.closest('svg');
        if (svg && svg.getAttribute('aria-label') === 'Делайла стоит за прилавком') triggerDelailaDialogue('delaila');
        else if (svg && svg.getAttribute('aria-label') === 'Десса сидит на полке') triggerDelailaDialogue('dessa');
      });

      document.getElementById('btn-shop-catalog').addEventListener('click', () => {
        SoundFX.move();
        setShopNotice('');
        renderShopCatalog();
        shopCatalogPanel.classList.toggle('hidden');
        triggerShopDialogue(
          'Хе-хе, выбирай мультяшку за Ихор и забирай в команду!',
          'Каждая новая фигура уникальна — посмотри её способности на карточке!'
        );
      });

      document.getElementById('btn-close-catalog').addEventListener('click', () => {
        shopCatalogPanel.classList.add('hidden');
      });

      document.getElementById('btn-shop-test').addEventListener('click', () => {
        SoundFX.move();
        showScreen(testScreen);
        renderTestPalettes();
        renderTestBoard();
      });

      document.getElementById('btn-shop-inventory').addEventListener('click', () => {
        SoundFX.move();
        showScreen(inventoryScreen);
        renderInventory();
      });

      document.getElementById('btn-shop-work').addEventListener('click', () => {
        SoundFX.move();
        showScreen(workScreen);
        updateMachineUI();
      });

      document.getElementById('btn-gift-workshop').addEventListener('click', () => { SoundFX.move(); giftStart(); });

      document.getElementById('btn-work-back-shop').addEventListener('click', () => {
        SoundFX.move();
        showScreen(shopScreen);
      });

      document.getElementById('btn-turn-valve').addEventListener('click', () => {
        handleTurnValve();
      });

      document.getElementById('btn-hit-skillcheck').addEventListener('click', () => {
        attemptSkillCheckHit();
      });

      document.getElementById('btn-next-machine').addEventListener('click', () => {
        resetMachineForNext();
      });

      window.addEventListener('keydown', (e) => {
        if (e.code !== 'Space' || workScreen.classList.contains('hidden')) return;

        // Не даём Space дополнительно активировать сфокусированную кнопку
        // (например, вентиль) после обработки скиллчека на keydown.
        if (workState.skillCheckActive) {
          e.preventDefault();
          attemptSkillCheckHit();
        } else if (e.target && e.target.closest && e.target.closest('#btn-turn-valve, #btn-hit-skillcheck')) {
          e.preventDefault();
        }
      });

      const ENCYCLOPEDIA = {
        toons: [
          { id: 'new-year', title: '🎄 Новогодний гамбит', tag: 'Джинджер + Бобетт', difficulty: 'Средняя', intro: 'Идея быстрого развития обеих Бобетт и активизации Джинджер. Не пытайся вывести всех любой ценой: сначала освободи им клетки и не отдавай центр бесплатно.', moves: ['1. d4 — занимаем центр пешкой.', '… d5 — типичный ответ соперника.', '2. Кc3 — выводим Бобетт с b1 на c3.', '… Кf6 — соперник развивает фигуру.', '3. e4!? — предлагаем центральную пешку ради темпа.', '… dxe4 4. Бобетт c3xe4 — возвращаем пешку и активируем фигуру.'], tip: 'Джинджер контролирует прямые линии, а Бобетт быстро маневрирует. Их сила — в контроле разных дистанций.', warning: 'Это гамбитная идея, а не форсированный выигрыш.', art: 'ginger' },
          { id: 'bobette-carousel', title: '🎁 Карусель Бобетт', tag: 'Двойной конь', difficulty: 'Лёгкая', intro: 'План строится вокруг центрального прыжка Бобетт. Её дополнительные короткие ходы позволяют не только атаковать, но и быстро перестраиваться.', moves: ['1. d4 d5 — борьба за центр.', '2. Бобетт b1–c3 — атакуем центральные клетки.', '… Кf6 — соперник развивает коня.', '3. e4!? — предлагаем пешку.', '… dxe4 4. Бобетт c3xe4 — возвращаем материал.'], tip: 'Не ставь обе Бобетт на одну линию атаки.', warning: 'Если соперник не берёт пешку e4, оцени центр заново.', art: 'bobette' },
          { id: 'ginger-cross', title: '🧡 Перекрёстная атака Джинджер', tag: 'Джинджер + контроль центра', difficulty: 'Средняя', intro: 'Джинджер подключается к атаке по открытой вертикали, пока пешки и лёгкие фигуры занимают центр. Важно не выпускать её слишком рано под размен.', moves: ['1. e4 — освобождаем диагонали и центр.', '… e5 — соперник отвечает симметрично.', '2. Кf3 — развиваем фигуру с темпом.', '… Кc6 — соперник защищает пешку.', '3. d4 — вскрываем центр и готовим активизацию Джинджер.'], tip: 'Перед выходом Джинджер проверь, что её линия не перекрыта своими фигурами.', warning: 'Не меняй центральные пешки автоматически: сначала оцени, какие линии откроются.', art: 'ginger' },
          { id: 'boxten-gambit', title: '📦 Гамбит Бокстена', tag: 'Диагональный рывок', difficulty: 'Экспериментальная', intro: 'Бокстен использует диагональные шаги, чтобы быстро давить на центр. Его продвижение может создать темп, но оставляет важные поля без пешечной защиты.', moves: ['1. d4 — занимаем центр.', '… d5 — соперник отвечает.', '2. e3 — поддерживаем центр.', '… Кf6 — соперник развивает коня.', '3. Бокстен e2–g4 — диагональный рывок возможен только при свободном пути и подходящей позиции.'], tip: 'Бокстен ходит по диагонали на одну или две клетки; проверяй промежуточную клетку.', warning: 'Не считай ранний рывок обязательным: иногда развитие обычной фигуры полезнее.', art: 'boxten' }
        ],
        twisted: [
          { id: 'lost-tisha', title: '🩸 Гамбит потерянной Тиши', tag: 'Тиша + вскрытие центра', difficulty: 'Средняя', intro: 'Тиша помогает создавать давление на центральные поля. Гамбитная часть — временная отдача пешки ради темпа.', moves: ['1. e4 — мультяшки занимают центр.', '… f5!? — Твистеды продвигают пешку f7 на f5.', '2. exf5 — соперник может забрать пешку.', '… Тиша f8–f6 — выводим Тишу, если промежуточная клетка свободна.', '3. d4 — соперник укрепляет центр.'], tip: 'Тиша перемещается ровно на две клетки по вертикали или горизонтали.', warning: 'Продвижение f-пешки ослабляет королевский фланг.', art: 'tisha' },
          { id: 'faceless-advance', title: '👁️ Безликое наступление', tag: 'Два Шримпо', difficulty: 'Экспериментальная', intro: 'Используй Шримпо для раннего контроля ближних центральных клеток.', moves: ['1. d4 — мультяшки занимают центр.', '… Шримпо c7–c6 — первый шаг к центральной зоне.', '2. e4 — соперник расширяет центр.', '… Шримпо c6–d5 — если клетка d5 свободна, Шримпо занимает её.', '3. Кc3 — мультяшки усиливают давление.'], tip: 'Шримпо ходит на одну клетку вокруг себя, кроме назад.', warning: 'Шримпо легко ограничить дальнобойными фигурами.', art: 'shrimpo' },
          { id: 'shrimpo-hunt', title: '🦐 Охота Шримпо', tag: 'Ближний бой + ловушка', difficulty: 'Средняя', intro: 'Шримпо стремится занять соседние клетки и ограничить продвижение противника. Не отправляй его одного: поддержка пешек и фигур особенно важна.', moves: ['1. e4 — мультяшки занимают центр.', '… Шримпо c7–c6 — начинаем сближение.', '2. d4 — соперник укрепляет центр.', '… Шримпо c6–d5 — занимаем соседнее центральное поле.', '3. Кc3 — соперник усиливает давление.'], tip: 'Шримпо не умеет отступать назад, поэтому заранее оставь ему безопасные соседние клетки.', warning: 'Если противник перекроет путь, Шримпо может оказаться отрезан от игры.', art: 'shrimpo' },
          { id: 'dark-breakthrough', title: '🌑 Тёмный прорыв', tag: 'Тиша + пешечный прорыв', difficulty: 'Экспериментальная', intro: 'План строится на своевременном продвижении пешки и использовании необычного хода Тиши для давления по прямой.', moves: ['1. e4 — мультяшки занимают центр.', '… e5 — отвечаем борьбой за центр.', '2. Кf3 — соперник развивает коня.', '… d6 — укрепляем центральную пешку.', '3. d4 — соперник вскрывает центр.', '… Тиша f8–f6 — ищем активную линию, если путь свободен.'], tip: 'Тиша особенно полезна на открытых вертикалях и горизонталях.', warning: 'Не открывай центр, пока король остаётся в опасности.', art: 'tisha' }
        ]
      };
      let encyclopediaSide = 'toons';
      let encyclopediaIndex = 0;
      function getTrainingPositions(entry) {
        // У каждого дебюта собственные позиции и собственная последовательность ходов.
        // Координаты указаны с точки зрения игрока: белые фигуры находятся снизу.
        const P = (fr, fc, tr, tc, reply = null) => ({
          from: { r: fr, c: fc }, to: { r: tr, c: tc }, reply
        });
        const R = (fr, fc, tr, tc) => ({ from: { r: fr, c: fc }, to: { r: tr, c: tc } });
        const scripts = {
          'new-year': [
            { title: 'Позиция 1 — Бобетт и Джинджер', instruction: 'Сначала займи центр, затем выведи именно Бобетт. После ответа соперника расчисти вертикаль для Джинджер.', steps: [
              P(6,4,4,4,R(1,3,3,3)),       // e2-e4 / d7-d5
              P(7,1,5,2,R(0,6,2,5)),       // Бобетт b1-c3 / конь g8-f6
              P(6,0,4,0,R(1,4,2,4)),       // a2-a4 / e7-e6
              P(7,0,5,0)                  // Джинджер a1-a3
            ]},
            { title: 'Позиция 2 — вторая Бобетт', instruction: 'Развивай Бобетт с другого фланга, а затем освободи вертикаль для второй Джинджер.', steps: [
              P(6,3,4,3,R(1,4,2,4)),       // d2-d4 / e7-e6
              P(7,6,5,5,R(0,6,2,5)),       // Бобетт g1-f3 / конь g8-f6
              P(6,7,4,7,R(1,0,2,0)),       // h2-h4 / a7-a6
              P(7,7,5,7)                  // Джинджер h1-h3
            ]}
          ],
          'bobette-carousel': [
            { title: 'Позиция 1 — центральный прыжок', instruction: 'Выведи Бобетт на c3. После ответа соперника используй её необычный ход, чтобы взять пешку d5.', steps: [
              P(7,1,5,2,R(1,3,3,3)),       // Бобетт b1-c3 / d7-d5
              P(7,6,5,5,R(0,1,2,2)),       // вторая Бобетт g1-f3 / конь b8-c6
              P(5,2,3,3)                  // Бобетт c3xd5
            ]},
            { title: 'Позиция 2 — карусель с другого фланга', instruction: 'Начни со второй Бобетт, затем используй её прыжок для захвата центральной пешки.', steps: [
              P(7,6,5,5,R(1,4,3,4)),       // Бобетт g1-f3 / e7-e5
              P(5,5,3,4,R(0,1,2,2)),       // Бобетт f3xe5 / конь b8-c6
              P(7,1,5,2)                  // вторая Бобетт b1-c3
            ]}
          ],
          'ginger-cross': [
            { title: 'Позиция 1 — открытая вертикаль a', instruction: 'Уведи пешку с a2 сразу на a4. Это освободит путь Джинджер с a1 на a3.', steps: [
              P(6,0,4,0,R(1,3,3,3)),       // a2-a4 / d7-d5
              P(7,0,5,0,R(0,6,2,5)),       // Джинджер a1-a3 / конь g8-f6
              P(5,0,5,1)                  // Джинджер a3-b3
            ]},
            { title: 'Позиция 2 — открытая вертикаль h', instruction: 'Освободи линию h и выведи Джинджер с противоположного края доски.', steps: [
              P(6,7,4,7,R(1,3,3,3)),       // h2-h4 / d7-d5
              P(7,7,5,7,R(0,1,2,2)),       // Джинджер h1-h3 / конь b8-c6
              P(5,7,5,6)                  // Джинджер h3-g3
            ]}
          ],
          'boxten-gambit': [
            { title: 'Позиция 1 — диагональный рывок', instruction: 'Бокстен стоит на e2. Его особый ход позволяет пройти по диагонали сразу на g4.', steps: [
              P(6,4,4,6,R(1,3,3,3)),       // Бокстен e2-g4 / d7-d5
              P(4,6,2,4,R(0,6,2,5))        // Бокстен g4-e6 / конь g8-f6
            ]},
            { title: 'Позиция 2 — рывок к c4', instruction: 'Попробуй другой диагональный маршрут Бокстена: с e2 на c4.', steps: [
              P(6,4,4,2,R(1,4,3,4)),       // Бокстен e2-c4 / e7-e5
              P(4,2,2,4,R(0,1,2,2))        // Бокстен c4-e6 / конь b8-c6
            ]}
          ],
          'lost-tisha': [
            { title: 'Позиция 1 — расчистка пути Тиши', instruction: 'Тиша ходит ровно на две клетки по прямой. Сначала убери пешку с c2, затем переведи Тишу с c1 на c3.', steps: [
              P(6,2,4,2,R(1,4,3,4)),       // c2-c4 / e7-e5
              P(7,2,5,2,R(1,3,3,3))        // Тиша c1-c3 / d7-d5
            ]},
            { title: 'Позиция 2 — второй выход Тиши', instruction: 'Освободи вертикаль c ходом пешки c2-c4, затем выведи Тишу с c1 на c3.', steps: [
              P(6,3,4,3,R(1,0,2,0)),       // d2-d4 / a7-a6
              P(6,2,4,2,R(1,6,2,6)),       // c2-c4 / g7-g6
              P(7,2,5,2)                  // Тиша c1-c3
            ]}
          ],
          'faceless-advance': [
            { title: 'Позиция 1 — первый Шримпо', instruction: 'Шримпо на b2 может идти вперёд по диагонали. Переведи его на c3.', steps: [
              P(6,1,5,2,R(1,3,3,3)),       // Шримпо b2-c3 / d7-d5
              P(6,5,5,4,R(1,6,2,6))        // второй Шримпо f2-e3 / g7-g6
            ]},
            { title: 'Позиция 2 — второй фланг', instruction: 'Начни со второго Шримпо: шагни с f2 на g3, не пытаясь отступать назад.', steps: [
              P(6,5,5,6,R(1,2,3,2)),       // Шримпо f2-g3 / c7-c5
              P(5,6,4,5,R(1,4,2,4))        // Шримпо g3-f4 / e7-e6
            ]}
          ],
          'shrimpo-hunt': [
            { title: 'Позиция 1 — охота в центре', instruction: 'Подведи Шримпо с b2 на c3, а затем продвинь его с c3 на d4.', steps: [
              P(6,1,5,2,R(1,4,3,4)),       // b2-c3 / e7-e5
              P(5,2,4,3,R(1,3,3,3))        // c3-d4 / d7-d5
            ]},
            { title: 'Позиция 2 — ловушка с правого фланга', instruction: 'Зайди Шримпо с f2 на e3, а затем продолжи сближение на d4.', steps: [
              P(6,5,5,4,R(1,3,3,3)),       // f2-e3 / d7-d5
              P(5,4,4,3,R(1,6,2,6))        // e3-d4 / g7-g6
            ]}
          ],
          'dark-breakthrough': [
            { title: 'Позиция 1 — прорыв Тиши и Шримпо', instruction: 'Освободи вертикаль c для Тиши, затем выведи Шримпо на свободное поле a3.', steps: [
              P(6,2,4,2,R(1,3,3,3)),       // c2-c4 / d7-d5
              P(7,2,5,2,R(0,6,2,5)),       // Тиша c1-c3 / конь g8-f6
              P(6,1,5,0)                  // Шримпо b2-a3
            ]},
            { title: 'Позиция 2 — прорыв с другого фланга', instruction: 'Начни с продвижения Шримпо, затем расчисти путь для Тиши.', steps: [
              P(6,5,5,6,R(1,2,3,2)),       // Шримпо f2-g3 / c7-c5
              P(6,2,4,2,R(1,4,2,4)),       // c2-c4 / e7-e6
              P(7,2,5,2)                  // Тиша c1-c3
            ]}
          ]
        };
        return scripts[entry.id] || [];
      }
      function renderEncyclopedia() {
        const entries = ENCYCLOPEDIA[encyclopediaSide];
        if (encyclopediaIndex >= entries.length) encyclopediaIndex = 0;
        document.getElementById('ency-side-toons').className = encyclopediaSide === 'toons' ? 'dandy-btn px-4 py-2 rounded-xl bg-amber-400 text-[#240e02] font-bold text-sm' : 'dandy-btn px-4 py-2 rounded-xl bg-[#30251d] text-amber-100 border border-amber-400/30 font-bold text-sm';
        document.getElementById('ency-side-twisted').className = encyclopediaSide === 'twisted' ? 'dandy-btn px-4 py-2 rounded-xl bg-rose-500 text-white font-bold text-sm' : 'dandy-btn px-4 py-2 rounded-xl bg-[#30202a] text-rose-200 border border-rose-400/30 font-bold text-sm';
        const list = document.getElementById('ency-entry-list'); list.innerHTML = '';
        const orderedEntries = entries.map((entry, originalIndex) => ({entry, originalIndex})).sort((a,b) => Number(trainingFavorites.has(b.entry.id)) - Number(trainingFavorites.has(a.entry.id)));
        orderedEntries.forEach(({entry, originalIndex}) => {
          const b = document.createElement('button'); b.type='button';
          b.className = `text-left rounded-xl border p-3 transition ${originalIndex===encyclopediaIndex?'border-violet-300 bg-violet-500/20':'border-amber-400/20 bg-black/20 hover:bg-white/5'}`;
          b.innerHTML=`<div class="flex items-center justify-between gap-2"><span class="font-bold text-sm text-amber-100">${entry.title}</span><span class="text-lg" aria-label="${trainingFavorites.has(entry.id)?'В избранном':'Добавить в избранное'}">${trainingFavorites.has(entry.id)?'💛':'♡'}</span></div><div class="text-[11px] text-amber-200/60 mt-1">${entry.tag} · ${entry.difficulty}</div>`;
          b.addEventListener('click',()=>{encyclopediaIndex=originalIndex;renderEncyclopedia();}); list.appendChild(b);
        });
        const e = entries[encyclopediaIndex] || entries[0];
        const accent = encyclopediaSide === 'toons' ? 'amber' : 'rose';
        const isFav = trainingFavorites.has(e.id);
        const positions = getTrainingPositions(e);
        document.getElementById('ency-detail').innerHTML = `<div class="flex flex-wrap items-center justify-between gap-2 mb-3"><span class="text-xs font-bold uppercase tracking-widest text-${accent}-300">${encyclopediaSide==='toons'?'Сторона мультяшек':'Сторона твистедов'}</span><span class="text-xs rounded-full bg-white/10 px-3 py-1 text-amber-100">${e.difficulty}</span></div><h3 class="font-display text-2xl sm:text-3xl font-black text-white mb-2">${e.title}</h3><div class="text-xs text-violet-200 mb-4">${e.tag}</div><p class="text-sm leading-relaxed text-amber-50/85 mb-4">${e.intro}</p><div class="rounded-xl bg-black/30 border border-amber-400/20 p-3 mb-4"><div class="text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">План дебюта</div><ol class="space-y-2 text-sm text-amber-50/90">${e.moves.map(m=>`<li>${m}</li>`).join('')}</ol></div><div class="rounded-xl bg-emerald-500/10 border border-emerald-400/25 p-3 mb-3"><div class="text-xs font-bold text-emerald-300 mb-1">Тактическая идея</div><p class="text-sm text-emerald-50/90">${e.tip}</p></div><div class="rounded-xl bg-rose-500/10 border border-rose-400/25 p-3 mb-4"><div class="text-xs font-bold text-rose-300 mb-1">На что обратить внимание</div><p class="text-sm text-rose-50/90">${e.warning}</p></div><div class="flex flex-wrap gap-2 mb-3"><button id="btn-debut-favorite" type="button" class="dandy-btn rounded-xl border border-amber-300/50 bg-amber-400/15 px-3 py-2 text-sm font-bold text-amber-100">${isFav?'💛 Убрать из избранного':'♡ В избранное'}</button><span class="self-center text-xs text-amber-100/60">Тренировочные позиции:</span></div><div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${positions.map((pos,i)=>`<button type="button" data-training-position="${i}" class="dandy-btn rounded-xl border border-sky-300/40 bg-sky-500/15 p-3 text-left text-sm font-bold text-sky-100">▶ ${pos.title}</button>`).join('')}</div>`;
        document.getElementById('btn-debut-favorite').addEventListener('click',()=>{ if(trainingFavorites.has(e.id)) trainingFavorites.delete(e.id); else trainingFavorites.add(e.id); saveTrainingFavorites(); renderEncyclopedia(); });
        document.querySelectorAll('[data-training-position]').forEach(btn=>btn.addEventListener('click',()=>startDebutTraining(encyclopediaSide,e,Number(btn.dataset.trainingPosition))));
      }
      function startDebutTraining(side, entry, positionIndex) {
        const previousPlayerFaction = trainingSession ? trainingSession.previousPlayerFaction : state.playerFaction;
        const previousBotUsePaidFigures = trainingSession ? trainingSession.previousBotUsePaidFigures : state.botUsePaidFigures;
        state.playerFaction = side === 'twisted' ? 'twisteds' : 'toons';
        state.mode = 'training';
        state.botUsePaidFigures = false;

        // Сохраняем экипировку игрока, временно включаем нужных персонажей,
        // и только после этого создаём доску. Раньше доска создавалась ДО включения
        // персонажей, поэтому на ней оставались обычные Астро/Ви и пешки.
        const trainingRosterSnapshot = {
          unlocked: { ...rosterState.unlocked }, sproutSlot: rosterState.sproutSlot,
          boxtenMode: rosterState.boxtenMode, brushaSlot: rosterState.brushaSlot,
          useGinger: rosterState.useGinger, useBessie: rosterState.useBessie,
          useGigi: rosterState.useGigi, useGourdy: rosterState.useGourdy,
          useBobette: rosterState.useBobette, useLostTisha: rosterState.useLostTisha,
          useFacelessShrimpo: rosterState.useFacelessShrimpo, useLongShelly: rosterState.useLongShelly, useTwistedPebble: rosterState.useTwistedPebble
        };

        rosterState.unlocked = { ...rosterState.unlocked,
          sprout: true, boxten: true, brusha: true, bessie: true, gigi: true,
          gourdy: true, bobette: true, ginger: true, lostTisha: true, facelessShrimpo: true
        };
        rosterState.sproutSlot = 'none';
        rosterState.boxtenMode = entry.id === 'boxten-gambit' ? 'one' : 'none';
        rosterState.brushaSlot = 'none';
        rosterState.useGinger = entry.id === 'new-year' || entry.id === 'ginger-cross';
        rosterState.useBobette = entry.id === 'new-year' || entry.id === 'bobette-carousel';
        rosterState.useBessie = false;
        rosterState.useGigi = false;
        rosterState.useGourdy = false;
        rosterState.useLostTisha = true;
        rosterState.useFacelessShrimpo = true;
        rosterState.useLongShelly = false; rosterState.useTwistedPebble = false;

        resetMatchState();

        // Возвращаем настройки инвентаря пользователя: тренировочная расстановка
        // уже создана и не должна менять его сохранённую экипировку.
        rosterState.unlocked = trainingRosterSnapshot.unlocked;
        rosterState.sproutSlot = trainingRosterSnapshot.sproutSlot;
        rosterState.boxtenMode = trainingRosterSnapshot.boxtenMode;
        rosterState.brushaSlot = trainingRosterSnapshot.brushaSlot;
        rosterState.useGinger = trainingRosterSnapshot.useGinger;
        rosterState.useBessie = trainingRosterSnapshot.useBessie;
        rosterState.useGigi = trainingRosterSnapshot.useGigi;
        rosterState.useGourdy = trainingRosterSnapshot.useGourdy;
        rosterState.useBobette = trainingRosterSnapshot.useBobette;
        rosterState.useLostTisha = trainingRosterSnapshot.useLostTisha;
        rosterState.useFacelessShrimpo = trainingRosterSnapshot.useFacelessShrimpo;
        rosterState.useLongShelly = trainingRosterSnapshot.useLongShelly; rosterState.useTwistedPebble = trainingRosterSnapshot.useTwistedPebble;

        state.turn = 'w'; state.gameOver = false; state.rewardGrantedThisMatch = true;
        const positions = getTrainingPositions(entry);
        const position = positions[positionIndex];
        if (!position) {
          console.error('Не найдена тренировочная позиция:', entry.id, positionIndex);
          return;
        }
        trainingSession = { entryId: entry.id, entryTitle: entry.title, positionIndex, steps: position.steps, stepIndex: 0, message: position.instruction, complete: false, previousPlayerFaction, previousBotUsePaidFigures };
        document.getElementById('training-controls').classList.remove('hidden');
        document.getElementById('training-instruction').textContent = `${entry.title} · ${position.title}: ${position.instruction}`;
        showScreen(gameScreen); renderBoard();
      }
      function restartDebutTraining() {
        if (!trainingSession) return;
        const entry = [...ENCYCLOPEDIA.toons,...ENCYCLOPEDIA.twisted].find(e=>e.id===trainingSession.entryId);
        if (entry) startDebutTraining(ENCYCLOPEDIA.toons.includes(entry)?'toons':'twisted',entry,trainingSession.positionIndex);
      }
      function handleTrainingSquareClick(r,c) {
        if (!trainingSession || trainingSession.complete) return;
        const expected = trainingSession.steps[trainingSession.stepIndex];
        if (!state.selected) {
          if (r===expected.from.r && c===expected.from.c && state.board[r][c]?.color==='w') {
            state.selected={r,c}; state.legalMoves=getLegalMoves(state.board,r,c,state.castling,state.enPassant);
            trainingSession.message='Теперь нажми на подсвеченную клетку назначения.';
          } else {
            trainingSession.message='Попробуй выбрать подсвеченную фигуру — именно она должна сделать ход.';
          }
          renderBoard(); return;
        }
        if (r===expected.from.r && c===expected.from.c) { state.selected=null; state.legalMoves=[]; trainingSession.message='Выбор отменён. Выбери подсвеченную фигуру.'; renderBoard(); return; }
        if (r!==expected.to.r || c!==expected.to.c) {
          trainingSession.message='Это не тот ход. Подсветка показывает нужную клетку назначения.'; renderBoard(); return;
        }
        const legal = state.legalMoves.find(m=>m.r===expected.to.r && m.c===expected.to.c);
        if (!legal) { trainingSession.message='В этой позиции ход не прошёл проверку правил. Попробуй начать позицию заново.'; renderBoard(); return; }
        const playerResult=applyMoveToState(state.board,expected.from,legal,state.castling,'q');
        if (playerResult.invalidKingCapture) return;
        state.board=playerResult.board; state.castling=playerResult.castling; state.enPassant=playerResult.enPassant;
        state.lastMove={from:expected.from,to:expected.to}; state.selected=null; state.legalMoves=[];
        if (expected.reply) {
          const replyMoves=getLegalMoves(state.board,expected.reply.from.r,expected.reply.from.c,state.castling,state.enPassant);
          const reply=replyMoves.find(m=>m.r===expected.reply.to.r && m.c===expected.reply.to.c);
          if (reply) {
            const replyResult=applyMoveToState(state.board,expected.reply.from,reply,state.castling,'q');
            state.board=replyResult.board; state.castling=replyResult.castling; state.enPassant=replyResult.enPassant;
            state.lastMove={from:expected.reply.from,to:expected.reply.to};
          }
        }
        trainingSession.stepIndex++;
        if (trainingSession.stepIndex>=trainingSession.steps.length) {
          trainingSession.complete=true; trainingSession.message='Позиция пройдена! Отличная работа.';
        } else {
          trainingSession.message='Верно! Соперник ответил. Теперь выполни следующий подсвеченный ход.';
        }
        renderBoard();
      }
      document.getElementById('btn-training-exit').addEventListener('click',()=>{if(trainingSession){state.playerFaction=trainingSession.previousPlayerFaction;state.botUsePaidFigures=trainingSession.previousBotUsePaidFigures;}trainingSession=null;document.getElementById('training-controls').classList.add('hidden');showScreen(encyclopediaScreen);renderEncyclopedia();});
      document.getElementById('btn-training-restart').addEventListener('click',restartDebutTraining);
      document.getElementById('btn-open-encyclopedia').addEventListener('click',()=>{SoundFX.move();showScreen(encyclopediaScreen);renderEncyclopedia();});
      document.getElementById('btn-encyclopedia-back').addEventListener('click',()=>{SoundFX.move();showScreen(inventoryScreen);renderInventory();});
      document.getElementById('ency-side-toons').addEventListener('click',()=>{encyclopediaSide='toons';encyclopediaIndex=0;renderEncyclopedia();});
      document.getElementById('ency-side-twisted').addEventListener('click',()=>{encyclopediaSide='twisted';encyclopediaIndex=0;renderEncyclopedia();});

      document.getElementById('btn-inv-back-shop').addEventListener('click', () => {
        SoundFX.move();
        showScreen(shopScreen);
      });

      document.getElementById('btn-inv-hint').addEventListener('click', () => {
        SoundFX.move();
        document.getElementById('inv-hint-text').classList.toggle('hidden');
      });

      document.getElementById('btn-open-mastery').addEventListener('click', () => {
        const active = FIGURE_CATALOG.find((item) => item.id === shopState.selectedInventoryId);
        if (!active || active.color !== 'w' || active.type === 'bessie') return;
        SoundFX.move();
        openMasteryModal(active.type);
      });
      document.getElementById('btn-close-mastery').addEventListener('click', closeMasteryModal);
      document.getElementById('mastery-modal').addEventListener('click', (event) => {
        if (event.target.id === 'mastery-modal') closeMasteryModal();
      });
      document.getElementById('btn-claim-mastery').addEventListener('click', () => {
        const definition = MASTERY_DEFS[masterySelectedType];
        if (!definition) return;
        const progress = getMasteryProgress(masterySelectedType);
        if (!definition.tasks.every((task) => progress[task.key] >= task.goal) || progress.claimed) return;
        progress.claimed = true;
        progress.equipped = true;
        saveProgress();
        SoundFX.buy();
        renderInventory();
        renderMasteryModal();
      });
      document.getElementById('btn-toggle-mastery-skin').addEventListener('click', () => {
        const progress = getMasteryProgress(masterySelectedType);
        if (!progress || !progress.claimed) return;
        progress.equipped = !progress.equipped;
        saveProgress();
        renderInventory();
        renderMasteryModal();
      });

      document.getElementById('btn-test-back-shop').addEventListener('click', () => {
        SoundFX.move();
        showScreen(shopScreen);
      });

      document.getElementById('btn-test-eraser').addEventListener('click', () => {
        SoundFX.move();
        if (shopState.testTool && shopState.testTool.kind === 'erase') {
          shopState.testTool = null;
        } else {
          shopState.testTool = { kind: 'erase' };
          shopState.testSelectedSquare = null;
          shopState.testLegalMoves = [];
        }
        renderTestPalettes();
        renderTestBoard();
      });

      document.getElementById('btn-test-clear').addEventListener('click', () => {
        SoundFX.move();
        shopState.testBoard = Array.from({ length: 8 }, () => Array(8).fill(null));
        shopState.testSelectedSquare = null;
        shopState.testLegalMoves = [];
        renderTestBoard();
      });

      document.getElementById('btn-play-bot').addEventListener('click', () => {
        if (state.isAnimatingElevator) return;
        document.getElementById('bot-use-paid-figures').checked = state.botUsePaidFigures;
        document.querySelectorAll('.faction-choice').forEach((b) => {
          const selected = b.dataset.playerFaction === state.playerFaction;
          b.classList.toggle('ring-2', selected);
          b.classList.toggle('ring-white', selected);
        });
        difficultyModal.classList.remove('hidden');
        difficultyModal.classList.add('flex');
      });

      document.getElementById('btn-cancel-difficulty').addEventListener('click', () => {
        difficultyModal.classList.add('hidden');
        difficultyModal.classList.remove('flex');
      });

      document.getElementById('bot-use-paid-figures').checked = state.botUsePaidFigures;
      document.getElementById('bot-special-mode')?.addEventListener('change', (event) => {
        const descriptions = {
          normal: 'Обычная партия без случайных событий.',
          realistic: 'Случайные блэкауты на 3 хода, лужи ихора и ремонт машины каждые 10 ходов.',
          '100floor': 'Перемешанная задняя линия, почти постоянные опасности и бот на тяжёлой сложности. Награда за первую победу — 150 Ихора.',
          'ice-rink': 'Ледяная доска! После длинных ходов фигуры могут случайно проскользить на соседние клетки. Чем дальше ход — тем выше шанс и сильнее занос.'
        };
        document.getElementById('bot-special-mode-desc').textContent = descriptions[event.target.value] || descriptions.normal;
      });
      document.querySelectorAll('.faction-choice').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.playerFaction = btn.dataset.playerFaction || 'toons';
          document.querySelectorAll('.faction-choice').forEach((b) => {
            b.classList.toggle('ring-2', b === btn);
            b.classList.toggle('ring-white', b === btn);
          });
        });
      });
      document.getElementById('bot-use-paid-figures')?.addEventListener('change', (event) => {
        state.botUsePaidFigures = Boolean(event.target.checked);
      });

      document.querySelectorAll('.diff-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const diff = btn.getAttribute('data-diff') || 'medium';
          const chosenSpecialMode = document.getElementById('bot-special-mode').value || 'normal';
          state.specialMode = diff === 'nightmare' ? 'nightmare' : (chosenSpecialMode === 'ice-rink' && !WINTER_EVENT_ACTIVE ? 'normal' : chosenSpecialMode);
          difficultyModal.classList.add('hidden');
          difficultyModal.classList.remove('flex');

          playElevatorTransition(() => {
            trainingSession = null;
            document.getElementById('training-controls').classList.add('hidden');
            state.mode = 'bot';
            state.difficulty = state.specialMode === '100floor' ? 'hard' : diff;
            resetMatchState();
            showScreen(gameScreen);
            renderBoard();
          });
        });
      });

      document.getElementById('btn-play-friend').addEventListener('click', () => {
        if (state.isAnimatingElevator) return;
        playElevatorTransition(() => {
          trainingSession = null;
          document.getElementById('training-controls').classList.add('hidden');
          state.mode = 'friend';
          state.specialMode = 'normal';
          resetMatchState();
          showScreen(gameScreen);
          renderBoard();
        });
      });

      document.getElementById('btn-restart').addEventListener('click', () => {
        if (trainingSession) { restartDebutTraining(); return; }
        if (!state.mode || state.isAnimatingElevator) return;
        playElevatorTransition(() => {
          resetMatchState();
          renderBoard();
        });
      });

      document.getElementById('btn-back-menu').addEventListener('click', () => {
        if (trainingSession) { state.playerFaction=trainingSession.previousPlayerFaction; state.botUsePaidFigures=trainingSession.previousBotUsePaidFigures; trainingSession = null; document.getElementById('training-controls').classList.add('hidden'); showScreen(encyclopediaScreen); renderEncyclopedia(); return; }
        if (state.isAnimatingElevator) return;
        playElevatorTransition(() => {
          closeMatchResultModal();
          state.isBotThinking = false;
          state.gameOver = false;
          showScreen(menuScreen);
        });
      });

      document.getElementById('btn-result-rematch').addEventListener('click', () => {
        if (!state.mode || state.isAnimatingElevator) return;
        closeMatchResultModal();
        playElevatorTransition(() => {
          resetMatchState();
          renderBoard();
        });
      });

      document.getElementById('btn-result-menu').addEventListener('click', () => {
        if (state.isAnimatingElevator) return;
        closeMatchResultModal();
        playElevatorTransition(() => {
          state.isBotThinking = false;
          state.gameOver = false;
          showScreen(menuScreen);
        });
      });

      document.getElementById('btn-gigi-yes').addEventListener('click', () => {
        const prompt = state.pendingGigiPrompt;
        closeGigiSpawnModal();
        if (prompt && prompt.pool.length > 0 && !state.board[prompt.square.r][prompt.square.c]) {
          const picked = prompt.pool[Math.floor(Math.random() * prompt.pool.length)];
          state.board[prompt.square.r][prompt.square.c] = { color: picked.color, type: picked.type };
          if (state.mode === 'friend' || (state.mode === 'bot' && state.playerFaction === 'toons')) recordMasteryProgress('gigi', 'spawns');
          SoundFX.buy();
          statusBannerEl.textContent = `Гиги вытащила фигуру на клетку ${FILES[prompt.square.c]}${8 - prompt.square.r}!`;
        }
        if (prompt && typeof prompt.onComplete === 'function') {
          prompt.onComplete();
        }
      });

      document.getElementById('btn-gigi-no').addEventListener('click', () => {
        const prompt = state.pendingGigiPrompt;
        closeGigiSpawnModal();
        if (prompt && typeof prompt.onComplete === 'function') {
          prompt.onComplete();
        }
      });

      document.getElementById('btn-export-save').addEventListener('click', exportSaveFile);
      document.getElementById('btn-import-save').addEventListener('click', () => {
        document.getElementById('import-save-file').click();
      });
      document.getElementById('import-save-file').addEventListener('change', (event) => {
        const file = event.target.files && event.target.files[0];
        importSaveFile(file);
        event.target.value = '';
      });

      const twistedPreviewTypes = ['facelessShrimpo', 'lostTisha', 'longShelly', 'twistedPebble'];
      twistedPreviewTypes.forEach((type) => {
        const preview = document.querySelector(`#twisted-shop-panel [data-twisted-buy="${type}"]`)?.parentElement.querySelector('div.w-16');
        if (preview) preview.innerHTML = getPieceSVG({ color: 'b', type }, 'w-14 h-14');
      });
      document.getElementById('btn-twisted-shop')?.addEventListener('click', () => {
        document.getElementById('twisted-shop-panel').classList.toggle('hidden');
      });
      document.getElementById('btn-twisted-inventory')?.addEventListener('click', () => {
        shopState.selectedInventoryId = 'b-lost-tisha';
        showScreen(inventoryScreen);
        renderInventory();
      });
      document.querySelectorAll('[data-twisted-buy]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.getAttribute('data-twisted-buy');
          const price = TUNE_PRICES[key];
          const item = FIGURE_CATALOG.find((f) => f.type === key);
          if (!item || !Number.isFinite(price)) return;
          if (!rosterState.unlocked[key]) {
            if (rosterState.ichor < price) {
              SoundFX.fail(); setShopNotice(`Не хватает Ихора: для «${item.name}» нужно ${price}, у тебя ${rosterState.ichor}.`, true); return;
            }
            rosterState.ichor -= price;
            rosterState.unlocked[key] = true;
            if (key === 'lostTisha') rosterState.useLostTisha = true;
            if (key === 'facelessShrimpo') rosterState.useFacelessShrimpo = true;
            if (key === 'longShelly') { rosterState.useLongShelly = true; rosterState.useTwistedPebble = false; }
            if (key === 'twistedPebble') { rosterState.useTwistedPebble = true; rosterState.useLongShelly = false; }
            saveProgress(); SoundFX.buy();
            setShopNotice(`Куплен «${item.name}» за ${price} Ихора! Фигура добавлена в инвентарь.`, false);
          } else {
            shopState.selectedInventoryId = item.id; showScreen(inventoryScreen); renderInventory(); return;
          }
          shopState.selectedInventoryId = item.id;
          renderShopCatalog(); renderInventory(); updateMachineUI();
          btn.textContent = 'В инвентаре';
        });
      });


      // --- Language settings (saved separately from game progress) ---
      const LANGUAGE_STORAGE_KEY = 'dandyWorldChessLanguage';
      const LANGUAGE_TEXT = {
        en: {
          vectorEdition: 'Vector Edition',
          chessTitle: 'Chess',
          menuDescription: "Visit Gordy and Bobette's shop, explore the pieces in your inventory, repair the ichor machine, or test the pieces!",
          shop: 'Shop',
          playBot: 'Play vs. Bot',
          playFriend: 'Play with a Friend',
          settings: 'Settings',
          language: 'Language',
          languageSaved: 'Your language choice is saved automatically.',
          performanceLabel: 'Performance optimization',
          performanceOff: 'Off (original graphics)',
          performanceLight: 'Light optimization',
          performanceMedium: 'Medium optimization',
          performanceFull: 'Full optimization',
          performanceOffDescription: 'Original graphics and effects. Optimization is disabled.',
          performanceLightDescription: 'Reduces the most noticeable decorative effects and pulsing animations.',
          performanceMediumDescription: 'Further reduces particles, movement animations, shadows and decorative effects.',
          performanceFullDescription: 'Maximum performance mode. Most animations, particles, shadows and visual effects are disabled.',
          performanceWarning: 'WARNING: THIS MODE MAY HAVE A VERY UNPLEASANT EFFECT ON HOW THE GAME LOOKS! Most visual effects and animations will be disabled.',
          performanceSaved: 'This setting is saved automatically and does not affect your game progress.'
        },
        ru: {
          vectorEdition: 'Векторное издание',
          chessTitle: 'Шахматы',
          menuDescription: 'Загляни в магазин к Горди и Бобетт, изучи фигуры в инвентаре, почини машину ради Ихора или проверь фигуры в тесте!',
          shop: 'Магазин',
          playBot: 'Играть с ботом',
          playFriend: 'Играть с другом',
          settings: 'Настройки',
          language: 'Язык',
          languageSaved: 'Выбранный язык сохраняется автоматически.',
          performanceLabel: 'Оптимизация производительности',
          performanceOff: 'Выключена (оригинальная графика)',
          performanceLight: 'Лёгкая оптимизация',
          performanceMedium: 'Средняя оптимизация',
          performanceFull: 'Полная оптимизация',
          performanceOffDescription: 'Оригинальная графика и эффекты. Оптимизация выключена.',
          performanceLightDescription: 'Убирает самые заметные декоративные эффекты и пульсирующие анимации.',
          performanceMediumDescription: 'Дополнительно сокращает частицы, анимации перемещения, тени и декоративные эффекты.',
          performanceFullDescription: 'Максимальная производительность. Большинство анимаций, частиц, теней и визуальных эффектов отключено.',
          performanceWarning: 'ПРЕДУПРЕЖДЕНИЕ: ЭТОТ РЕЖИМ МОЖЕТ ОЧЕНЬ НЕПРИЯТНО ПОВЛИЯТЬ НА ВНЕШНИЙ ВИД ИГРЫ! Большинство визуальных эффектов и анимаций будет отключено.',
          performanceSaved: 'Настройка сохраняется автоматически и не влияет на игровой прогресс.'
        },
        es: {
          vectorEdition: 'Edición vectorial',
          chessTitle: 'Ajedrez',
          menuDescription: 'Visita la tienda de Gordy y Bobette, explora las piezas de tu inventario, repara la máquina de icor o pon a prueba las piezas.',
          shop: 'Tienda',
          playBot: 'Jugar contra el bot',
          playFriend: 'Jugar con un amigo',
          settings: 'Ajustes',
          language: 'Idioma',
          languageSaved: 'Tu elección de idioma se guarda automáticamente.',
          performanceLabel: 'Optimización del rendimiento',
          performanceOff: 'Desactivada (gráficos originales)',
          performanceLight: 'Optimización ligera',
          performanceMedium: 'Optimización media',
          performanceFull: 'Optimización completa',
          performanceOffDescription: 'Gráficos y efectos originales. La optimización está desactivada.',
          performanceLightDescription: 'Reduce los efectos decorativos más visibles y las animaciones pulsantes.',
          performanceMediumDescription: 'Reduce aún más las partículas, las animaciones de movimiento, las sombras y los efectos decorativos.',
          performanceFullDescription: 'Rendimiento máximo. Se desactivan la mayoría de las animaciones, partículas, sombras y efectos visuales.',
          performanceWarning: 'ADVERTENCIA: ¡ESTE MODO PUEDE AFECTAR MUY DESAGRADABLEMENTE AL ASPECTO DEL JUEGO! Se desactivará la mayoría de los efectos visuales y animaciones.',
          performanceSaved: 'Esta opción se guarda automáticamente y no afecta al progreso.'
        }
      };


      // --- Full English localization layer. Russian remains the source language. ---
      const RU_TO_EN = {"Чёрные капельки (Ихор)": "Black droplets (Ichor)", "Ихор:": "Ichor:", "Серия побед (макс. 5): +2 Ихора за каждую победу в серии": "Win streak (max. 5): +2 Ichor for each win in a streak", "Серия:": "Streak:", "Ежедневные награды": "Daily Rewards", "Автосохранение активно": "Autosave is enabled", "⬇ Экспорт сохранения": "⬇ Export Save", "⬆ Импорт сохранения": "⬆ Import Save", "Лавка Dandy World": "Dandy's World Shop", "Горди и Бобетт • Делайла и Десса": "Gordy & Bobette • Delaila & Dessa", "В меню": "Main Menu", "Поговорить с Бобетт": "Talk to Bobette", "Поговорить с Горди": "Talk to Gordy", "Магазин фигур": "Piece Shop", "Цены в Ихоре": "Prices in Ichor", "Тест": "Test Board", "Инвентарь": "Inventory", "Работа": "Work", "Перейти в лавку Делайлы": "Go to Delaila's Shop", "Десса сидит на полке": "Dessa is sitting on the shelf", "Делайла стоит за прилавком": "Delaila is standing behind the counter", "ЛАВКА ДЕЛАЙЛЫ": "DELAILA'S SHOP", "← Вернуться к Горди и Бобетт": "← Return to Gordy & Bobette", "Прилавок Твистедов": "Twisteds' Counter", "Четыре тёмные фигуры — каждая за Ихор": "Four dark pieces — each costs Ichor", "Магазин Твистедов": "Twisteds' Shop", "Безликий Шримпо": "Faceless Shrimpo", "Потерянная Тиша": "Lost Tisha", "Длинная Шелли": "Long Shelly", "Твистед Пеббл": "Twisted Pebble", "Заменяет пешки c7 и g7 • ходит на 1 клетку вперёд в любом направлении, кроме назад.": "Replaces pawns c7 and g7 • moves 1 square forward in any direction, but not backward.", "Заменяет слона f8 • ходит ровно на 2 клетки по прямой.": "Replaces the bishop on f8 • moves exactly 2 squares in a straight line.", "Заменяет обе ладьи • вертикальные ходы и прыжки через одну клетку.": "Replaces both rooks • vertical moves and jumps over one square.", "Заменяет одну ладью • ладья + прыжок на внешнее кольцо.": "Replaces one rook • rook moves plus jumps to the outer ring.", "Витрина мультяшек": "Toons Showcase", "Покупай фигуры за Ихор. Нажми на купленную фигуру, чтобы перейти в Инвентарь.": "Buy pieces with Ichor. Select a purchased piece to open your Inventory.", "Скрыть": "Hide", "Работа • Машина Ихора": "Work • Ichor Machine", "Назад в магазин": "Back to Shop", "Экстрактор Ихора": "Ichor Extractor", "Крути вентиль, чтобы качать чёрный ихор, и попадай в зону при скиллчеке! За починенную машину: +1 Ихор.": "Turn the valve to pump black ichor, then hit the skill-check zone! Each repaired machine rewards +1 Ichor.", "В работе": "Working", "Заполнение машины Ихором:": "Machine Ichor level:", "Чёрный Ихор": "Black Ichor", "Нажми «Вентиль», чтобы начать подачу ихора в машину.": "Press “Valve” to start pumping ichor into the machine.", "Вентиль": "Valve", "Скиллчек": "Skill Check", "Появится во время вращения вентиля": "Appears while the valve is turning", "Нажать при скиллчеке! (Пробел / Клик)": "Hit during the skill check! (Space / Click)", "Починено машин всего:": "Machines repaired:", "Следующая машина (+1 Ихор получено!)": "Next Machine (+1 Ichor earned!)", "Инвентарь фигур": "Piece Inventory", "📖 Энциклопедия": "📖 Encyclopedia", "Мультяшки (Светлые)": "Toons (Light)", "Нажми на фигуру": "Select a piece", "Твистеды (Тёмные)": "Twisteds (Dark)", "Роль": "Role", "Выбери фигуру": "Select a piece", "Мастерство фигуры": "Piece Mastery", "Открыть мастерство фигуры": "Open Piece Mastery", "Как ходит:": "Movement:", "Расположение в начале партии:": "Starting Position:", "Слот в команде:": "Team Slot:", "Подсказка игры": "Game Tip", "Путь мультяшки": "Toon's Journey", "✦ Мастерство": "✦ Mastery", "Чёрно-белый мультяшный стиль": "Monochrome Toon Style", "Выполни все испытания, чтобы открыть винтажную модель.": "Complete all challenges to unlock the vintage model.", "заданий": "tasks", "Выполняй задания в обычных партиях против бота или друга.": "Complete tasks in regular matches against the bot or a friend.", "✦ Забрать чёрно-белый скин": "✦ Claim Monochrome Skin", "Использовать обычную модель": "Use Normal Model", "Тактический справочник": "TACTICAL GUIDE", "📖 Энциклопедия дебютов": "📖 Opening Encyclopedia", "← Назад в инвентарь": "← Back to Inventory", "🌟 Мультяшки": "🌟 Toons", "🩸 Твистеды": "🩸 Twisteds", "Дебюты и гамбитные идеи": "Openings & Gambit Ideas", "Это авторские дебютные идеи, а не гарантированно выигрышные варианты. Следи за ответами соперника и проверяй легальность каждого хода на доске.": "These are original opening ideas, not guaranteed winning lines. Watch your opponent's replies and make sure every move is legal on the board.", "Режим теста фигур": "Piece Test Mode", "Очистить доску": "Clear Board", "В магазин": "Shop", "Выбери фигуру из палитры ниже и поставь её на любую клетку, либо нажми на фигуру на доске, чтобы проверить её ходы!": "Choose a piece from the palette below and place it on any square, or select a piece on the board to test its moves!", "Инструмент:": "Tool:", "Ластик (удалить)": "Eraser (remove)", "Твои фигуры (Мультяшки):": "Your Pieces (Toons):", "Фигуры противника (Твистеды):": "Opponent's Pieces (Twisteds):", "Подсказка: если инструмент не выбран (нажми повторно на активную кнопку палитры), клик по фигуре на тестовой доске покажет все её допустимые ходы и позволит походить ей!": "Tip: If no tool is selected (click the active palette button again to deselect it), selecting a piece on the test board will show all its legal moves and let you move it!", "Режим": "Mode", "Ход: Мультяшки": "Turn: Toons", "Заново": "Again", "Тренировка дебюта": "Opening Practice", "← К энциклопедии": "← Back to Encyclopedia", "Начать позицию заново": "Restart Position", "Выбери фигуру, чтобы сделать ход.": "Select a piece to make a move.", "Шахматная доска": "Chessboard", "Взято мультяшками:": "Captured by Toons:", "Пока пусто": "Nothing yet", "Взято твистедами:": "Captured by Twisteds:", "День 1: +3 • День 2: +5 • День 3: +6 • Далее: +5 Ихора. Сбрасывается каждую неделю или при пропуске дня!": "Day 1: +3 • Day 2: +5 • Day 3: +6 • Then: +5 Ichor. Resets every week or if you miss a day!", "Забрать награду": "Claim Reward", "Закрыть": "Close", "Результат партии": "Match Result", "Победа!": "Victory!", "Сыграть ещё": "Play Again", "Лифт прибывает...": "Elevator arriving...", "Выбор сложности": "Choose Difficulty", "Награда за победу над ботом: Лёгкий +2, Средний +5, Тяжёлый +10 Ихора (+ серия побед)": "Bot victory rewards: Easy +2, Medium +5, Hard +10 Ichor (+ win streak bonus)", "Бот использует платные фигуры (если доступны)": "Bot uses paid pieces (if available)", "За кого играть?": "Choose your side:", "Мультяшки": "Toons", "Твистеды": "Twisteds", "Особый режим": "Special Mode", "Обычная партия": "Standard Match", "Обычная партия без случайных событий.": "A standard match with no random events.", "Лёгкий (+2 Ихора)": "Easy (+2 Ichor)", "Средний (+5 Ихора)": "Medium (+5 Ichor)", "Тяжёлый (+10 Ихора)": "Hard (+10 Ichor)", "Отмена": "Cancel", "Почини машину!": "Repair the Machine!", "После десяти ходов генератор отключается. Поймай золотой импульс, чтобы запустить его снова.": "After ten moves, the generator shuts down. Catch the golden pulse to start it again.", "Успешные импульсы: 0/3": "Successful hits: 0/3", "Нажми кнопку, когда индикатор попадёт в золотую или зелёную зону.": "Press the button when the marker reaches the gold or green zone.", "Поймать импульс": "Catch the Pulse", "100 этажей пройдены!": "100 Floors Cleared!", "Ты победил в самом безумном испытании. Награда: 150 Ихора!": "You conquered the craziest challenge. Reward: 150 Ichor!", "Ура!": "Hooray!", "Гиги съела три чужие фигуры! Вытащить фигуру?": "Gigi has captured three enemy pieces! Spawn a piece?", "Да": "Yes", "Нет": "No", "Превращение пешки": "Pawn Promotion", "Способность Спраута!": "Sprout's Ability!", "Спраута съели, но он успевает возродить одного съеденного союзника на пустую клетку своей стороны!": "Sprout was captured, but can revive one captured ally on an empty square on his side!", "Сохранено": "Saved", "Сохранение недоступно в среде": "Saving is unavailable in this environment", "Файл сохранения экспортирован": "Save file exported", "Не удалось сохранить избранное дебютов:": "Could not save opening favorites:", "Файл не содержит объект сохранения.": "The file does not contain a save object.", "Некорректное количество Ихора.": "Invalid Ichor amount.", "Некорректная серия побед.": "Invalid win streak.", "Некорректное число починенных машин.": "Invalid number of repaired machines.", "Некорректные данные ежедневных наград.": "Invalid daily reward data.", "Некорректный номер дня ежедневных наград.": "Invalid daily reward day.", "Некорректный статус ежедневной награды.": "Invalid daily reward status.", "Некорректный статус испытания 100 этажей.": "Invalid 100 Floors challenge status.", "В сохранении отсутствует список открытых персонажей.": "The save is missing the unlocked character list.", "Некорректный список открытых персонажей.": "Invalid unlocked character list.", "Некорректный статус Твистедов.": "Invalid Twisteds status.", "Некорректная настройка Спраута.": "Invalid Sprout setting.", "Некорректная настройка Бокстена.": "Invalid Boxten setting.", "Некорректная настройка Браши.": "Invalid Brusha setting.", "Некорректные настройки персонажей.": "Invalid character settings.", "Некорректный прогресс мастерства.": "Invalid mastery progress.", "Некорректная запись мастерства.": "Invalid mastery entry.", "Некорректный счётчик мастерства.": "Invalid mastery counter.", "Некорректный статус скина мастерства.": "Invalid mastery skin status.", "Нельзя надеть незаработанный скин.": "You cannot equip a skin you haven't unlocked.", "Скин мастерства открыт до выполнения заданий.": "The mastery skin was unlocked before completing all tasks.", "Сохранение не найдено.": "Save not found.", "Не удалось экспортировать сохранение: ": "Could not export save: ", "Файл слишком большой или имеет неверный формат.": "The file is too large or has an invalid format.", "Файл создан другой игрой или имеет неподдерживаемую версию.": "This file was created by another game or uses an unsupported version.", "Импорт заменит текущий прогресс. Перед заменой игра создаст резервную копию текущего сохранения. Продолжить?": "Importing will replace your current progress. The game will create a backup before replacing it. Continue?", "Сохранение успешно импортировано! Игра сейчас перезапустится.": "Save imported successfully! The game will now restart.", "Не удалось импортировать сохранение: ": "Could not import save: ", "неверный формат файла": "invalid file format", "Не удалось прочитать файл сохранения.": "Could not read the save file.", "Повреждённое сохранение сохранено в резервную копию": "Corrupted save was backed up", "Выиграй 10 раз на средней сложности": "Win 10 matches on Medium difficulty", "Выиграй 12 раз на средней сложности": "Win 12 matches on Medium difficulty", "Выиграй 3 раза на тяжёлой сложности": "Win 3 matches on Hard difficulty", "Поставь 10 матов Дайлом": "Deliver checkmate with Dyle 10 times", "Поставь 3 шаха Дайлом": "Check the opponent with Dyle 3 times", "Сделай 30 ходов Дайлом": "Make 30 moves with Dyle", "Сделай 30 ходов": "Make 30 moves", "Сделай 20 ходов": "Make 20 moves", "Захвати 8 фигур": "Capture 8 pieces", "Возроди 2 союзников способностью Спраута": "Revive 2 allies using Sprout's ability", "Закрась 5 клеток способностью Браши": "Paint 5 squares using Brusha's ability", "Вытащи на доску 2 фигуры способностью Гиги": "Spawn 2 pieces using Gigi's ability", "Денди": "Dandy", "Горди": "Gordy", "Дайл": "Dyle", "Шелли": "Shelly", "Спраут": "Sprout", "Астро": "Astro", "Бобетт": "Bobette", "Ви": "Vee", "Джинджер": "Ginger", "Браша": "Brusha", "Поппи": "Poppy", "Гиги": "Gigi", "Бокстен": "Boxten", "Бесси": "Bessie", "Делайла": "Delaila", "Десса": "Dessa", "Диода": "Diode", "Король": "King", "Ферзь": "Queen", "Слон": "Bishop", "Конь": "Knight", "Ладья": "Rook", "Пешка": "Pawn", "Кошмар": "Nightmare", "Светлая сторона": "Light Side", "Тёмная сторона": "Dark Side", "Сторона мультяшек": "Toons Side", "Сторона твистедов": "Twisteds Side", "Обычный слон": "Regular Bishop", "обычный слон": "regular bishop", "Обычные пешки": "Regular Pawns", "обычные пешки": "regular pawns", "Обычные ладьи": "Regular Rooks", "обе Ви на доске": "both Vee pieces are on the board", "две обычные ладьи": "two regular Rooks", "базовые пешки": "regular pawns", "все Бокстены": "all Boxtens", "Мастерство завершено": "Mastery completed", "Награда готова!": "Reward ready!", "В инвентаре": "In Inventory", "Сначала купи": "Purchase this first", "Награда за это испытание уже была получена.": "The reward for this challenge has already been claimed.", "Невероятная победа!": "Incredible Victory!", "Ты одолел испытание 100 этажей!": "You conquered the 100 Floors challenge!", "Победа над ботом!": "Bot Victory!", "Поражение": "Defeat", "Партия окончена": "Game Over", "Победа Мультяшек!": "Toons Win!", "Победа Твистедов!": "Twisteds Win!", "Твои Твистеды поставили мат Мультяшкам!": "Your Twisteds checkmated the Toons!", "Твои мультяшки поставили мат Твистедам!": "Your Toons checkmated the Twisteds!", "Твистеды поставили мат твоему королю. Серия побед сброшена.": "The Twisteds checkmated your king. Your win streak has been reset.", "Поставлен шах и мат!": "Checkmate!", "Машина починена! +1 Ихор. Партия продолжается.": "Machine repaired! +1 Ichor. The match continues.", "Поймай импульс в золотой или зелёной зоне.": "Catch the pulse in the gold or green zone.", "Идеально! Золотой импульс!": "Perfect! Golden pulse!", "Хорошо! Импульс пойман.": "Nice! Pulse caught.", "Мимо! Попробуй ещё раз.": "Missed! Try again.", "Генератор снова заработал. Свет вернулся!": "The generator is running again. The lights are back!", "Фигура увязла в ихоре и пропустит свой следующий ход!": "The piece is stuck in ichor and will miss its next turn!", "Фигуры увязли в ихоре — сторона пропускает ход!": "The pieces are stuck in ichor — this side skips its turn!", "Твистеды попали на фиолетовую краску Браши и пропускают ход! Ходят Мультяшки.": "The Twisteds stepped on Brusha's purple paint and lose their turn! Toons to move.", "Союзника съели! Спраут обязан съесть вражескую фигуру.": "An ally was captured! Sprout must capture an enemy piece.", "Выбери подсвеченную клетку для хода.": "Choose a highlighted square to move.", "Партия завершена": "Match finished", "Твой ход": "Your turn", "Отлично! Позиция пройдена. Можно вернуться к энциклопедии или начать её заново.": "Great! Position completed. You can return to the encyclopedia or restart it.", "Найди подсвеченную фигуру и сделай указанный ход.": "Find the highlighted piece and make the indicated move.", "Позиция завершена": "Position completed", "Теперь нажми на подсвеченную клетку назначения.": "Now select the highlighted destination square.", "Попробуй выбрать подсвеченную фигуру — именно она должна сделать ход.": "Try selecting the highlighted piece — that is the piece you need to move.", "Выбор отменён. Выбери подсвеченную фигуру.": "Selection cancelled. Choose the highlighted piece.", "Это не тот ход. Подсветка показывает нужную клетку назначения.": "That's not the right move. The highlight shows the correct destination square.", "В этой позиции ход не прошёл проверку правил. Попробуй начать позицию заново.": "That move is not legal in this position. Try restarting the position.", "Позиция пройдена! Отличная работа.": "Position completed! Great job.", "Верно! Соперник ответил. Теперь выполни следующий подсвеченный ход.": "Correct! Your opponent has replied. Now make the next highlighted move.", "Случайные блэкауты на 3 хода, лужи ихора и ремонт машины каждые 10 ходов.": "Random 3-turn blackouts, ichor puddles, and machine repairs every 10 moves.", "Перемешанная задняя линия, почти постоянные опасности и бот на тяжёлой сложности. Награда за первую победу — 150 Ихора.": "A shuffled back rank, near-constant hazards, and a Hard-difficulty bot. First victory reward: 150 Ichor.", "Нажми на любую фигуру на доске, чтобы увидеть её ходы!": "Select any piece on the board to see its moves!", "Выбрана фигура «": "Selected piece “", "»: нажми на любую клетку доски, чтобы поставить её!": "”: select any square on the board to place it!", "Показаны ходы фигуры (": "Piece moves shown (", " доступно). Нажми на подсвеченную клетку, чтобы сходить!": " available). Select a highlighted square to move!", "Куплен «": "Purchased “", "» за ": "” for ", "Ихора! Фигура добавлена в инвентарь.": " Ichor! The piece has been added to your Inventory.", "Не хватает Ихора: для «": "Not enough Ichor: “", "” нужно ": "” costs ", ", у тебя ": "; you have ", "Сначала купи эту фигуру в магазине Твистедов за ": "Buy this piece in the Twisteds' Shop for ", " Ихора.": " Ichor.", "Слот ладей Твистедов (a8 и h8): ": "Twisteds' Rook slots (a8 and h8): ", "Длинная Шелли занимает обе ладьи": "Long Shelly occupies both rook slots", "Пеббл на h8 и обычная ладья на a8": "Pebble on h8 and a regular Rook on a8", "Сначала купи Длинную Шелли или Твистед Пеббла в магазине Твистедов.": "Buy Long Shelly or Twisted Pebble in the Twisteds' Shop first.", "Король команды (e1): сейчас ": "Team King (e1): currently ", "Король: Денди": "King: Dandy", "Король: Горди": "King: Gordy", "Слот обоих коней (b1 и g1): сейчас ": "Both Knight Slots (b1 and g1): currently ", "Кони: Астро": "Knights: Astro", "Вместо обоих коней: Бобетт": "Replace both Knights: Bobette", "Слот ферзя (d1): сейчас ": "Queen Slot (d1): currently ", "Ферзь: Дайл": "Queen: Dyle", "Ферзь: Бесси": "Queen: Bessie", "Крайние пешки (a2 и h2): сейчас ": "Outer Pawns (a2 and h2): currently ", "Поппи по краям": "Poppy on the outer files", "Двое Гиги (a2 и h2)": "Two Gigi (a2 and h2)", "Спраут занимает 1 место слона (жертвуем одной Шелли): сейчас ": "Sprout occupies one Bishop slot (replacing one Shelly): currently ", "обе Шелли на доске": "both Shelly pieces are on the board", "Поставить на c1": "Place on c1", "Поставить на f1": "Place on f1", "Не брать Спраута": "Don't use Sprout", "Купи Горди за ": "Buy Gordy for ", "Купи Бобетт за ": "Buy Bobette for ", "Купи Бесси за ": "Buy Bessie for ", "Купи Гиги за ": "Buy Gigi for ", "Купи Спраута за ": "Buy Sprout for ", "Купи Бокстена за ": "Buy Boxten for ", "Купи Джинджер (": "Buy Ginger (", "Купи Брашу (": "Buy Brusha (", " в Магазине, чтобы ": " in the Shop to ", " в Магазине!": " in the Shop!", "Ихора в Магазине": " Ichor in the Shop", "Сейчас вместо обеих ладей (a1 и h1) стоит Джинджер.": "Ginger currently replaces both rooks (a1 and h1).", "Браша стоит на ": "Brusha is on ", "Обе Ви": "Both Vee", "Вместо обеих ладей: Джинджер": "Replace both Rooks: Ginger", "Браша на a1": "Brusha on a1", "Браша на h1": "Brusha on h1", "Режим замены пешек: сейчас в строю ": "Pawn replacement mode: currently active: ", "Без замены пешек": "No pawn replacement", "1 пешка (e2)": "1 pawn (e2)", "Половина (4)": "Half (4)", "Все пешки (8)": "All pawns (8)", "Слот слона Твистедов (f8): сейчас ": "Twisteds' Bishop slot (f8): currently ", "Слоты c7 и g7: сейчас ": "Slots c7 and g7: currently ", "два Безликих Шримпо": "two Faceless Shrimpos", "Поставить Потерянную Тишу": "Use Lost Tisha", "Поставить двух Безликих Шримпо": "Use two Faceless Shrimpos", "Сейчас в основном составе занят слот «": "The active team slot is “", "» (": "” (", "Надеть чёрно-белую модель": "Equip Monochrome Model", "Выполняй задания в обычных партиях против бота или друга. Прогресс сохраняется автоматически.": "Complete tasks in regular matches against the bot or a friend. Progress is saved automatically.", "Все испытания пройдены! Забери свою винтажную награду.": "All challenges completed! Claim your vintage reward.", "💡 Совет: ": "💡 Tip: ", "Загляни в «3 Работа» — починишь машину ихора и получишь чёрные капельки!": "Visit “3. Work” to repair the Ichor machine and earn black droplets!", "За победу над ботом мы даём ихор + бонус за серию побед (до 5 подряд — по +2 за победу)!": "Beat the bot to earn Ichor, plus a win-streak bonus (up to 5 wins in a row, +2 per win)!", "Счастливых праздников! Чем мы с Горди можем тебе помочь сегодня?": "Happy holidays! How can Gordy and I help you today?", "Не забывай забирать ежедневные награды: 1-й день +3, 2-й день +5, 3-й день +6, а дальше по +5 Ихора!": "Don't forget to claim your daily rewards: +3 on day 1, +5 on day 2, +6 on day 3, then +5 Ichor each day!", "Если пропустить вход или наступит новая неделя, счётчик ежедневных наград сбросится!": "Missing a day or reaching a new week resets the daily reward streak!", "Ура, моя фигура очень крутая! Не забудь примерить её в Инвентаре (2)!": "Hooray, my piece is awesome! Don't forget to equip it in your Inventory (2)!", "БУ! Испугался? Хе-хе-хе! Добро пожаловать в нашу лавку!": "BOO! Did I scare you? Hehehe! Welcome to our shop!", "Какой заботливый выбор! Не забудь в Инвентаре (кнопка 2) выбрать, какого слона заменить на Спраута!": "What a thoughtful choice! In the Inventory (button 2), choose which Bishop to replace with Sprout!", "Ого, Спраут в команде! Береги его — если съедят союзника, он пойдёт мстить, а если съедят его, он кого-нибудь оживит!": "Wow, Sprout is on your team! Protect him — if an ally is captured, he must retaliate, and if he is captured, he revives an ally!", "Хе-хе, Бокстен! Он скачет по диагоналям вперёд как заводная шкатулка!": "Hehe, Boxten! He dashes forward diagonally like a wind-up toy!", "Замечательно! В Инвентаре (кнопка 2) ты можешь заменить Бокстеном одну пешку, половину или сразу всех!": "Wonderful! In the Inventory (button 2), you can replace one, half, or all of your Pawns with Boxten!", "Ууу, Браша устроит на доске фиолетовый беспорядок! Враги прилипнут к краске и пропустят ход!": "Ooooh, Brusha will make a purple mess on the board! Enemies will get stuck in the paint and lose a turn!", "Отличное пополнение! Загляни в Инвентарь (кнопка 2) и поставь Брашу вместо одной из ладей!": "A great addition! Open the Inventory (button 2) and replace one of your Rooks with Brusha!", "Хе-хе, Джинджер! Встаёт вместо обеих ладей и бьёт по прямым и вокруг себя!": "Hehe, Ginger! She replaces both Rooks and attacks along ranks, files, and nearby squares!", "Как мило! В Инвентаре (кнопка 2) поставь Джинджер вместо обеих ладей — она ходит и по вертикалям/горизонталям, и вокруг себя как король!": "How lovely! In the Inventory (button 2), replace both Rooks with Ginger — she moves along ranks and files and one square around herself like a King!", "Ууу, Бесси! Она может съесть союзника и вернуть его обратно после победы над врагом!": "Ooooh, Bessie! She can capture an ally and bring them back after defeating an enemy!", "Какая замечательная Бесси! В Инвентаре (кнопка 2) поставь её вместо ферзя Дайла!": "What a wonderful Bessie! In the Inventory (button 2), replace Dyle's Queen with her!", "Хе-хе, двое Гиги по краям! После трёх взятий вытащим случайную фигуру из команды!": "Hehe, two Gigi on the flanks! After three captures, we'll bring a random piece onto the board!", "Две Гиги на флангах — это очень весело! Включи их в Инвентаре (кнопка 2) вместо крайних Поппи!": "Two Gigi on the flanks are so much fun! Enable them in the Inventory (button 2) to replace the outer Poppies!", "Горди так гордится своей фигурой! Загляни в Инвентарь (кнопка 2), чтобы поставить его вместо короля!": "Gordy is so proud of his piece! Open the Inventory (button 2) to replace your King with him!", "Ого, Бобетт сама выходит на доску вместо обоих коней! Крутится как праздничный волчок!": "Wow, Bobette takes the board instead of both Knights! She spins around like a festive top!", "Счастливых праздников! Я заменю обоих коней и буду ходить по кругу — и буквой «Г», и на 1 клетку по горизонтали и вертикали!": "Happy holidays! I'll replace both Knights and move in a loop — like a Knight, plus one square horizontally or vertically!", "Ой, здравствуй! Добро пожаловать. Осматривайся, только ничего не урони, ладно?": "Oh, hello! Welcome. Have a look around, but try not to drop anything, okay?", "Я Делайла. Если ищешь что-то особенное, возможно, однажды оно появится у нас на полках.": "I'm Delaila. If you're looking for something special, perhaps it'll appear on our shelves one day.", "Десса, пожалуйста, не сиди на самом краю… Ох. Она опять меня не слушает.": "Dessa, please don't sit so close to the edge… Oh. She's not listening to me again.", "У нас пока тихий день. Можешь просто поболтать — я не против!": "It's a quiet day here. Feel free to chat — I don't mind!", "ПИИП! *довольно мигает экраном*": "BEEP! *the screen flashes happily*", "*Десса свешивает ножки с полки и радостно машет руками.*": "*Dessa dangles her legs from the shelf and waves happily.*", "БИ-БИП! *на экране появляется маленькое сердечко*": "BEEP-BEEP! *a little heart appears on the screen*", "*Десса наклоняет антенну, будто внимательно тебя слушает.*": "*Dessa tilts her antenna as if listening carefully.*", "Уже получено сегодня": "Already claimed today", "Возвращайся завтра за следующей наградой!": "Come back tomorrow for your next reward!", "Забрать +": "Claim +", "Сегодня доступен День ": "Day available today: ", "Готово!": "Ready!", "СКИЛЛЧЕК! Попади в серую или золотую зону!": "SKILL CHECK! Hit the grey or gold zone!", "Машина заполнена чёрным ихором! Ты получил +1 Ихор! Нажми «Следующая машина» для новой.": "The machine is full of black ichor! You earned +1 Ichor! Press “Next Machine” to start another.", "Идеальное попадание в золотую зону! +28% ихора!": "Perfect hit in the gold zone! +28% ichor!", "Скиллчек пройден! +18% ихора в резервуар.": "Skill check passed! +18% ichor in the tank.", "Промах по скиллчеку! Машина шумит и теряет 12% ихора.": "Missed the skill check! The machine rattles and loses 12% ichor.", "Новая машина готова к ремонту! Крути вентиль и следи за скиллчеками.": "A new machine is ready for repair! Turn the valve and watch for skill checks.", "Вентиль крутится... чёрный ихор наполняет машину!": "The valve is turning... black ichor is filling the machine!", "✓ В инвентаре": "✓ In Inventory", "Купить (": "Buy (", "Заработай Ихор в боях с ботом, на Работе (3) или в Ежедневных наградах!": "Earn Ichor in bot matches, at Work (3), or from Daily Rewards!", "Мастерство:": "Mastery:", "Сейчас": "Currently", "Нажми": "Select", "Ура": "Hooray", "Ходит на 1 клетку в любом направлении (по горизонтали, вертикали или диагонали). Не может вставать на клетку под боем. Участвует в рокировке с Ви.": "Moves one square in any direction (horizontally, vertically, or diagonally). Cannot move to an attacked square. Can castle with Vee.", "В начале партии стоит на клетке e1 (нижний ряд, пятая клетка слева, рядом с Дайлом).": "Starts on e1 (bottom rank, fifth square from the left, next to Dyle).", "Денди — сердце команды: держи его в центре первого ряда (e1) и при первой возможности уводи в рокировку за пешек Поппи!": "Dandy is the heart of the team: keep him near the center of the back rank (e1) and castle behind Poppy's Pawns when possible!", "Стоит вместо короля: ходит как король и дополнительно на 1 клетку влево и вправо.": "Replaces the King: moves like a King, plus one square to the left or right.", "Ставится вместо короля (e1). Ходит на 1 клетку в любом направлении как король, а также может шагать на 1 клетку влево и вправо от себя.": "Replaces the King (e1). Moves one square in any direction like a King, and can also move one square to the left or right.", "Заменяет короля Денди на клетке e1.": "Replaces Dandy as the King on e1.", "Ура, моя фигура очень крутая! Используй Горди для гибких манёвров по горизонтали и держи его в безопасности.": "Hooray, my piece is awesome! Use Gordy for flexible horizontal maneuvers and keep him safe.", "Ходит на любое количество свободных клеток по прямой (вертикаль, горизонталь) и по диагонали.": "Moves any number of unobstructed squares in straight lines or diagonally.", "В начале партии стоит на клетке d1 (жёлтая клетка в центре нижнего ряда).": "Starts on d1 (the yellow square near the center of the bottom rank).", "Ферзь любит открытые линии и свой цвет: позиция d1 даёт Дайлу мгновенный контроль центральных диагоналей.": "The Queen thrives on open lines: d1 gives Dyle immediate control of the central diagonals.", "Ходит как ферзь (кроме 8 клеток вокруг себя), плюс 1 клетка вперёд и 1 назад. Возвращает съеденного союзника!": "Moves like a Queen except for the 8 adjacent squares, plus one square forward or backward. Can bring back a captured ally!", "Стоит на доске вместо ферзя (d1). Ходит как ферзь на расстояние от 2 клеток и дальше (не на 8 клеток вокруг себя), но дополнительно ходит на 1 клетку строго вперёд и на 1 клетку строго назад. Раз за игру может съесть одну любую фигуру из своей команды — после того как Бесси съест другую фигуру противника, союзник возвращается на доску.": "Replaces the Queen on d1. Moves like a Queen from a distance of 2 squares or more (not to any of the 8 adjacent squares), and can also move exactly one square forward or backward. Once per game, Bessie can capture one of her own pieces; after she captures an enemy piece, that ally returns to the board.", "Заменяет ферзя Дайла на клетке d1.": "Replaces Dyle as the Queen on d1.", "Сначала выбери союзника (подсвечен красным кругом) для Бесси, а затем съешь вражескую фигуру — союзник вернётся на сохранённую клетку!": "First select an ally for Bessie (marked with a red circle), then capture an enemy piece — your ally will return to its saved square!", "Ходит на любое количество свободных клеток исключительно по диагоналям одного цвета.": "Moves any number of unobstructed squares diagonally on the same color.", "В начале партии две Шелли стоят на клетках c1 (тёмная) и f1 (светлая). Одну из них можно заменить на Спраута.": "At the start, the two Shelly pieces occupy c1 (dark) and f1 (light). One can be replaced with Sprout.", "Лучше всего ставить замену слона на f1 или c1, чтобы сразу открыть длинную диагональ после хода центральной пешки!": "Place the Bishop replacement on f1 or c1 to open a long diagonal as soon as a central Pawn moves!", "Ходит на 3 клетки рядом перед собой и на 1 назад. Возрождает союзника при гибели!": "Moves up to 3 squares straight ahead in a row, and one square backward. Revives an ally when captured!", "Ходит как урезанный король: на 3 клетки в ряд прямо перед собой (вперёд-влево, прямо вперёд, вперёд-вправо) и на 1 клетку строго назад. Если в команде съели союзника, Спраут обязан съесть врага (если может). Когда съедают самого Спраута, он возрождает любую съеденную фигуру твоей команды на пустой клетке своей стороны.": "Moves like a limited King: up to 3 squares in a row directly forward (forward-left, straight ahead, forward-right), and exactly one square backward. If an ally is captured, Sprout must capture an enemy if possible. When Sprout is captured, he revives one captured ally on an empty square on his side.", "Занимает место одного слона (c1 или f1) — ради Спраута нужно пожертвовать одной Шелли.": "Replaces one Bishop on c1 or f1 — one Shelly must be sacrificed to use Sprout.", "Ставь Спраута на c1 или f1 (жертвуя одним слоном) и выводи во второй эшелон, чтобы он мог мстить за союзников и прикрывать центр.": "Place Sprout on c1 or f1 (replacing one Bishop) and develop him behind the front line so he can avenge allies and protect the center.", "Ходит буквой «Г» (на 2 клетки по прямой и 1 вбок). Единственная фигура, способная перепрыгивать через другие фигуры.": "Moves in an L-shape (two squares in one direction and one to the side). The only piece that can jump over other pieces.", "В начале партии два Астро стоят на клетках b1 и g1 рядом с ладьями Ви.": "At the start, the two Astro pieces occupy b1 and g1 next to Vee's Rooks.", "Позиции b1 и g1 идеальны для старта: Астро может вступить в игру уже на первом ходу, перепрыгнув через ряд Поппи.": "Squares b1 and g1 are ideal starting positions: Astro can enter the game on the first move by jumping over the Poppy Pawns.", "Заменяет обоих коней (b1 и g1) и ходит по кругу: буквой «Г» + на 1 клетку по горизонтали и вертикали!": "Replaces both Knights (b1 and g1). Moves in an L-shape, plus one square horizontally or vertically!", "Стоит вместо обоих коней Астро на клетках b1 и g1. Ходит как конь буквой «Г», но дополнительно может сходить на 1 клетку по горизонтали и вертикали (вверх, вниз, влево и вправо) — движется словно по кругу вокруг себя.": "Replaces both Astro Knights on b1 and g1. Moves like a Knight in an L-shape, but can also move one square horizontally or vertically — as if circling around itself.", "Заменяет обоих коней Астро на клетках b1 и g1.": "Replaces both Astro Knights on b1 and g1.", "Две Бобетт на b1 и g1 сочетают прыжки буквой «Г» и ближние ходы по горизонтали и вертикали — отличный контроль вокруг!": "Two Bobettes on b1 and g1 combine Knight jumps with short horizontal and vertical moves — excellent control nearby!", "Ходит на любое количество свободных клеток по вертикали или горизонтали. Участвует в рокировке с Денди.": "Moves any number of unobstructed squares vertically or horizontally. Can castle with Dandy.", "В начале партии две Ви занимают угловые клетки a1 и h1. Одну из них можно заменить на Брашу, а обе — на Джинджер.": "At the start, the two Vee pieces occupy the corner squares a1 and h1. One can be replaced with Brusha, or both with Ginger.", "Угловые клетки a1 и h1 защищают фланги и позволяют сделать рокировку в нужный момент.": "The corner squares a1 and h1 defend the flanks and allow castling at the right moment.", "Стоит вместо обеих ладей (a1 и h1): ходит по вертикали и горизонтали как ладья + вокруг себя как король!": "Replaces both Rooks (a1 and h1): moves like a Rook along ranks and files, plus one square around itself like a King!", "Стоит вместо обеих ладей на клетках a1 и h1. Ходит на любое количество свободных клеток по вертикали и горизонтали (как ладья), а также на 1 клетку в любом из 8 направлений вокруг себя (как король).": "Replaces both Rooks on a1 and h1. Moves any number of unobstructed squares vertically or horizontally like a Rook, plus one square in any of the 8 directions around itself like a King.", "Заменяет обе ладьи на клетках a1 и h1.": "Replaces both Rooks on a1 and h1.", "Две Джинджер на a1 и h1 сочетают дальний бой по прямым и шаг вокруг себя — мощнейшая пара фланговых фигур!": "Two Gingers on a1 and h1 combine long-range attacks with a one-square move around themselves — a powerful pair on the flanks!", "Ходит на 2 клетки вперёд и на 1 вправо/влево. Замазывает клетку фиолетовой краской!": "Moves 1 or 2 squares forward, or one square left or right. Covers a square with purple paint!", "Ставится вместо одной из ладей (a1 или h1). Ходит на 2 клетки вперёд (шаг на 1 или 2 клетки вперёд) и на 1 клетку вправо и влево от себя (в этих же направлениях может бить врага). Когда Браша съедает врага, клетка замазывается фиолетовой краской: если противник наступит на неё, он теряет следующий ход.": "Replaces one Rook (a1 or h1). Moves one or two squares forward, or one square left or right; it can capture enemies in those directions. When Brusha captures an enemy, the square is covered in purple paint. An opponent who steps on it loses their next turn.", "Заменяет одну из ладей Ви на угловой клетке a1 или h1.": "Replaces one of Vee's Rooks on a1 or h1.", "Поставь Брашу на a1 или h1: быстро выведи её в центр по вертикали, чтобы закрасить ключевые клетки фиолетовой краской!": "Place Brusha on a1 or h1 and move her toward the center along the file to paint key squares purple!", "Ходит вперёд на 1 клетку (или на 2 клетки со стартовой линии), а бьёт на 1 клетку по диагонали вперёд. Дойдя до конца доски, превращается в любую фигуру.": "Moves forward one square (or two from its starting rank), and captures one square diagonally forward. Upon reaching the far rank, it promotes to any piece.", "В начале партии восемь Поппи выстраиваются стеной по всей второй горизонтали (a2–h2).": "At the start, eight Poppy Pawns form a line across the second rank (a2–h2).", "Центральные слоты d2 и e2 первыми вступают в бой — туда лучше ставить самых активных пешек!": "The central squares d2 and e2 are usually the first to see action — place your most active Pawns there!", "Ходит как пешка, но может на 1 клетку назад. Двое Гиги стоят вместо крайних Поппи (a2 и h2).": "Moves like a Pawn, but can also move one square backward. Two Gigi replace the outer Poppies on a2 and h2.", "Стоят (их двое) вместо двух Поппи по самым бокам (a2 и h2). Ходят как пешка (на 1 клетку вперёд, с начала на 2, бьют по диагонали вперёд), но могут сходить и на 1 клетку назад. После того как съела три чужие фигуры, появляется окно «Вытащить фигуру?»: если «Да», на месте первой съеденной фигуры появляется случайная фигура твоей команды.": "Two Gigi replace the outer Poppies on a2 and h2. They move like Pawns (one square forward, two from the starting rank, and capture diagonally forward), but can also move one square backward. After capturing three enemy pieces, a “Spawn a piece?” prompt appears. If you choose “Yes”, a random piece from your team appears on the square of the first captured enemy.", "Заменяют крайних Поппи на клетках a2 и h2.": "Replace the outer Poppies on a2 and h2.", "Гиги может отступать на 1 клетку назад и вызывать подкрепление на месте своего первого взятия после 3 съеденных врагов!": "Gigi can retreat one square and summon reinforcements on the first capture square after capturing 3 enemies!", "Ходит на 1–2 клетки вперёд по диагонали. Превращается в конце доски (кроме Шелли)!": "Moves 1–2 squares diagonally forward. Promotes at the end of the board (except to Shelly)!", "Ставится вместо одной пешки, половины пешек или всех пешек сразу. Ходит на 1 или 2 клетки по диагонали вперёд (вперёд-влево и вперёд-вправо, перепрыгивать через фигуры не может), а также бьёт по этим диагоналям. Дойдя до конца доски, превращается в ферзя, ладью или коня — но не в слона (Шелли).": "Can replace one Pawn, half of the Pawns, or all of them. Moves one or two squares diagonally forward (forward-left or forward-right; cannot jump over pieces) and captures along those diagonals. On reaching the far rank, promotes to a Queen, Rook, or Knight — but not to a Bishop (Shelly).", "Занимает слоты второй горизонтали (a2–h2): 1 пешку (e2), половину ряда (a2, c2, e2, g2) или весь ряд.": "Occupies slots on the second rank (a2–h2): one Pawn (e2), half the rank (a2, c2, e2, g2), or the entire rank.", "В инвентаре можно выбрать замену 1 пешки, половины пешек или всех 8 пешек на Бокстена — диагональный рывок на 2 клетки ломает оборону Твистедов!": "In the Inventory, you can replace 1, 4, or all 8 Pawns with Boxten — his two-square diagonal dash can break the Twisteds' defense!", "Ходит на 1 клетку в любую сторону. Если Делайла получает мат, партия заканчивается.": "Moves one square in any direction. If Delaila is checkmated, the match ends.", "В начале партии стоит на клетке e8 в верхнем ряду.": "Starts on e8, on the top rank.", "Стартовая клетка e8 симметрична Денди и даёт выбор между короткой и длинной рокировкой.": "The starting square e8 mirrors Dandy's position and allows either kingside or queenside castling.", "Ходит на любое число клеток по вертикали, горизонтали и диагоналям.": "Moves any number of squares vertically, horizontally, or diagonally.", "В начале партии стоит на клетке d8 (коричневая клетка в центре верхнего ряда).": "Starts on d8 (the brown square near the center of the top rank).", "Клетка d8 позволяет Дессе быстро выходить на атакующие диагонали.": "Square d8 gives Dessa quick access to attacking diagonals.", "Перемещается на любое расстояние по диагоналям своего цвета.": "Moves any distance diagonally on its square color.", "В начале партии занимает клетки c8 и f8.": "Starts on c8 and f8.", "Клетки c8 и f8 контролируют обе главные диагонали доски.": "Squares c8 and f8 control both main diagonals of the board.", "Прыгает буквой «Г» через любые фигуры на доске.": "Jumps in an L-shape over any pieces on the board.", "В начале партии стоит на клетках b8 и g8.": "Starts on b8 and g8.", "Со стартовых клеток b8 и g8 Твистед Астро сразу угрожает центру.": "From b8 and g8, Twisted Astro immediately threatens the center.", "Двигается по прямым линиям (вертикалям и горизонталям) на любое число свободных клеток.": "Moves any number of unobstructed squares along ranks and files.", "В начале партии занимает углы a8 и h8.": "Starts on the corner squares a8 and h8.", "Углы a8 и h8 — классические опорные точки для ладей.": "The a8 and h8 corners are classic rook positions.", "Идёт вниз на 1 клетку (или на 2 со стартовой 7-й линии), атакует по диагонали на 1 клетку.": "Moves down one square (or two from the starting seventh rank) and captures one square diagonally.", "В начале партии восемь Диод стоят на седьмой горизонтали (a7–h7).": "At the start, eight Diodes stand on the seventh rank (a7–h7).", "Клетки d7 и e7 — ключевые для захвата центра в дебюте.": "Squares d7 and e7 are key to controlling the center in the opening.", "Ходит ровно на 2 клетки по вертикали или горизонтали. Не ходит по диагонали и не может перепрыгивать через фигуры.": "Moves exactly 2 squares vertically or horizontally. Cannot move diagonally or jump over pieces.", "Заменяет одного из слонов Твистедов на f8.": "Replaces one of the Twisteds' Bishops on f8.", "Используй её для резких перемещений по открытым вертикалям и горизонталям.": "Use her for sudden moves along open files and ranks.", "Ходит на одну клетку вокруг себя в любом направлении, кроме назад (для Твистедов — вверх по доске).": "Moves one square around itself in any direction except backward (up the board for the Twisteds).", "Заменяет две пешки Твистедов на c7 и g7 (зеркальные позиции C2 и G2 со стороны Мультяшек).": "Replaces the Twisteds' Pawns on c7 and g7 (the mirror positions of c2 and g2 from the Toons' side).", "Не оставляй его без прикрытия: он силён в ближнем бою, но не умеет отступать.": "Don't leave him unprotected: he's strong at close range, but cannot retreat.", "Заменяет обе ладьи. Ходит по вертикали на любое расстояние и прыгает через одну клетку влево/вправо на ту же или следующую по направлению сторону строку.": "Replaces both Rooks. Moves any distance vertically and can jump one square left or right on the same rank or the next rank in that direction.", "Ходит по вертикали на любое число клеток, пока путь свободен. Также прыгает на 2 клетки влево или вправо, на той же горизонтали либо на одну клетку вперёд. Прыжки не блокируются промежуточными фигурами.": "Moves any number of squares vertically while the path is clear. It can also jump two squares left or right on the same rank or one rank forward. These jumps are not blocked by intervening pieces.", "Заменяет обе ладьи Твистедов на a8 и h8.": "Replaces both Twisteds' Rooks on a8 and h8.", "Используй вертикальные линии для дальнего давления, а прыжки — чтобы обходить плотные построения.": "Use open files for long-range pressure and jumps to bypass crowded formations.", "Ходит как ладья и прыгает на 16 клеток внешнего кольца вокруг себя.": "Moves like a Rook and can jump to any of the 16 squares on the outer ring around itself.", "Ходит по вертикалям и горизонталям на любое расстояние, а также может прыгнуть на любую из 16 клеток внешнего кольца вокруг себя (периметр 5×5, на расстоянии двух клеток).": "Moves any distance along ranks and files, and can jump to any of the 16 squares on the outer ring around itself (the perimeter of a 5×5 area, two squares away).", "Заменяет правую ладью Твистедов на h8. Левая ладья на a8 остаётся обычной. При включении Длинной Шелли она занимает обе ладьи, поэтому фигуры взаимоисключающие.": "Replaces the Twisteds' right Rook on h8. The left Rook on a8 remains standard. Long Shelly replaces both Rooks, so these two pieces cannot be equipped together.", "Пеббл сочетает дальние прямые атаки с неожиданными прыжками на два поля.": "Pebble combines long-range straight attacks with unexpected two-square jumps.", "🎄 Новогодний гамбит": "🎄 New Year Gambit", "🎁 Карусель Бобетт": "🎁 Bobette Carousel", "🧡 Перекрёстная атака Джинджер": "🧡 Ginger's Crossfire", "📦 Гамбит Бокстена": "📦 Boxten Gambit", "🩸 Гамбит потерянной Тиши": "🩸 Lost Tisha Gambit", "👁️ Безликое наступление": "👁️ Faceless Advance", "🦐 Охота Шримпо": "🦐 Shrimpo Hunt", "🌑 Тёмный прорыв": "🌑 Dark Breakthrough", "Джинджер + Бобетт": "Ginger + Bobette", "Двойной конь": "Double Knight", "Джинджер + контроль центра": "Ginger + Center Control", "Диагональный рывок": "Diagonal Dash", "Тиша + вскрытие центра": "Tisha + Open Center", "Два Шримпо": "Two Shrimpos", "Ближний бой + ловушка": "Close Combat + Trap", "Тиша + пешечный прорыв": "Tisha + Pawn Breakthrough", "Средняя": "Medium", "Лёгкая": "Easy", "Экспериментальная": "Experimental", "Идея быстрого развития обеих Бобетт и активизации Джинджер. Не пытайся вывести всех любой ценой: сначала освободи им клетки и не отдавай центр бесплатно.": "The idea is to develop both Bobettes quickly and activate Ginger. Don't rush to bring every piece out: clear their paths first and don't give away the center for free.", "1. d4 — занимаем центр пешкой.": "1. d4 — occupy the center with a Pawn.", "… d5 — типичный ответ соперника.": "… d5 — a typical opponent response.", "2. Кc3 — выводим Бобетт с b1 на c3.": "2. Nc3 — develop Bobette from b1 to c3.", "… Кf6 — соперник развивает фигуру.": "… Nf6 — the opponent develops a piece.", "3. e4!? — предлагаем центральную пешку ради темпа.": "3. e4!? — offer a central Pawn to gain tempo.", "… dxe4 4. Бобетт c3xe4 — возвращаем пешку и активируем фигуру.": "… dxe4 4. Bobette c3xe4 — recapture the Pawn and activate the piece.", "Джинджер контролирует прямые линии, а Бобетт быстро маневрирует. Их сила — в контроле разных дистанций.": "Ginger controls straight lines, while Bobette manoeuvres quickly. Their strength lies in controlling different ranges.", "Это гамбитная идея, а не форсированный выигрыш.": "This is a gambit idea, not a forced win.", "План строится вокруг центрального прыжка Бобетт. Её дополнительные короткие ходы позволяют не только атаковать, но и быстро перестраиваться.": "The plan revolves around Bobette's central jump. Her extra short moves let her attack and quickly reposition.", "1. d4 d5 — борьба за центр.": "1. d4 d5 — fight for the center.", "2. Бобетт b1–c3 — атакуем центральные клетки.": "2. Bobette b1–c3 — attack the central squares.", "3. e4!? — предлагаем пешку.": "3. e4!? — offer a Pawn.", "… dxe4 4. Бобетт c3xe4 — возвращаем материал.": "… dxe4 4. Bobette c3xe4 — regain the material.", "Не ставь обе Бобетт на одну линию атаки.": "Don't place both Bobettes on the same attacking line.", "Если соперник не берёт пешку e4, оцени центр заново.": "If your opponent doesn't capture the e4 Pawn, reassess the center.", "Джинджер подключается к атаке по открытой вертикали, пока пешки и лёгкие фигуры занимают центр. Важно не выпускать её слишком рано под размен.": "Ginger joins the attack along an open file while Pawns and minor pieces occupy the center. Don't bring her out too early where she can be traded.", "1. e4 — освобождаем диагонали и центр.": "1. e4 — open the diagonals and the center.", "… e5 — соперник отвечает симметрично.": "… e5 — the opponent responds symmetrically.", "2. Кf3 — развиваем фигуру с темпом.": "2. Nf3 — develop with tempo.", "… Кc6 — соперник защищает пешку.": "… Nc6 — the opponent defends the Pawn.", "3. d4 — вскрываем центр и готовим активизацию Джинджер.": "3. d4 — open the center and prepare to activate Ginger.", "Перед выходом Джинджер проверь, что её линия не перекрыта своими фигурами.": "Before bringing Ginger out, make sure your own pieces aren't blocking her line.", "Не меняй центральные пешки автоматически: сначала оцени, какие линии откроются.": "Don't automatically trade central Pawns: first consider which lines will open.", "Бокстен использует диагональные шаги, чтобы быстро давить на центр. Его продвижение может создать темп, но оставляет важные поля без пешечной защиты.": "Boxten uses diagonal moves to pressure the center quickly. His advance can gain tempo, but leaves important squares without Pawn protection.", "1. d4 — занимаем центр.": "1. d4 — occupy the center.", "… d5 — соперник отвечает.": "… d5 — the opponent responds.", "2. e3 — поддерживаем центр.": "2. e3 — support the center.", "… Кf6 — соперник развивает коня.": "… Nf6 — the opponent develops a Knight.", "3. Бокстен e2–g4 — диагональный рывок возможен только при свободном пути и подходящей позиции.": "3. Boxten e2–g4 — the diagonal dash is possible only if the path is clear and the position allows it.", "Бокстен ходит по диагонали на одну или две клетки; проверяй промежуточную клетку.": "Boxten moves one or two squares diagonally; check that the intermediate square is clear.", "Не считай ранний рывок обязательным: иногда развитие обычной фигуры полезнее.": "Don't treat an early dash as mandatory: developing a regular piece may be more useful.", "Тиша помогает создавать давление на центральные поля. Гамбитная часть — временная отдача пешки ради темпа.": "Tisha helps create pressure on central squares. The gambit element is a temporary Pawn sacrifice to gain tempo.", "1. e4 — мультяшки занимают центр.": "1. e4 — the Toons occupy the center.", "… f5!? — Твистеды продвигают пешку f7 на f5.": "… f5!? — the Twisteds advance the f7 Pawn to f5.", "2. exf5 — соперник может забрать пешку.": "2. exf5 — the opponent may capture the Pawn.", "… Тиша f8–f6 — выводим Тишу, если промежуточная клетка свободна.": "… Tisha f8–f6 — develop Tisha if the intermediate square is clear.", "3. d4 — соперник укрепляет центр.": "3. d4 — the opponent reinforces the center.", "Тиша перемещается ровно на две клетки по вертикали или горизонтали.": "Tisha moves exactly two squares vertically or horizontally.", "Продвижение f-пешки ослабляет королевский фланг.": "Advancing the f-Pawn weakens the kingside.", "Используй Шримпо для раннего контроля ближних центральных клеток.": "Use Shrimpo to control nearby central squares early.", "… Шримпо c7–c6 — первый шаг к центральной зоне.": "… Shrimpo c7–c6 — the first step toward the center.", "2. e4 — соперник расширяет центр.": "2. e4 — the opponent expands in the center.", "… Шримпо c6–d5 — если клетка d5 свободна, Шримпо занимает её.": "… Shrimpo c6–d5 — if d5 is clear, Shrimpo occupies it.", "3. Кc3 — мультяшки усиливают давление.": "3. Nc3 — the Toons increase the pressure.", "Шримпо ходит на одну клетку вокруг себя, кроме назад.": "Shrimpo moves one square around itself, except backward.", "Шримпо легко ограничить дальнобойными фигурами.": "Long-range pieces can easily restrict Shrimpo.", "Шримпо стремится занять соседние клетки и ограничить продвижение противника. Не отправляй его одного: поддержка пешек и фигур особенно важна.": "Shrimpo aims to occupy adjacent squares and restrict the opponent's advance. Don't send him alone: support from Pawns and other pieces is especially important.", "… Шримпо c7–c6 — начинаем сближение.": "… Shrimpo c7–c6 — begin closing in.", "2. d4 — соперник укрепляет центр.": "2. d4 — the opponent reinforces the center.", "… Шримпо c6–d5 — занимаем соседнее центральное поле.": "… Shrimpo c6–d5 — occupy an adjacent central square.", "3. Кc3 — соперник усиливает давление.": "3. Nc3 — the opponent increases the pressure.", "Шримпо не умеет отступать назад, поэтому заранее оставь ему безопасные соседние клетки.": "Shrimpo cannot move backward, so make sure he has safe adjacent squares before advancing.", "Если противник перекроет путь, Шримпо может оказаться отрезан от игры.": "If the opponent blocks his path, Shrimpo may be cut off from the game.", "План строится на своевременном продвижении пешки и использовании необычного хода Тиши для давления по прямой.": "The plan relies on advancing a Pawn at the right moment and using Tisha's unusual straight-line move to apply pressure.", "… e5 — отвечаем борьбой за центр.": "… e5 — contest the center.", "… d6 — укрепляем центральную пешку.": "… d6 — reinforce the central Pawn.", "3. d4 — соперник вскрывает центр.": "3. d4 — the opponent opens the center.", "… Тиша f8–f6 — ищем активную линию, если путь свободен.": "… Tisha f8–f6 — seek an active line if the path is clear.", "Тиша особенно полезна на открытых вертикалях и горизонталях.": "Tisha is especially useful on open files and ranks.", "Не открывай центр, пока король остаётся в опасности.": "Don't open the center while your King is still in danger.", "Позиция 1 — Бобетт и Джинджер": "Position 1 — Bobette and Ginger", "Сначала займи центр, затем выведи именно Бобетт. После ответа соперника расчисти вертикаль для Джинджер.": "First occupy the center, then develop Bobette. After your opponent replies, clear a file for Ginger.", "Позиция 2 — вторая Бобетт": "Position 2 — Second Bobette", "Развивай Бобетт с другого фланга, а затем освободи вертикаль для второй Джинджер.": "Develop Bobette on the other flank, then clear a file for the second Ginger.", "Позиция 1 — центральный прыжок": "Position 1 — Central Jump", "Выведи Бобетт на c3. После ответа соперника используй её необычный ход, чтобы взять пешку d5.": "Develop Bobette to c3. After your opponent replies, use her unusual move to capture the d5 Pawn.", "Позиция 2 — карусель с другого фланга": "Position 2 — Carousel from the Other Flank", "Начни со второй Бобетт, затем используй её прыжок для захвата центральной пешки.": "Start with the second Bobette, then use her jump to capture a central Pawn.", "Позиция 1 — открытая вертикаль a": "Position 1 — Open a-file", "Уведи пешку с a2 сразу на a4. Это освободит путь Джинджер с a1 на a3.": "Move the Pawn from a2 to a4 in one move. This clears the path for Ginger to move from a1 to a3.", "Позиция 2 — открытая вертикаль h": "Position 2 — Open h-file", "Освободи линию h и выведи Джинджер с противоположного края доски.": "Clear the h-file and develop Ginger from the opposite side of the board.", "Позиция 1 — диагональный рывок": "Position 1 — Diagonal Dash", "Бокстен стоит на e2. Его особый ход позволяет пройти по диагонали сразу на g4.": "Boxten starts on e2. His special move lets him travel diagonally to g4 in one move.", "Позиция 2 — рывок к c4": "Position 2 — Dash to c4", "Попробуй другой диагональный маршрут Бокстена: с e2 на c4.": "Try another diagonal route for Boxten: from e2 to c4.", "Позиция 1 — расчистка пути Тиши": "Position 1 — Clear Tisha's Path", "Тиша ходит ровно на две клетки по прямой. Сначала убери пешку с c2, затем переведи Тишу с c1 на c3.": "Tisha moves exactly two squares in a straight line. First move the Pawn from c2, then move Tisha from c1 to c3.", "Позиция 2 — второй выход Тиши": "Position 2 — Tisha's Second Route", "Освободи вертикаль c ходом пешки c2-c4, затем выведи Тишу с c1 на c3.": "Clear the c-file by moving the Pawn from c2 to c4, then move Tisha from c1 to c3.", "Позиция 1 — первый Шримпо": "Position 1 — First Shrimpo", "Шримпо на b2 может идти вперёд по диагонали. Переведи его на c3.": "Shrimpo on b2 can move diagonally forward. Move him to c3.", "Позиция 2 — второй фланг": "Position 2 — The Other Flank", "Начни со второго Шримпо: шагни с f2 на g3, не пытаясь отступать назад.": "Start with the second Shrimpo: move from f2 to g3 without trying to retreat.", "Позиция 1 — охота в центре": "Position 1 — Hunt in the Center", "Подведи Шримпо с b2 на c3, а затем продвинь его с c3 на d4.": "Bring Shrimpo from b2 to c3, then advance him from c3 to d4.", "Позиция 2 — ловушка с правого фланга": "Position 2 — Trap on the Kingside", "Зайди Шримпо с f2 на e3, а затем продолжи сближение на d4.": "Move Shrimpo from f2 to e3, then continue closing in on d4.", "Позиция 1 — прорыв Тиши и Шримпо": "Position 1 — Tisha and Shrimpo Breakthrough", "Освободи вертикаль c для Тиши, затем выведи Шримпо на свободное поле a3.": "Clear the c-file for Tisha, then move Shrimpo to the empty a3 square.", "Позиция 2 — прорыв с другого фланга": "Position 2 — Breakthrough from the Other Flank", "Начни с продвижения Шримпо, затем расчисти путь для Тиши.": "Start by advancing Shrimpo, then clear the path for Tisha.", "В избранном": "In Favorites", "Добавить в избранное": "Add to Favorites", "Выбери подсвеченную фигуру": "Select the highlighted piece", "Позиция 1": "Position 1", "Позиция 2": "Position 2", "Бесси: красный круг — съесть союзника для возврата после победы над врагом, синий — обычный ход/взятие.": "Bessie: the red circle marks an ally to capture and bring back after defeating an enemy; blue indicates a regular move or capture.", "Противник наступил на фиолетовую краску Браши и пропустил ход! Ходят Мультяшки.": "The opponent stepped on Brusha's purple paint and lost a turn! Toons to move.", "Внимание! Шек королю стороны «": "Warning! Check to the King of the “", "»!": "” side!", "Ходят ": "Turn: ", " обдумывают ход...": " are thinking...", "Ход: ": "Turn: ", " (доп. ход!)": " (extra turn!)", "Фигуры бота увязли в ихоре — бот пропускает ход!": "The bot's pieces are stuck in ichor — the bot skips its turn!", "Эта фигура увязла в ихоре и пропускает ход!": "This piece is stuck in ichor and loses its turn!", "Гиги вытащила фигуру на клетку ": "Gigi spawned a piece on square ", "Мат! Поставлен мат королю стороны «": "Checkmate! The King of the “", "».": "” side.", "Мат! Король Твистедов повержен.": "Checkmate! The Twisteds' King has fallen.", "Пат! Допустимых ходов нет — ничья.": "Stalemate! No legal moves — draw.", "Пат! Ничья.": "Stalemate! Draw.", "Нажми на подсвеченную клетку, чтобы сходить!": "Select a highlighted square to move!", "Успешные импульсы: ": "Successful hits: ", "Снова ты! Горди и я уже заждались. Удачных покупок!": "You're back! Gordy and I have been waiting. Happy shopping!", "БУ! Испугался? Хе-хе-хе! Заглядывай в каталог за новыми мультяшками!": "BOO! Did I scare you? Hehehe! Browse the catalogue for new Toons!", "Хе-хе, выбирай мультяшку за Ихор и забирай в команду!": "Hehe, choose a Toon with Ichor and add them to your team!", "Каждая новая фигура уникальна — посмотри её способности на карточке!": "Every new piece is unique — check its abilities on the card!", "ПОЗДРАВЛЯЮ! Ты доказал, что можешь пройти даже самое безумное испытание. Твои 150 Ихора уже у тебя!": "CONGRATULATIONS! You've proven you can beat even the craziest challenge. Your 150 Ichor is yours!", "ЧТО?! Ты прошёл 100 этажей?! ХА-ХА! Вот это мощь! Я знал, что ты справишься!": "WHAT?! You cleared 100 floors?! HA-HA! That's incredible! I knew you could do it!", "Поражение!": "Defeat!", "Тренировка": "Practice", "С другом": "With a Friend", "Бот": "Bot", "Лёгкий": "Easy", "Средний": "Medium", "Тяжёлый": "Hard", "Король (Мультяшки)": "King (Toons)", "Особый Король (Мультяшки)": "Special King (Toons)", "Ферзь (Мультяшки)": "Queen (Toons)", "Особый Ферзь (Мультяшки)": "Special Queen (Toons)", "Слон (Мультяшки)": "Bishop (Toons)", "Особый Слон (Мультяшки)": "Special Bishop (Toons)", "Конь (Мультяшки)": "Knight (Toons)", "Особый Конь (Мультяшки)": "Special Knight (Toons)", "Ладья (Мультяшки)": "Rook (Toons)", "Особая Ладья (Мультяшки)": "Special Rook (Toons)", "Пешка (Мультяшки)": "Pawn (Toons)", "Особая Пешка (Мультяшки)": "Special Pawn (Toons)", "Король (Твистеды)": "King (Twisteds)", "Ферзь (Твистеды)": "Queen (Twisteds)", "Слон (Твистеды)": "Bishop (Twisteds)", "Конь (Твистеды)": "Knight (Twisteds)", "Ладья (Твистеды)": "Rook (Twisteds)", "Пешка (Твистеды)": "Pawn (Twisteds)", "Светлая сторона • Главная фигура": "Light Side • The key piece", "Светлая сторона • Самая сильная фигура": "Light Side • The strongest piece", "Светлая сторона • Дальнобойная диагональ": "Light Side • Long-range diagonal", "Светлая сторона • Прыгающая фигура": "Light Side • The jumper", "Светлая сторона • Тяжёлая фигура": "Light Side • Heavy piece", "Светлая сторона • Передовой отряд": "Light Side • The frontline", "Тёмная сторона • Лидер Твистедов": "Dark Side • Leader of the Twisteds", "Тёмная сторона • Самая опасная фигура": "Dark Side • The most dangerous piece", "Тёмная сторона • Диагональный охотник": "Dark Side • Diagonal hunter", "Тёмная сторона • Прыгающий кошмар": "Dark Side • Jumping nightmare", "Тёмная сторона • Башня ихора": "Dark Side • Ichor tower", "Тёмная сторона • Передовой строй": "Dark Side • The frontline", "Магазин • 20 Ихора (замена короля)": "Shop • 20 Ichor (King replacement)", "Магазин • 35 Ихора (замена ферзя)": "Shop • 35 Ichor (Queen replacement)", "Магазин • 45 Ихора (замена 1 слона)": "Shop • 45 Ichor (replaces 1 Bishop)", "Магазин • 50 Ихора (замена обоих коней)": "Shop • 50 Ichor (replaces both Knights)", "Магазин • 25 Ихора (вместо обеих ладей)": "Shop • 25 Ichor (replaces both Rooks)", "Магазин • 20 Ихора (замена 1 ладьи)": "Shop • 20 Ichor (replaces 1 Rook)", "Магазин • 30 Ихора (2 шт. по краям)": "Shop • 30 Ichor (2 on the outer files)", "Магазин • 15 Ихора (замена пешек)": "Shop • 15 Ichor (Pawn replacement)", "Магазин Твистедов • 20 Ихора": "Twisteds' Shop • 20 Ichor", "Магазин Твистедов • 15 Ихора": "Twisteds' Shop • 15 Ichor", "Магазин Твистедов • 25 Ихора": "Twisteds' Shop • 25 Ichor", "Магазин Твистедов • 30 Ихора": "Twisteds' Shop • 30 Ichor", "В начале партии стоит на клетке ": "Starts on square ", "В начале партии две ": "At the start, the two ", "В начале партии восемь ": "At the start, eight ", "Заменяет ": "Replaces ", "Ходит ": "Moves ", "Стоит ": "Stands ", "Ходит как ": "Moves like ", "Магазин • ": "Shop • ", " Ихора": " Ichor", "Нажми на подсвеченную клетку": "Select the highlighted square", "Сначала купи ": "Purchase ", " в магазине": " in the shop", "Выбери ": "Choose ", "Поставь ": "Place ", "Используй ": "Use ", "Открыть ": "Open ", "Назад ": "Back ", "Забрать ": "Claim ", "Награда: ": "Reward: ", "Победа: ": "Victory: ", "Съедена": "Captured", "съел": "captured", "съела": "captured", "ход": "move", "хода": "moves", "ходов": "moves", "клетка": "square", "клетки": "squares", "фигура": "piece", "фигуры": "pieces", "пешка": "Pawn", "пешки": "Pawns", "соперник": "opponent", "соперника": "opponent", "враг": "enemy", "врага": "enemy", "вперёд": "forward", "назад": "backward", "вправо": "right", "влево": "left", "чёрный": "black", "Чёрный": "Black", "фиолетовый": "purple", "золотой": "golden", "Ихор": "Ichor", "ихора": "ichor", "ихор": "ichor", "Ихора": "Ichor", "Ихором": "Ichor", "Русский": "Russian", "Магазин": "Shop", "Настройки": "Settings", "Язык": "Language", "Светлые": "Light", "Тёмные": "Dark", "Партия": "Match", "Партии": "Matches", "Ходят": "Turn:", "ходит": "moves", "ходят": "move", "Ходит": "Moves", "ходила": "moved", "ходил": "moved", "съедает": "captures", "съедают": "capture", "возрождает": "revives", "возродил": "revived", "возродить": "revive", "выиграй": "Win", "Сделай": "Make", "Захвати": "Capture", "Закрась": "Paint", "Выиграй": "Win", "Награда": "Reward", "Награды": "Rewards", "Получено": "Earned", "получено": "earned", "Выбери": "Choose", "выбрать": "choose", "выбран": "selected", "выбрана": "selected", "нажми": "select", "поставь": "place", "Поставь": "Place", "игра": "game", "Игра": "Game", "магазин": "shop", "инвентарь": "inventory", "Фигура": "Piece", "Фигуры": "Pieces", "фигур": "pieces", "фигуру": "piece", "пешку": "Pawn", "король": "King", "ферзь": "Queen", "слон": "Bishop", "конь": "Knight", "ладья": "Rook", "союзник": "ally", "союзника": "ally", "союзников": "allies", "противник": "opponent", "противника": "opponent", "клетку": "square", "клетке": "square", "клеток": "squares", "по диагонали": "diagonally", "по вертикали": "vertically", "по горизонтали": "horizontally", "свободную": "empty", "пустую": "empty", "пустой": "empty", "победа": "victory", "поражение": "defeat", "мат": "checkmate", "ничья": "draw", "блэкаут": "blackout", "лужи ихора": "ichor puddles", "машина": "machine", "проверки": "checks", "проверку": "check", "подсвеченную": "highlighted", "следующий ход": "next turn", "свой следующий ход": "its next turn", "Обычный": "Regular", "обычный": "regular", "обычная": "regular", "обычные": "regular", "Поставить": "Place", "Вместо": "Replace", "вместо": "instead of", "сейчас": "currently", "занимает": "occupies", "стоит": "is on", "включи": "enable", "включить": "enable", "выключить": "disable", "первой": "first", "первый": "first", "второй": "second", "обеих": "both", "одну": "one", "две": "two", "всех": "all", "все": "all", "доска": "board", "доске": "board", "доски": "board", "Начать": "Start", "Начни": "Start", "начать": "start", "начни": "start", "заново": "again", "продолжить": "continue", "Продолжить": "Continue", "Назад": "Back", "Успешные импульсы": "Successful hits", "Ихора:": "Ichor:", "Завершено": "Completed", "завершена": "completed", "завершён": "completed", "День": "Day", "день": "day", "дня": "days", "дней": "days", "Нажать": "Press", "Нажми при скиллчеке!": "Hit during the skill check!", "Работа •": "Work •", "Дебют": "Opening", "гамбит": "gambit", "Гамбит": "Gambit", "Позиция": "Position", "позиция": "position", "тренировка": "practice", "в избранном": "in favorites", "избранное": "favorites", "Серия": "Streak", "серия": "streak", "побед": "wins", "победу": "win", "Не хватает": "Not enough", "не хватает": "not enough", "Куплен": "Purchased", "Фигура добавлена": "Piece added", "Сохранение": "Save", "сохранение": "save", "сохранения": "save", "Экспорт": "Export", "Импорт": "Import", "ошибка": "error", "Ошибка": "Error", "неверный": "invalid", "Некорректный": "Invalid", "Некорректная": "Invalid", "Не удалось": "Could not", "успешно": "successfully", "100 этаж edition": "100 Floors Edition", "Пеббл (h8)": "Pebble (h8)", "Мультяшкам": "Toons", "Твистедам": "Twisteds", "100 этажей": "100 Floors", "100 этаж": "100 Floors", "Купить": "Buy", "Купить ": "Buy ", "при след. победе": "on your next win", "Не удалось загрузить сохранение: ": "Could not load save: ", "Не удалось создать резервную копию повреждённого сохранения: ": "Could not create a backup of the corrupted save: ", "Твистед Шелли": "Twisted Shelly", "Твистед Астро": "Twisted Astro", "Твистед Ви": "Twisted Vee", "Особый Слон (Твистеды)": "Special Bishop (Twisteds)", "Особая пешка (Твистеды)": "Special Pawn (Twisteds)", "Особая ладья (Твистеды)": "Special Rook (Twisteds)", "Хе-хе, загляни в «3 Работа» — починишь машину ихора и получишь чёрные капельки!": "Hehe, visit “3. Work” to repair the Ichor machine and earn black droplets!", "Джинджер теперь в магазине за 25 Ихора — встаёт вместо обеих ладей и ходит и как ладья, и вокруг себя как король!": "Ginger is now available in the Shop for 25 Ichor — she replaces both Rooks and moves like a Rook, plus one square around herself like a King!", "Ура, моя фигура очень крутая!": "Hooray, my piece is awesome!", "Не хватает Ихора для «": "Not enough Ichor for “", "» (нужно ": "” (costs ", "» нужно ": "” costs ", "Фигура добавлена в Инвентарь.": "The piece has been added to your Inventory.", "Мастерство завершено! Чёрно-белая модель открыта.": "Mastery completed! The monochrome model is unlocked.", "Длинная Шелли (обе ладьи)": "Long Shelly (both Rooks)", " чтобы поставить его вместо короля ": " to replace the King ", " чтобы поставить её вместо обоих коней ": " to replace both Knights ", " чтобы поставить её вместо ферзя ": " to replace the Queen ", " чтобы поставить двоих Гиги вместо крайних Поппи ": " to replace the outer Poppies with two Gigi ", " чтобы заменить им одного из слонов ": " to replace one of the Bishops with Sprout ", " чтобы заменить им одну, половину или всех пешек ": " to replace one, half, or all Pawns with Boxten ", "Ихора — вместо обеих ладей) или Брашу (": " Ichor — replaces both Rooks) or Brusha (", "Ихора — вместо одной ладьи) в Магазине!": " Ichor — replaces one Rook) in the Shop!", "Ладьи: сейчас ": "Rooks: currently ", "4 Бокстена": "4 Boxtens", "двое Гиги": "two Gigi", "две Поппи": "two Poppies", "Режим проверки ходов: нажми на любую фигуру на доске, чтобы увидеть её ходы!": "Move Test Mode: select any piece on the board to see its moves!", "Гиги съела 3 чужие фигуры! Вытащить фигуру на клетку ": "Gigi has captured 3 enemy pieces! Spawn a piece on square ", "Спраут возродил союзника на клетке ": "Sprout revived an ally on square ", "Неизвестная фигура": "Unknown piece", "Ходят ${sideLabel}. Нажми на фигуру, чтобы увидеть ходы.": "${sideLabel} to move. Select a piece to see its moves.", "Превращение Бокстена (без Шелли)": "Boxten Promotion (no Shelly)", "Счастливых праздников! Чем мы с Горди можем тебе помочь?": "Happy holidays! How can Gordy and I help you?", "1. d4 — мультяшки занимают центр.": "1. d4 — the Toons occupy the center.", "2. Кf3 — соперник развивает коня.": "2. Nf3 — the opponent develops a Knight.", "Тактическая идея": "Tactical Idea", "Предупреждение": "Warning", "Не найдена тренировочная позиция: ": "Training position not found: ", "Векторное издание": "Vector Edition", "Шахматы": "Chess", "Загляни в магазин к ": "Visit ", " и ": " and ", "изучи фигуры в инвентаре, почини машину ради ": "explore the pieces in your Inventory, repair the machine for ", " или проверь фигуры в тесте!": " or test the pieces!", "Играть с ботом": "Play vs. Bot", "Играть с другом": "Play with a Friend", "Выбранный язык сохраняется автоматически.": "Your language choice is saved automatically.", "Стоит на доске вместо ферзя (d1). Ходит как ферзь на расстояние от 2 клеток и дальше (не на 8 клеток вокруг себя), но дополнительно ходит на 1 клетку строго вперёд и на 1 клетку строго назад. Раз за игру может съесть одну любую фигуру из своей команды — после того как Бесси съест другую фигуру, та союзная фигура возвращается на сохранённую клетку.": "Replaces the Queen on d1. Moves like a Queen from a distance of 2 squares or more (not to any of the 8 adjacent squares), and can also move exactly one square forward or backward. Once per game, Bessie can capture one of her own pieces; after she captures an enemy piece, that ally returns to its saved square.", "Ходит как урезанный король: на 3 клетки в ряд прямо перед собой (вперёд-влево, прямо вперёд, вперёд-вправо) и на 1 клетку строго назад. Если в команде съели союзника, Спраут обязан съесть врага (если может). Когда съедают самого Спраута, он возрождает любую съеденную фигуру твоей команды на выбор!": "Moves like a limited King: up to 3 squares in a row directly forward (forward-left, straight ahead, forward-right), and exactly one square backward. If an ally is captured, Sprout must capture an enemy if possible. When Sprout is captured, he can revive one captured ally of your choice.", "Ставится вместо одной из ладей (a1 или h1). Ходит на 2 клетки вперёд (шаг на 1 или 2 клетки вперёд) и на 1 клетку вправо и влево от себя (в этих же направлениях может бить врага). Когда Браша съедает врага, клетка замазывается фиолетовой краской: если противник наступит на неё, он теряет 1 ход (мультяшки ходят дважды)!": "Replaces one Rook (a1 or h1). Moves one or two squares forward, or one square left or right; it can capture enemies in those directions. When Brusha captures an enemy, the square is covered in purple paint. An opponent who steps on it loses one turn (the Toons get two turns)!", "Стоят (их двое) вместо двух Поппи по самым бокам (a2 и h2). Ходят как пешка (на 1 клетку вперёд, с начала на 2, бьют по диагонали вперёд), но могут сходить и на 1 клетку назад. После того как съела три чужие фигуры, появляется окно «Вытащить фигуру?»: если «Да», на месте первой съеденной чужой фигуры появляется случайная фигура из команды (не король и не та, что сейчас не используется в инвентаре).": "Two Gigi replace the outer Poppies on a2 and h2. They move like Pawns (one square forward, two from the starting rank, and capture diagonally forward), but can also move one square backward. After capturing three enemy pieces, a “Spawn a piece?” prompt appears. If you choose “Yes”, a random eligible piece from your team (not the King or a piece currently unused in the Inventory) appears on the square of the first captured enemy.", "Ставится вместо одной пешки, половины пешек или всех пешек сразу. Ходит на 1 или 2 клетки по диагонали вперёд (вперёд-влево и вперёд-вправо, перепрыгивать через фигуры не может), а также бьёт по этим диагоналям. Дойдя до конца доски, превращается в ферзя, ладью или коня — но не в слона (Шелли)!": "Can replace one Pawn, half of the Pawns, or all of them. Moves one or two squares diagonally forward (forward-left or forward-right; cannot jump over pieces) and captures along those diagonals. On reaching the far rank, promotes to a Queen, Rook, or Knight — but not to a Bishop (Shelly)!", "Купи Бесси за ${TUNE_PRICES.bessie} Ихора в Магазине, чтобы поставить её вместо ферзя Дайла!": "Buy Bessie for ${TUNE_PRICES.bessie} Ichor in the Shop to replace Dyle's Queen!", "Купи Горди за ${TUNE_PRICES.gourdy} Ихора в Магазине, чтобы поставить его вместо короля Денди!": "Buy Gordy for ${TUNE_PRICES.gourdy} Ichor in the Shop to replace Dandy as your King!", "Купи Бобетт за ${TUNE_PRICES.bobette} Ихора в Магазине, чтобы поставить её вместо обоих коней Астро (b1 и g1)!": "Buy Bobette for ${TUNE_PRICES.bobette} Ichor in the Shop to replace both Astro Knights (b1 and g1)!", "Купи Гиги за ${TUNE_PRICES.gigi} Ихора в Магазине, чтобы поставить двоих Гиги вместо крайних Поппи (a2 и h2)!": "Buy Gigi for ${TUNE_PRICES.gigi} Ichor in the Shop to replace the outer Poppies (a2 and h2)!", "Купи Спраута за ${TUNE_PRICES.sprout} Ихора в Магазине, чтобы заменить им одного из слонов (Шелли)!": "Buy Sprout for ${TUNE_PRICES.sprout} Ichor in the Shop to replace one of the Bishops (Shelly)!", "Купи Бокстена за ${TUNE_PRICES.boxten} Ихора в Магазине, чтобы заменить им одну, половину или всех пешек (Поппи)!": "Buy Boxten for ${TUNE_PRICES.boxten} Ichor in the Shop to replace one, half, or all Pawns (Poppy)!", "Купи Джинджер (${TUNE_PRICES.ginger} Ихора — вместо обеих ладей) или Брашу (${TUNE_PRICES.brusha} Ихора — вместо одной ладьи) в Магазине!": "Buy Ginger (${TUNE_PRICES.ginger} Ichor — replaces both Rooks) or Brusha (${TUNE_PRICES.brusha} Ichor — replaces one Rook) in the Shop!", "Ладьи: сейчас ${": "Rooks: currently ${", "База: +${rewardInfo.baseReward} • Серия побед (${rewardInfo.streak}/5): +${rewardInfo.streakBonus}": "Base: +${rewardInfo.baseReward} • Win streak (${rewardInfo.streak}/5): +${rewardInfo.streakBonus}", "План дебюта": "Opening Plan", "На что обратить внимание": "What to Watch For", "Тренировочные позиции:": "Practice Positions:", "Убрать из избранного": "Remove from Favorites", "♡ В избранное": "♡ Add to Favorites", "💛 Убрать из избранного": "💛 Remove from Favorites", "Не удалось загрузить сохранение:": "Could not load save:", "Не удалось создать резервную копию повреждённого сохранения:": "Could not create a backup of the corrupted save:", "Не найдена тренировочная позиция:": "Training position not found:", "Длинная Шелли и Пеббл взаимоисключающие.": "Long Shelly and Pebble cannot be equipped together."};
      const RU_TO_EN_ENTRIES = Object.entries(RU_TO_EN).sort((a, b) => b[0].length - a[0].length);
      function translateRussianText(source) {
        let result = String(source);
        for (const [ru, en] of RU_TO_EN_ENTRIES) {
          if (!ru) continue;
          const escaped = ru.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const wholeWord = /^[А-Яа-яЁёA-Za-z0-9]+$/.test(ru);
          const pattern = wholeWord
            ? new RegExp('(?<![А-Яа-яЁё])' + escaped + '(?![А-Яа-яЁё])', 'g')
            : new RegExp(escaped, 'g');
          result = result.replace(pattern, en);
        }
        return result;
      }


      const EN_TO_ES_PHRASES = {"Nightmare": "Pesadilla", "These are original opening ideas, not guaranteed winning lines. Watch your opponent's replies and make sure every move is legal on the board.": "Estas son ideas de apertura originales, no variantes que garanticen la victoria. Observa las respuestas de tu rival y comprueba que cada movimiento sea legal en el tablero.", "Choose a piece from the palette below and place it on any square, or select a piece on the board to test its moves!": "Elige una pieza de la paleta y colócala en cualquier casilla, o selecciona una pieza del tablero para probar sus movimientos.", "Tisha moves exactly two squares in a straight line. First move the Pawn from c2, then move Tisha from c1 to c3.": "Tisha se mueve exactamente dos casillas en línea recta. Primero mueve el peón de c2 y después mueve a Tisha de c1 a c3.", "Turn the valve to pump black ichor, then hit the skill-check zone! Each repaired machine rewards +1 Ichor.": "Gira la válvula para bombear Icor negro y pulsa cuando el indicador llegue a la zona correcta. Cada máquina reparada da +1 Icor.", "First occupy the center, then develop Bobette. After your opponent replies, clear a file for Ginger.": "Primero ocupa el centro y luego desarrolla a Bobette. Después de la respuesta rival, despeja una columna para Ginger.", "Develop Bobette to c3. After your opponent replies, use her unusual move to capture the d5 Pawn.": "Desarrolla a Bobette hasta c3. Después de la respuesta rival, usa su movimiento especial para capturar el peón de d5.", "Move the Pawn from a2 to a4 in one move. This clears the path for Ginger to move from a1 to a3.": "Mueve el peón de a2 a a4 de una vez. Así despejas el camino para que Ginger vaya de a1 a a3.", "Sprout was captured, but can revive one captured ally on an empty square on his side!": "Han capturado a Sprout, pero puede revivir a un aliado capturado en una casilla vacía de su bando.", "After ten moves, the generator shuts down. Catch the golden pulse to start it again.": "Después de diez movimientos, el generador se apaga. Atrapa el pulso dorado para volver a encenderlo.", "Buy pieces with Ichor. Select a purchased piece to open your Inventory.": "Compra piezas con Icor. Selecciona una pieza comprada para abrir tu inventario.", "Press the button when the marker reaches the gold or green zone.": "Pulsa el botón cuando el indicador llegue a la zona dorada o verde.", "Move Test Mode: select any piece on the board to see its moves!": "Modo de prueba: selecciona cualquier pieza del tablero para ver sus movimientos.", "Shrimpo on b2 can move diagonally forward. Move him to c3.": "Shrimpo en b2 puede avanzar en diagonal. Muévelo a c3.", "You conquered the craziest challenge. Reward: 150 Ichor!": "¡Has superado el desafío más disparatado! Recompensa: 150 Icor.", "Press “Valve” to start pumping ichor into the machine.": "Pulsa «Válvula» para empezar a bombear Icor a la máquina.", "Gigi has captured three enemy pieces! Spawn a piece?": "¡Gigi ha capturado tres piezas enemigas! ¿Invocar una pieza?", "Complete all challenges to unlock the vintage model.": "Completa todos los desafíos para desbloquear el modelo vintage.", "Long Shelly and Pebble cannot be equipped together.": "Shelly larga y Pebble no se pueden equipar al mismo tiempo.", "Moves exactly 2 squares vertically or horizontally.": "Se mueve exactamente 2 casillas en vertical u horizontal.", "Could not create a backup of the corrupted save:": "No se pudo crear una copia de seguridad del guardado dañado:", "Hit during the skill check! (Space / Click)": "¡Pulsa durante la prueba de habilidad! (Espacio / clic)", "Cannot move diagonally or jump over pieces.": "No puede moverse en diagonal ni saltar sobre otras piezas.", "The file does not contain a save object.": "El archivo no contiene datos de guardado.", "Moves any number of unobstructed squares": "Se mueve cualquier número de casillas libres", "A standard match with no random events.": "Una partida normal sin eventos aleatorios.", "Delaila is standing behind the counter": "Delaila está detrás del mostrador", "captures one square diagonally forward": "captura una casilla en diagonal hacia delante", "Invalid number of repaired machines.": "Número de máquinas reparadas no válido.", "Four dark pieces — each costs Ichor": "Cuatro piezas oscuras: cada una cuesta Icor", "Bot uses paid pieces (if available)": "El bot usa piezas de pago (si están disponibles)", "Appears while the valve is turning": "Aparece mientras gira la válvula", "Moves one square in any direction": "Se mueve una casilla en cualquier dirección", "These are original opening ideas": "Estas son ideas de apertura originales", "Next Machine (+1 Ichor earned!)": "Siguiente máquina (+1 Icor obtenido)", "Select a piece to make a move.": "Selecciona una pieza para moverla.", "Dessa is sitting on the shelf": "Dessa está sentada en el estante", "Opponent's Pieces (Twisteds):": "Piezas del rival (Twisteds):", "Select the highlighted square": "Selecciona la casilla resaltada", "Training position not found:": "No se encontró la posición de entrenamiento:", "Return to Gordy & Bobette": "Volver con Gordy y Bobette", "Moves forward one square": "Avanza una casilla", "Openings & Gambit Ideas": "Aperturas e ideas de gambito", "Captured by Twisteds:": "Capturadas por los Twisteds:", "Invalid Ichor amount.": "Cantidad de Icor no válida.", "Remove from Favorites": "Quitar de favoritos", "Go to Delaila's Shop": "Ir a la tienda de Delaila", "Work • Ichor Machine": "Trabajo • Máquina de Icor", "Machine Ichor level:": "Nivel de Icor de la máquina:", "Opening Encyclopedia": "Enciclopedia de aperturas", "Your Pieces (Toons):": "Tus piezas (Toons):", "Back to Encyclopedia": "Volver a la enciclopedia", "Elevator arriving...": "El ascensor está llegando...", "Successful hits: 0/3": "Aciertos: 0/3", "Could not load save:": "No se pudo cargar la partida guardada:", "Repair the Machine!": "¡Repara la máquina!", "100 Floors Cleared!": "¡100 pisos superados!", "Invalid win streak.": "Racha de victorias no válida.", "Practice Positions:": "Posiciones de práctica:", "Moves in an L-shape": "Se mueve en forma de L", "Replaces both Rooks": "Sustituye a las dos torres", "Autosave is enabled": "El guardado automático está activado", "Dandy's World Shop": "Tienda de Dandy's World", "Machines repaired:": "Máquinas reparadas:", "Captured by Toons:": "Capturadas por los Toons:", "Save file exported": "Archivo de guardado exportado", "Replaces the Queen": "Sustituye a la reina", "Starting Position:": "Posición inicial:", "Open Piece Mastery": "Abrir la maestría de la pieza", "Play with a Friend": "Jugar con un amigo", "one square forward": "una casilla hacia delante", "Twisteds' Counter": "Mostrador de los Twisteds", "Choose Difficulty": "Elegir dificultad", "Choose your side:": "Elige tu bando:", "Medium (+5 Ichor)": "Medio (+5 Icor)", "Sprout's Ability!": "¡Habilidad de Sprout!", "What to Watch For": "Qué debes tener en cuenta", "Replaces one Rook": "Sustituye a una torre", "replaces the King": "sustituye al rey", "in your Inventory": "en tu inventario", "Faceless Shrimpo": "Shrimpo sin rostro", "Opening Practice": "Práctica de apertura", "Restart Position": "Reiniciar posición", "Hard (+10 Ichor)": "Difícil (+10 Icor)", "Add to Favorites": "Añadir a favoritos", "Use Normal Model": "Usar modelo normal", "Not enough Ichor": "No hay suficiente Icor", "Gordy & Bobette": "Gordy y Bobette", "Talk to Bobette": "Hablar con Bobette", "Prices in Ichor": "Precios en Icor", "Ichor Extractor": "Extractor de Icor", "Piece Inventory": "Inventario de piezas", "Piece Test Mode": "Modo de prueba de piezas", "Easy (+2 Ichor)": "Fácil (+2 Icor)", "Catch the Pulse": "Atrapar el pulso", "DELAILA'S SHOP": "TIENDA DE DELAILA", "Twisteds' Shop": "Tienda de los Twisteds", "Twisted Pebble": "Pebble retorcido", "TACTICAL GUIDE": "GUÍA TÁCTICA", "Standard Match": "Partida normal", "Pawn Promotion": "Promoción de peón", "Select a piece": "Seleccionar una pieza", "Talk to Gordy": "Hablar con Gordy", "Tactical Idea": "Idea táctica", "Piece Mastery": "Maestría de la pieza", "Daily Rewards": "Recompensas diarias", "three squares": "tres casillas", "ichor puddles": "charcos de Icor", "moves forward": "avanza", "Claim Reward": "Reclamar recompensa", "Match Result": "Resultado de la partida", "Special Mode": "Modo especial", "Opening Plan": "Plan de apertura", "Play vs. Bot": "Jugar contra el bot", "Back to Shop": "Volver a la tienda", "the opponent": "el rival", "on the board": "en el tablero", "at the start": "al inicio", "successfully": "correctamente", "enemy pieces": "piezas enemigas", "horizontally": "en horizontal", "Long Shelly": "Shelly larga", "Black Ichor": "Icor negro", "Skill Check": "Prueba de habilidad", "Clear Board": "Limpiar tablero", "Nothing yet": "Todavía nada", "Export Save": "Exportar guardado", "Import Save": "Importar guardado", "Piece added": "Pieza añadida", "in the shop": "en la tienda", "two squares": "dos casillas", "is thinking": "está pensando", "highlighted": "resaltado", "Piece Shop": "Tienda de piezas", "Test Board": "Tablero de prueba", "Lost Tisha": "Tisha perdida", "Chessboard": "Tablero de ajedrez", "Play Again": "Jugar otra vez", "Position 1": "Posición 1", "Position 2": "Posición 2", "Team Slot:": "Puesto en el equipo:", "Checkmate!": "¡Jaque mate!", "Stalemate!": "¡Tablas!", "one square": "una casilla", "one of the": "uno de los", "instead of": "en lugar de", "moves like": "se mueve como", "diagonally": "en diagonal", "vertically": "en vertical", "Main Menu": "Menú principal", "Inventory": "Inventario", "Movement:": "Movimiento:", "Purchased": "Comprado", "next turn": "siguiente turno", "your team": "tu equipo", "Completed": "Completado", "Favorites": "Favoritos", "Could not": "No se pudo", "available": "disponible", "currently": "actualmente", "capturing": "capturar", "Victory!": "¡Victoria!", "Settings": "Ajustes", "Language": "Idioma", "Game Tip": "Consejo del juego", "Victory:": "Victoria:", "opponent": "rival", "backward": "hacia atrás", "Continue": "Continuar", "Practice": "Práctica", "Position": "Posición", "captured": "capturado", "captures": "captura", "blackout": "apagón", "selected": "seleccionado", "replaces": "sustituye", "does not": "no", "Twisteds": "Twisteds", "Defeat!": "¡Derrota!", "Hooray!": "¡Hurra!", "Warning": "Advertencia", "Streak:": "Racha:", "Reward:": "Recompensa:", "forward": "hacia delante", "squares": "casillas", "Special": "Especial", "Opening": "Apertura", "Invalid": "No válido", "to move": "por mover", "Capture": "Capturar", "Machine": "Máquina", "revived": "revivió", "spawned": "invocó", "rewards": "recompensas", "replace": "sustituir", "without": "sin", "capture": "captura", "Bobette": "Bobette", "Shrimpo": "Shrimpo", "Cancel": "Cancelar", "square": "casilla", "pieces": "piezas", "Bishop": "Alfil", "Knight": "Caballo", "purple": "morado", "golden": "dorado", "second": "segundo", "Choose": "Elegir", "Select": "Seleccionar", "Earned": "obtenido", "Medium": "Medio", "Normal": "Normal", "Gambit": "Gambito", "Export": "Exportar", "Import": "Importar", "allies": "aliados", "revive": "revivir", "earned": "obtenido", "cannot": "no puede", "before": "antes", "center": "centro", "Friend": "Amigo", "Ginger": "Ginger", "Shelly": "Shelly", "Sprout": "Sprout", "Brusha": "Brusha", "Boxten": "Boxten", "Bessie": "Bessie", "Pebble": "Pebble", "Saved": "Guardado", "Close": "Cerrar", "tasks": "tareas", "Again": "De nuevo", "Turn:": "Turno:", "enemy": "enemigo", "piece": "pieza", "Pawns": "Peones", "Queen": "Reina", "Light": "Claro", "Ichor": "Icor", "black": "negro", "first": "primero", "Start": "Empezar", "Place": "Colocar", "Error": "Error", "moves": "movimientos", "Paint": "Pintar", "empty": "vacío", "spawn": "invocar", "after": "después", "board": "tablero", "Toons": "Toons", "Gordy": "Gordy", "Dandy": "Dandy", "Astro": "Astro", "Poppy": "Poppy", "Tisha": "Tisha", "Shop": "Tienda", "Hide": "Ocultar", "Role": "Rol", "Mode": "Modo", "draw": "tablas", "Pawn": "Peón", "King": "Rey", "Rook": "Torre", "Dark": "Oscuro", "both": "ambos", "Back": "Volver", "Open": "Abrir", "Easy": "Fácil", "Hard": "Difícil", "Save": "Guardar", "move": "movimiento", "wins": "victorias", "Work": "Trabajo", "ally": "aliado", "when": "cuando", "with": "con", "from": "desde", "your": "tu", "team": "equipo", "side": "bando", "file": "columna", "rank": "fila", "Toon": "Toon", "Dyle": "Dyle", "Gigi": "Gigi", "Yes": "Sí", "all": "todos", "Use": "Usar", "Buy": "Comprar", "Day": "Día", "Win": "Ganar", "and": "y", "for": "por", "you": "tú", "Bot": "Bot", "Vee": "Vee", "No": "No", "if": "si", "or": "o", "to": "a", "on": "en", "of": "de", "Moves like a limited King: up to 3 squares in a row directly forward (forward-left, straight ahead, forward-right), and exactly one square backward. If an ally is captured, Sprout must capture an enemy if possible. When Sprout is captured, he revives one captured ally on an empty square on his side.": "Se mueve como un rey limitado: puede avanzar hasta 3 casillas seguidas (hacia delante a la izquierda, recto o hacia delante a la derecha) y exactamente una casilla hacia atrás. Si capturan a un aliado, Sprout debe capturar a un enemigo si es posible. Cuando capturan a Sprout, revive a un aliado capturado en una casilla vacía de su bando.", "Can replace one Pawn, half of the Pawns, or all of them. Moves one or two squares diagonally forward (forward-left or forward-right; cannot jump over pieces) and captures along those diagonals. On reaching the far rank, promotes to a Queen, Rook, or Knight — but not to a Bishop (Shelly)!": "Puede sustituir a un peón, a la mitad de los peones o a todos. Se mueve una o dos casillas en diagonal hacia delante (a la izquierda o a la derecha; no puede saltar sobre otras piezas) y captura en esas diagonales. Al llegar a la última fila, se transforma en reina, torre o caballo, ¡pero no en alfil (Shelly)!", "Replaces one Rook (a1 or h1). Moves one or two squares forward, or one square left or right; it can capture enemies in those directions. When Brusha captures an enemy, the square is covered in purple paint. An opponent who steps on it loses their next turn.": "Sustituye a una torre (a1 o h1). Avanza una o dos casillas, o una casilla a la izquierda o a la derecha; también puede capturar enemigos en esas direcciones. Cuando Brusha captura a un enemigo, cubre su casilla con pintura morada. El rival que la pisa pierde su siguiente turno.", "Replaces one Rook (a1 or h1). Moves one or two squares forward, or one square left or right; it can capture enemies in those directions. When Brusha captures an enemy, the square is covered in purple paint. An opponent who steps on it loses one turn (the Toons get two turns)!": "Sustituye a una torre (a1 o h1). Avanza una o dos casillas, o una casilla a la izquierda o a la derecha; también puede capturar enemigos en esas direcciones. Cuando Brusha captura a un enemigo, cubre su casilla con pintura morada. El rival que la pisa pierde un turno (¡los Toons juegan dos turnos!).", "Moves any number of squares vertically while the path is clear. It can also jump two squares left or right on the same rank or one rank forward. These jumps are not blocked by intervening pieces.": "Se mueve cualquier número de casillas en vertical mientras el camino esté libre. También puede saltar dos casillas a la izquierda o a la derecha en la misma fila, o una fila hacia delante. Las piezas intermedias no bloquean estos saltos.", "Replaces both Rooks on a1 and h1. Moves any number of unobstructed squares vertically or horizontally like a Rook, plus one square in any of the 8 directions around itself like a King.": "Sustituye a las dos torres de a1 y h1. Se mueve como una torre cualquier número de casillas libres en vertical u horizontal y, además, puede moverse una casilla en cualquiera de las ocho direcciones, como un rey.", "Replaces both Astro Knights on b1 and g1. Moves like a Knight in an L-shape, but can also move one square horizontally or vertically — as if circling around itself.": "Sustituye a los dos caballos de Astro en b1 y g1. Se mueve como un caballo, en forma de L, pero también puede moverse una casilla en horizontal o vertical, como si girara a su alrededor.", "Moves any distance along ranks and files, and can jump to any of the 16 squares on the outer ring around itself (the perimeter of a 5×5 area, two squares away).": "Se mueve cualquier distancia por filas y columnas y puede saltar a cualquiera de las 16 casillas del anillo exterior que la rodea (el perímetro de un área de 5×5, a dos casillas de distancia).", "Replaces the Queen on d1. Moves like a Queen from a distance of 2 squares or more (not to any of the 8 adjacent squares), and can also move exactly one square forward or backward. Once per game, Bessie can capture one of her own pieces; after she captures an enemy piece, that ally returns to its saved square.": "Sustituye a la reina en d1. Se mueve como una reina a partir de dos casillas de distancia (no puede ir a ninguna de las ocho casillas adyacentes) y también puede avanzar o retroceder exactamente una casilla. Una vez por partida, Bessie puede capturar una pieza aliada; después de capturar a un enemigo, esa aliada regresa a la casilla donde estaba guardada.", "Replaces the Queen on d1. Moves like a Queen from a distance of 2 squares or more (not to any of the 8 adjacent squares), and can also move exactly one square forward or backward. Once per game, Bessie can capture one of her own pieces; after she captures an enemy piece, that ally returns to the board.": "Sustituye a la reina en d1. Se mueve como una reina a partir de dos casillas de distancia (no puede ir a ninguna de las ocho casillas adyacentes) y también puede avanzar o retroceder exactamente una casilla. Una vez por partida, Bessie puede capturar una pieza aliada; después de capturar a un enemigo, esa aliada vuelve al tablero.", "Moves forward one square (or two from its starting rank), and captures one square diagonally forward. Upon reaching the far rank, it promotes to any piece.": "Avanza una casilla (o dos desde su fila inicial) y captura una casilla en diagonal hacia delante. Al llegar a la última fila, se transforma en cualquier pieza.", "Moves one square in any direction (horizontally, vertically, or diagonally). Cannot move to an attacked square. Can castle with Vee.": "Se mueve una casilla en cualquier dirección (horizontal, vertical o diagonal). No puede moverse a una casilla amenazada. Puede enrocarse con Vee.", "Moves like a Queen except for the 8 adjacent squares, plus one square forward or backward. Can bring back a captured ally!": "Se mueve como una reina, excepto que no puede ocupar las ocho casillas adyacentes; además, puede avanzar o retroceder una casilla. ¡Puede recuperar a un aliado capturado!", "Replaces the King (e1). Moves one square in any direction like a King, and can also move one square to the left or right.": "Sustituye al rey (e1). Se mueve una casilla en cualquier dirección, como un rey, y también puede moverse una casilla a la izquierda o a la derecha.", "Moves in an L-shape (two squares in one direction and one to the side). The only piece that can jump over other pieces.": "Se mueve en forma de L (dos casillas en una dirección y una hacia un lado). Es la única pieza que puede saltar por encima de otras piezas.", "Moves any number of unobstructed squares vertically or horizontally. Can castle with Dandy.": "Se mueve cualquier número de casillas libres en vertical u horizontal. Puede enrocarse con Dandy.", "Moves 1–2 squares diagonally forward. Promotes at the end of the board (except to Shelly)!": "Avanza 1 o 2 casillas en diagonal. Se transforma al llegar al extremo del tablero (¡excepto en Shelly!).", "Moves any number of unobstructed squares diagonally on the same color.": "Se mueve cualquier número de casillas libres en diagonal por casillas del mismo color.", "Moves any number of squares vertically, horizontally, or diagonally.": "Se mueve cualquier número de casillas en vertical, horizontal o diagonal.", "Moves exactly 2 squares vertically or horizontally. Cannot move diagonally or jump over pieces.": "Se mueve exactamente 2 casillas en vertical u horizontal. No puede moverse en diagonal ni saltar sobre otras piezas.", "Moves one square around itself in any direction except backward (up the board for the Twisteds).": "Se mueve una casilla alrededor de sí mismo en cualquier dirección, excepto hacia atrás (hacia arriba del tablero para los Twisteds).", "Moves like a Rook and can jump to any of the 16 squares on the outer ring around itself.": "Se mueve como una torre y puede saltar a cualquiera de las 16 casillas del anillo exterior que lo rodea.", "Moves up to 3 squares straight ahead in a row, and one square backward. Revives an ally when captured!": "Avanza hasta 3 casillas seguidas en línea recta y una casilla hacia atrás. ¡Cuando lo capturan, revive a un aliado!", "Moves 1 or 2 squares forward, or one square left or right. Covers a square with purple paint!": "Avanza 1 o 2 casillas, o se mueve una casilla a la izquierda o a la derecha. ¡Cubre una casilla con pintura morada!", "Moves down one square (or two from the starting seventh rank) and captures one square diagonally.": "Avanza una casilla hacia abajo (o dos desde la séptima fila inicial) y captura una casilla en diagonal.", "Moves one square in any direction. If Delaila is checkmated, the match ends.": "Se mueve una casilla en cualquier dirección. Si Delaila recibe jaque mate, la partida termina.", "Moves one square around itself, except backward.": "Se mueve una casilla alrededor de sí mismo, excepto hacia atrás.", "Moves any number of unobstructed squares along ranks and files.": "Se mueve cualquier número de casillas libres a lo largo de filas y columnas.", "Moves any number of unobstructed squares in straight lines or diagonally.": "Se mueve cualquier número de casillas libres en línea recta o en diagonal.", "Replaces both Rooks. Moves any distance vertically and can jump one square left or right on the same rank or the next rank in that direction.": "Sustituye a las dos torres. Se mueve cualquier distancia en vertical y puede saltar una casilla a la izquierda o a la derecha en la misma fila o en la fila siguiente en esa dirección.", "Replaces both Rooks (a1 and h1): moves like a Rook along ranks and files, plus one square around itself like a King!": "Sustituye a las dos torres (a1 y h1): ¡se mueve como una torre por filas y columnas y, además, una casilla alrededor de sí mismo como un rey!", "Replaces both Knights (b1 and g1). Moves in an L-shape, plus one square horizontally or vertically!": "Sustituye a los dos caballos (b1 y g1). ¡Se mueve en forma de L y también una casilla en horizontal o vertical!", "Replaces the King: moves like a King, plus one square to the left or right.": "Sustituye al rey: se mueve como un rey y, además, una casilla a la izquierda o a la derecha.", "Replaces one of the Twisteds' Bishops on f8.": "Sustituye a uno de los alfiles de los Twisteds en f8.", "Replaces both Twisteds' Rooks on a8 and h8.": "Sustituye a las dos torres de los Twisteds en a8 y h8.", "Replaces one Bishop on c1 or f1 — one Shelly must be sacrificed to use Sprout.": "Sustituye a un alfil en c1 o f1; para usar a Sprout hay que sacrificar a una Shelly.", "Replaces Dandy as the King on e1.": "Sustituye a Dandy como rey en e1.", "Replaces Dyle as the Queen on d1.": "Sustituye a Dyle como reina en d1.", "Replaces both Rooks on a1 and h1.": "Sustituye a las dos torres en a1 y h1.", "Replaces both Astro Knights on b1 and g1.": "Sustituye a los dos caballos de Astro en b1 y g1.", "Replaces one of Vee's Rooks on a1 or h1.": "Sustituye a una de las torres de Vee en a1 o h1.", "Replaces the Twisteds' Pawns on c7 and g7 (the mirror positions of c2 and g2 from the Toons' side).": "Sustituye a los peones de los Twisteds en c7 y g7 (las posiciones simétricas de c2 y g2 desde el lado de los Toons).", "Replaces the Twisteds' right Rook on h8. The left Rook on a8 remains standard. Long Shelly replaces both Rooks, so these two pieces cannot be equipped together.": "Sustituye a la torre derecha de los Twisteds en h8. La torre izquierda de a8 sigue siendo normal. Long Shelly sustituye a las dos torres, por lo que estas dos piezas no se pueden equipar juntas.", "Shrimpo aims to occupy adjacent squares and restrict the opponent's advance. Don't send him alone: support from Pawns and other pieces is especially important.": "Shrimpo intenta ocupar casillas adyacentes y limitar el avance del rival. No lo envíes solo: el apoyo de los peones y de otras piezas es especialmente importante.", "The idea is to develop both Bobettes quickly and activate Ginger. Don't rush to bring every piece out: clear their paths first and don't give away the center for free.": "La idea es desarrollar rápidamente a las dos Bobette y activar a Ginger. No te apresures a sacar todas las piezas: despeja primero sus caminos y no cedas el centro gratis.", "Boxten uses diagonal moves to pressure the center quickly. His advance can gain tempo, but leaves important squares without Pawn protection.": "Boxten utiliza movimientos diagonales para presionar rápidamente el centro. Su avance puede ganar tiempo, pero deja casillas importantes sin la protección de los peones.", "Ginger controls straight lines, while Bobette manoeuvres quickly. Their strength lies in controlling different ranges.": "Ginger controla las líneas rectas, mientras que Bobette maniobra con rapidez. Su fuerza reside en controlar distintas distancias.", "The plan revolves around Bobette's central jump. Her extra short moves let her attack and quickly reposition.": "El plan gira en torno al salto central de Bobette. Sus movimientos cortos adicionales le permiten atacar y cambiar rápidamente de posición.", "Tisha helps create pressure on central squares. The gambit element is a temporary Pawn sacrifice to gain tempo.": "Tisha ayuda a presionar las casillas centrales. El elemento de gambito consiste en sacrificar temporalmente un peón para ganar tiempo.", "The plan relies on advancing a Pawn at the right moment and using Tisha's unusual straight-line move to apply pressure.": "El plan se basa en avanzar un peón en el momento adecuado y aprovechar el movimiento rectilíneo especial de Tisha para ejercer presión.", "Two Gingers on a1 and h1 combine long-range attacks with a one-square move around themselves — a powerful pair on the flanks!": "Dos Ginger en a1 y h1 combinan ataques de largo alcance con un movimiento de una casilla a su alrededor: ¡una pareja poderosa en los flancos!", "Two Bobettes on b1 and g1 combine Knight jumps with short horizontal and vertical moves — excellent control nearby!": "Dos Bobette en b1 y g1 combinan saltos de caballo con movimientos cortos en horizontal y vertical: ¡un excelente control de las casillas cercanas!", "Two Gigi on the flanks are so much fun! Enable them in the Inventory (button 2) to replace the outer Poppies!": "¡Es muy divertido jugar con dos Gigi en los flancos! Actívalas en el inventario (botón 2) para sustituir a las Poppy de los extremos.", "Gigi can retreat one square and summon reinforcements on the first capture square after capturing 3 enemies!": "Gigi puede retroceder una casilla e invocar refuerzos en la primera casilla de captura después de capturar a 3 enemigos.", "Importing will replace your current progress. The game will create a backup before replacing it. Continue?": "La importación sustituirá tu progreso actual. Antes de reemplazarlo, el juego creará una copia de seguridad. ¿Quieres continuar?", "A shuffled back rank, near-constant hazards, and a Hard-difficulty bot. First victory reward: 150 Ichor.": "La fila trasera está desordenada, los peligros aparecen casi constantemente y el bot juega en dificultad difícil. Recompensa por la primera victoria: 150 de Icor.", "Don't forget to claim your daily rewards: +3 on day 1, +5 on day 2, +6 on day 3, then +5 Ichor each day!": "¡No olvides reclamar tus recompensas diarias: +3 el día 1, +5 el día 2, +6 el día 3 y después +5 de Icor cada día!", "Ooooh, Brusha will make a purple mess on the board! Enemies will get stuck in the paint and lose a turn!": "¡Uuuuh, Brusha va a llenar el tablero de pintura morada! ¡Los enemigos se quedarán atrapados en la pintura y perderán un turno!", "The central squares d2 and e2 are usually the first to see action — place your most active Pawns there!": "Las casillas centrales d2 y e2 suelen ser las primeras en entrar en juego: ¡coloca allí tus peones más activos!", "Wonderful! In the Inventory (button 2), you can replace one, half, or all of your Pawns with Boxten!": "¡Maravilloso! En el inventario (botón 2), puedes sustituir uno, la mitad o todos tus peones por Boxten.", "Place Brusha on a1 or h1 and move her toward the center along the file to paint key squares purple!": "Coloca a Brusha en a1 o h1 y muévela hacia el centro por la columna para pintar de morado las casillas clave.", "Buy Bobette for ${TUNE_PRICES.bobette} Ichor in the Shop to replace both Astro Knights (b1 and g1)!": "¡Compra a Bobette por ${TUNE_PRICES.bobette} de Icor en la tienda para sustituir a los dos caballos de Astro (b1 y g1)!", "Buy Boxten for ${TUNE_PRICES.boxten} Ichor in the Shop to replace one, half, or all Pawns (Poppy)!": "¡Compra a Boxten por ${TUNE_PRICES.boxten} de Icor en la tienda para sustituir uno, la mitad o todos los peones (Poppy)!", "Buy Sprout for ${TUNE_PRICES.sprout} Ichor in the Shop to replace one of the Bishops (Shelly)!": "¡Compra a Sprout por ${TUNE_PRICES.sprout} de Icor en la tienda para sustituir a uno de los alfiles (Shelly)!", "Buy Gigi for ${TUNE_PRICES.gigi} Ichor in the Shop to replace the outer Poppies (a2 and h2)!": "¡Compra a Gigi por ${TUNE_PRICES.gigi} de Icor en la tienda para sustituir a las Poppy de los extremos (a2 y h2)!", "Buy Gordy for ${TUNE_PRICES.gourdy} Ichor in the Shop to replace Dandy as your King!": "¡Compra a Gordy por ${TUNE_PRICES.gourdy} de Icor en la tienda para sustituir a Dandy como tu rey!", "Buy Bessie for ${TUNE_PRICES.bessie} Ichor in the Shop to replace Dyle's Queen!": "¡Compra a Bessie por ${TUNE_PRICES.bessie} de Icor en la tienda para sustituir a la reina de Dyle!", "Buy Ginger (${TUNE_PRICES.ginger} Ichor — replaces both Rooks) or Brusha (${TUNE_PRICES.brusha} Ichor — replaces one Rook) in the Shop!": "¡Compra a Ginger (${TUNE_PRICES.ginger} de Icor; sustituye a las dos torres) o a Brusha (${TUNE_PRICES.brusha} de Icor; sustituye a una torre) en la tienda!", "First select an ally for Bessie (marked with a red circle), then capture an enemy piece — your ally will return to its saved square!": "Primero selecciona un aliado para Bessie (marcado con un círculo rojo) y después captura una pieza enemiga: ¡tu aliado volverá a la casilla donde estaba guardado!", "Bessie: the red circle marks an ally to capture and bring back after defeating an enemy; blue indicates a regular move or capture.": "Bessie: el círculo rojo marca al aliado que puedes capturar y recuperar después de derrotar a un enemigo; el azul indica un movimiento o captura normal.", "In the Inventory, you can replace 1, 4, or all 8 Pawns with Boxten — his two-square diagonal dash can break the Twisteds' defense!": "En el inventario puedes sustituir 1, 4 o los 8 peones por Boxten: ¡su avance diagonal de dos casillas puede romper la defensa de los Twisteds!", "Wow, Sprout is on your team! Protect him — if an ally is captured, he must retaliate, and if he is captured, he revives an ally!": "¡Vaya, Sprout está en tu equipo! Protégelo: si capturan a un aliado, debe contraatacar; y si lo capturan a él, revive a un aliado.", "Dandy is the heart of the team: keep him near the center of the back rank (e1) and castle behind Poppy's Pawns when possible!": "Dandy es el corazón del equipo: mantenlo cerca del centro de la última fila (e1) y, cuando sea posible, enrócate detrás de los peones de Poppy.", "At the start, the two Vee pieces occupy the corner squares a1 and h1. One can be replaced with Brusha, or both with Ginger.": "Al inicio, las dos piezas de Vee ocupan las esquinas a1 y h1. Puedes sustituir una por Brusha o ambas por Ginger.", "Squares b1 and g1 are ideal starting positions: Astro can enter the game on the first move by jumping over the Poppy Pawns.": "Las casillas b1 y g1 son posiciones iniciales ideales: Astro puede entrar en juego en el primer movimiento saltando por encima de los peones de Poppy.", "Happy holidays! I'll replace both Knights and move in a loop — like a Knight, plus one square horizontally or vertically!": "¡Felices fiestas! Sustituiré a los dos caballos y me moveré en forma de bucle: como un caballo, más una casilla en horizontal o vertical.", "Place Sprout on c1 or f1 (replacing one Bishop) and develop him behind the front line so he can avenge allies and protect the center.": "Coloca a Sprout en c1 o f1 (sustituyendo a un alfil) y desarróllalo detrás de la primera línea para que pueda vengar a sus aliados y proteger el centro.", "Place the Bishop replacement on f1 or c1 to open a long diagonal as soon as a central Pawn moves!": "Coloca la pieza que sustituye al alfil en f1 o c1 para abrir una diagonal larga en cuanto se mueva un peón central.", "The starting square e8 mirrors Dandy's position and allows either kingside or queenside castling.": "La casilla inicial e8 es simétrica a la posición de Dandy y permite enrocarse tanto en el flanco de rey como en el de dama.", "Complete tasks in regular matches against the bot or a friend. Progress is saved automatically.": "Completa tareas en partidas normales contra el bot o contra un amigo. El progreso se guarda automáticamente.", "The machine is full of black ichor! You earned +1 Ichor! Press “Next Machine” to start another.": "¡La máquina está llena de Icor negro! ¡Has conseguido +1 de Icor! Pulsa «Siguiente máquina» para empezar otra.", "Beat the bot to earn Ichor, plus a win-streak bonus (up to 5 wins in a row, +2 per win)!": "¡Derrota al bot para ganar Icor y una bonificación por racha de victorias (hasta 5 seguidas, +2 por victoria)!", "The opponent stepped on Brusha's purple paint and lost a turn! Toons to move.": "¡El rival ha pisado la pintura morada de Brusha y pierde un turno! Juegan los Toons.", "The Twisteds stepped on Brusha's purple paint and lose their turn! Toons to move.": "¡Los Twisteds han pisado la pintura morada de Brusha y pierden su turno! Juegan los Toons.", "Boxten moves one or two squares diagonally; check that the intermediate square is clear.": "Boxten se mueve una o dos casillas en diagonal; comprueba que la casilla intermedia esté libre.", "Don't treat an early dash as mandatory: developing a regular piece may be more useful.": "No consideres obligatorio avanzar rápidamente: desarrollar una pieza normal puede ser más útil.", "Clear the c-file by moving the Pawn from c2 to c4, then move Tisha from c1 to c3.": "Despeja la columna c moviendo el peón de c2 a c4 y después mueve a Tisha de c1 a c3.", "Before bringing Ginger out, make sure your own pieces aren't blocking her line.": "Antes de sacar a Ginger, asegúrate de que tus propias piezas no bloqueen su línea.", "Don't automatically trade central Pawns: first consider which lines will open.": "No cambies automáticamente los peones centrales: primero piensa qué líneas se abrirán.", "That's not the right move. The highlight shows the correct destination square.": "Ese no es el movimiento correcto. El resaltado muestra la casilla de destino adecuada.", "Use open files for long-range pressure and jumps to bypass crowded formations.": "Usa las columnas abiertas para presionar a larga distancia y los saltos para esquivar las formaciones congestionadas.", "A new machine is ready for repair! Turn the valve and watch for skill checks.": "¡Hay una máquina nueva lista para reparar! Gira la válvula y presta atención a las pruebas de habilidad.", "Pebble combines long-range straight attacks with unexpected two-square jumps.": "Pebble combina ataques rectos de largo alcance con inesperados saltos de dos casillas.", "Develop Bobette on the other flank, then clear a file for the second Ginger.": "Desarrolla a Bobette en el otro flanco y después despeja una columna para la segunda Ginger.", "Don't leave him unprotected: he's strong at close range, but cannot retreat.": "No lo dejes desprotegido: es fuerte a corta distancia, pero no puede retroceder.", "Great! Position completed. You can return to the encyclopedia or restart it.": "¡Genial! Has completado la posición. Puedes volver a la enciclopedia o reiniciarla.", "Start with the second Shrimpo: move from f2 to g3 without trying to retreat.": "Empieza con el segundo Shrimpo: muévelo de f2 a g3 sin intentar retroceder.", "At the start, eight Poppy Pawns form a line across the second rank (a2–h2).": "Al inicio, ocho peones de Poppy forman una línea a lo largo de la segunda fila (a2–h2).", "Random 3-turn blackouts, ichor puddles, and machine repairs every 10 moves.": "Apagones aleatorios de 3 turnos, charcos de Icor y reparaciones de máquinas cada 10 movimientos.", "Try selecting the highlighted piece — that is the piece you need to move.": "Prueba a seleccionar la pieza resaltada: esa es la pieza que debes mover.", "Find the highlighted piece and make the indicated move.": "Encuentra la pieza resaltada y realiza el movimiento indicado.", "All challenges completed! Claim your vintage reward.": "¡Has completado todos los desafíos! Reclama tu recompensa vintage.", "Mastery completed! The monochrome model is unlocked.": "¡Maestría completada! Has desbloqueado el modelo monocromático.", "The generator is running again. The lights are back!": "El generador vuelve a funcionar. ¡Han vuelto las luces!", "Use Shrimpo to control nearby central squares early.": "Usa a Shrimpo para controlar pronto las casillas centrales cercanas.", "Tisha is especially useful on open files and ranks.": "Tisha es especialmente útil en columnas y filas abiertas.", "You're back! Gordy and Bobette have been waiting. Happy shopping!": "¡Has vuelto! Gordy y Bobette te estaban esperando. ¡Felices compras!", "Happy holidays! How can Gordy and I help you today?": "¡Felices fiestas! ¿En qué podemos ayudarte Gordy y yo hoy?", "BOO! Did I scare you? Hehehe! Browse the catalogue for new Toons!": "¡BU! ¿Te he asustado? ¡Je, je! ¡Echa un vistazo al catálogo para descubrir nuevos Toons!", "How lovely! In the Inventory (button 2), replace both Rooks with Ginger — she moves along ranks and files and one square around herself like a King!": "¡Qué maravilla! En el inventario (botón 2), sustituye las dos torres por Ginger: se mueve por filas y columnas y una casilla a su alrededor, como un rey.", "Ginger joins the attack along an open file while Pawns and minor pieces occupy the center. Don't bring her out too early where she can be traded.": "Ginger se une al ataque por una columna abierta mientras los peones y las piezas menores ocupan el centro. No la saques demasiado pronto, cuando puedan cambiarla por otra pieza.", "Two Gigi replace the outer Poppies on a2 and h2. They move like Pawns (one square forward, two from the starting rank, and capture diagonally forward), but can also move one square backward. After capturing three enemy pieces, a “Spawn a piece?” prompt appears. If you choose “Yes”, a random eligible piece from your team (not the King or a piece currently unused in the Inventory) appears on the square of the first captured enemy.": "Dos Gigi sustituyen a las Poppy de los extremos en a2 y h2. Se mueven como peones (una casilla hacia delante, dos desde su fila inicial y capturan en diagonal hacia delante), pero también pueden retroceder una casilla. Tras capturar tres piezas enemigas, aparece el aviso «¿Invocar una pieza?». Si eliges «Sí», una pieza aleatoria disponible de tu equipo (excepto el rey y las piezas que no estén activadas en el inventario) aparece en la casilla de la primera pieza enemiga capturada.", "Moves like a Pawn, but can also move one square backward. Two Gigi replace the outer Poppies on a2 and h2.": "Se mueve como un peón, pero también puede retroceder una casilla. Dos Gigi sustituyen a las Poppy de los extremos en a2 y h2.", "Shrimpo cannot move backward, so make sure he has safe adjacent squares before advancing.": "Shrimpo no puede retroceder, así que asegúrate de que tenga casillas adyacentes seguras antes de avanzar.", "Boxten starts on e2. His special move lets him travel diagonally to g4 in one move.": "Boxten empieza en e2. Su movimiento especial le permite llegar en diagonal a g4 en un solo movimiento.", "Start with the second Bobette, then use her jump to capture a central Pawn.": "Empieza con la segunda Bobette y después usa su salto para capturar un peón central.", "Bring Shrimpo from b2 to c3, then advance him from c3 to d4.": "Lleva a Shrimpo de b2 a c3 y después avánzalo de c3 a d4.", "Move Shrimpo from f2 to e3, then continue closing in on d4.": "Mueve a Shrimpo de f2 a e3 y sigue acercándote a d4.", "Clear the h-file and develop Ginger from the opposite side of the board.": "Despeja la columna h y desarrolla a Ginger desde el lado opuesto del tablero.", "Correct! Your opponent has replied. Now make the next highlighted move.": "¡Correcto! Tu rival ha respondido. Ahora realiza el siguiente movimiento resaltado.", "That move is not legal in this position. Try restarting the position.": "Ese movimiento no es legal en esta posición. Prueba a reiniciar la posición.", "Missed the skill check! The machine rattles and loses 12% ichor.": "¡Has fallado la prueba de habilidad! La máquina traquetea y pierde un 12 % de Icor.", "Skill check passed! +18% ichor in the tank.": "¡Prueba de habilidad superada! +18 % de Icor en el depósito.", "Perfect hit in the gold zone! +28% ichor!": "¡Impacto perfecto en la zona dorada! ¡+28 % de Icor!", "Machine repaired! +1 Ichor. The match continues.": "¡Máquina reparada! +1 de Icor. La partida continúa.", "Save imported successfully! The game will now restart.": "¡La partida guardada se ha importado correctamente! El juego se reiniciará ahora.", "The file is too large or has an invalid format.": "El archivo es demasiado grande o tiene un formato no válido.", "This file was created by another game or uses an unsupported version.": "Este archivo se creó con otro juego o utiliza una versión no compatible.", "The save is missing the unlocked character list.": "Al archivo de guardado le falta la lista de personajes desbloqueados.", "You cannot equip a skin you haven't unlocked.": "No puedes equipar un aspecto que todavía no has desbloqueado.", "Your language choice is saved automatically.": "Tu elección de idioma se guarda automáticamente.", "Position completed! Great job.": "¡Posición completada! ¡Buen trabajo!", "Position 1 — Tisha and Shrimpo Breakthrough": "Posición 1: avance de Tisha y Shrimpo", "Position 2 — Breakthrough from the Other Flank": "Posición 2: avance desde el otro flanco", "Position 1 — Bobette and Ginger": "Posición 1: Bobette y Ginger", "Position 2 — Carousel from the Other Flank": "Posición 2: carrusel desde el otro flanco", "Position 1 — Clear Tisha's Path": "Posición 1: despeja el camino de Tisha", "Position 2 — Tisha's Second Route": "Posición 2: segunda ruta de Tisha", "Position 2 — Trap on the Kingside": "Posición 2: trampa en el flanco de rey", "Position 1 — Hunt in the Center": "Posición 1: caza en el centro", "Position 1 — Open a-file": "Posición 1: abre la columna a", "Position 2 — Open h-file": "Posición 2: abre la columna h", "Position 1 — Diagonal Dash": "Posición 1: avance diagonal", "Position 1 — First Shrimpo": "Posición 1: primer Shrimpo", "Position 2 — Second Bobette": "Posición 2: segunda Bobette", "Position 2 — The Other Flank": "Posición 2: el otro flanco", "Position 2 — Dash to c4": "Posición 2: salto hasta c4", "Position 1 — Central Jump": "Posición 1: salto central", "Position 1 — Tisha + Shrimpo Breakthrough": "Posición 1: avance de Tisha y Shrimpo", "Position 1 — Ginger + Center Control": "Posición 1: Ginger y control del centro", "Position 1 — Tisha + Open Center": "Posición 1: Tisha y centro abierto", "Position 1 — Bobette Carousel": "Posición 1: carrusel de Bobette", "Position 1 — Close Combat + Trap": "Posición 1: combate cercano y trampa", "Position 1 — Faceless Advance": "Posición 1: avance sin rostro", "Position 1 — Lost Tisha Gambit": "Posición 1: gambito de Tisha perdida", "Position 1 — Dark Breakthrough": "Posición 1: avance oscuro", "Position 1 — Ginger's Crossfire": "Posición 1: fuego cruzado de Ginger", "Could not read the save file.": "No se pudo leer el archivo de guardado.", "Could not export save: ": "No se pudo exportar la partida guardada: ", "Could not import save: ": "No se pudo importar la partida guardada: ", "Could not save opening favorites:": "No se pudieron guardar las aperturas favoritas:", "Could not create a backup of the corrupted save: ": "No se pudo crear una copia de seguridad del guardado dañado: ", "Corrupted save was backed up": "Se creó una copia de seguridad del archivo de guardado dañado", "Invalid daily reward status.": "Estado de recompensa diaria no válido.", "Invalid daily reward data.": "Datos de recompensa diaria no válidos.", "Invalid daily reward day.": "Día de recompensa diaria no válido.", "Invalid mastery skin status.": "Estado del aspecto de maestría no válido.", "Invalid mastery progress.": "Progreso de maestría no válido.", "Invalid mastery entry.": "Entrada de maestría no válida.", "Invalid mastery counter.": "Contador de maestría no válido.", "Invalid character settings.": "Configuración de personajes no válida.", "Invalid Twisteds status.": "Estado de los Twisteds no válido.", "Invalid Boxten setting.": "Configuración de Boxten no válida.", "Invalid Brusha setting.": "Configuración de Brusha no válida.", "Invalid Sprout setting.": "Configuración de Sprout no válida.", "Invalid unlocked character list.": "Lista de personajes desbloqueados no válida.", "Invalid 100 Floors challenge status.": "Estado del desafío de los 100 pisos no válido.", "Saving is unavailable in this environment": "El guardado no está disponible en este entorno", "Not enough Ichor for “": "No tienes suficiente Icor para «", "Already claimed today": "Ya se ha reclamado hoy", "Come back tomorrow for your next reward!": "¡Vuelve mañana para recibir tu próxima recompensa!", "Missing a day or reaching a new week resets the daily reward streak!": "¡Si te saltas un día o empieza una nueva semana, la racha de recompensas diarias se reinicia!", "Day 1: +3 • Day 2: +5 • Day 3: +6 • Then: +5 Ichor. Resets every week or if you miss a day!": "Día 1: +3 • Día 2: +5 • Día 3: +6 • Después: +5 de Icor. ¡Se reinicia cada semana o si te saltas un día!", "Win streak (max. 5): +2 Ichor for each win in a streak": "Racha de victorias (máx. 5): +2 de Icor por cada victoria consecutiva", "Base: +${rewardInfo.baseReward} • Win streak (${rewardInfo.streak}/5): +${rewardInfo.streakBonus}": "Base: +${rewardInfo.baseReward} • Racha de victorias (${rewardInfo.streak}/5): +${rewardInfo.streakBonus}", "Bot victory rewards: Easy +2, Medium +5, Hard +10 Ichor (+ win streak bonus)": "Recompensas por victoria contra el bot: fácil +2, medio +5, difícil +10 de Icor (más bonificación por racha)", "100 Floors Edition": "Edición de los 100 pisos", "Dark Side • The most dangerous piece": "Bando oscuro • La pieza más peligrosa", "Dark Side • Leader of the Twisteds": "Bando oscuro • Líder de los Twisteds", "Dark Side • Jumping nightmare": "Bando oscuro • Pesadilla saltarina", "Dark Side • Diagonal hunter": "Bando oscuro • Cazador diagonal", "Dark Side • Ichor tower": "Bando oscuro • Torre de Icor", "Light Side • Long-range diagonal": "Bando claro • Diagonal de largo alcance", "Light Side • The strongest piece": "Bando claro • La pieza más poderosa", "Light Side • The frontline": "Bando claro • Primera línea", "Light Side • The key piece": "Bando claro • Pieza clave", "Light Side • Heavy piece": "Bando claro • Pieza pesada", "Light Side • The jumper": "Bando claro • La saltadora", "Monochrome Toon Style": "Estilo monocromático de los Toons", "Equip Monochrome Model": "Equipar modelo monocromático", "✦ Claim Monochrome Skin": "✦ Reclamar aspecto monocromático", "Special Bishop (Toons)": "Alfil especial (Toons)", "Special Knight (Toons)": "Caballo especial (Toons)", "Special Queen (Toons)": "Reina especial (Toons)", "Special King (Toons)": "Rey especial (Toons)", "Special Pawn (Toons)": "Peón especial (Toons)", "Special Rook (Toons)": "Torre especial (Toons)", "Special Bishop (Twisteds)": "Alfil especial (Twisteds)", "Special Pawn (Twisteds)": "Peón especial (Twisteds)", "Special Rook (Twisteds)": "Torre especial (Twisteds)", "Special Knight (Twisteds)": "Caballo especial (Twisteds)", "Pawn replacement mode: currently active: ": "Modo de sustitución de peones: activo actualmente: ", "Queen Slot (d1): currently ": "Casilla de la reina (d1): actualmente ", "Team King (e1): currently ": "Rey del equipo (e1): actualmente ", "Both Knight Slots (b1 and g1): currently ": "Ambas casillas de caballo (b1 y g1): actualmente ", "Twisteds' Bishop slot (f8): currently ": "Casilla de alfil de los Twisteds (f8): actualmente ", "Twisteds' Rook slots (a8 and h8): ": "Casillas de torre de los Twisteds (a8 y h8): ", "Outer Pawns (a2 and h2): currently ": "Peones exteriores (a2 y h2): actualmente ", "Slots c7 and g7: currently ": "Casillas c7 y g7: actualmente ", "Sprout occupies one Bishop slot (replacing one Shelly): currently ": "Sprout ocupa una casilla de alfil (sustituye a una Shelly): actualmente ", "both Shelly pieces are on the board": "ambas piezas Shelly están en el tablero", "both Vee pieces are on the board": "ambas piezas Vee están en el tablero", "two regular Rooks": "dos torres normales", "Long Shelly occupies both rook slots": "Long Shelly ocupa las dos casillas de torre", "Replace both Rooks: Ginger": "Sustituye las dos torres: Ginger", "Replace both Knights: Bobette": "Sustituye los dos caballos: Bobette", "Boxten Promotion (no Shelly)": "Promoción de Boxten (no Shelly)", "Close Combat + Trap": "Combate cercano y trampa", "Black droplets (Ichor)": "Gotas negras (Icor)", "🎄 New Year Gambit": "🎄 Gambito de Año Nuevo", "🌑 Dark Breakthrough": "🌑 Avance oscuro", "👁️ Faceless Advance": "👁️ Avance sin rostro", "🩸 Lost Tisha Gambit": "🩸 Gambito de Tisha perdida", "🎁 Bobette Carousel": "🎁 Carrusel de Bobette", "🧡 Ginger's Crossfire": "🧡 Fuego cruzado de Ginger", "Capture 8 pieces": "Captura 8 piezas", "Make 30 moves with Dyle": "Haz 30 movimientos con Dyle", "Win 10 matches on Medium difficulty": "Gana 10 partidas en dificultad media", "Win 12 matches on Medium difficulty": "Gana 12 partidas en dificultad media", "Win 3 matches on Hard difficulty": "Gana 3 partidas en dificultad difícil", "Check the opponent with Dyle 3 times": "Da jaque al rival con Dyle 3 veces", "Deliver checkmate with Dyle 10 times": "Da jaque mate con Dyle 10 veces", "Paint 5 squares using Brusha's ability": "Pinta 5 casillas con la habilidad de Brusha", "Revive 2 allies using Sprout's ability": "Revive a 2 aliados con la habilidad de Sprout", "Spawn 2 pieces using Gigi's ability": "Invoca 2 piezas con la habilidad de Gigi", "Don't use Sprout": "No uses a Sprout", "Use two Faceless Shrimpos": "Usa dos Shrimpos sin rostro", "two Faceless Shrimpos": "dos Shrimpos sin rostro", "Purchase this first": "Compra esto primero", "SKILL CHECK! Hit the grey or gold zone!": "¡PRUEBA DE HABILIDAD! ¡Pulsa en la zona gris o dorada!", "Catch the pulse in the gold or green zone.": "Atrapa el pulso en la zona dorada o verde.", "Nice! Pulse caught.": "¡Bien! Has atrapado el pulso.", "Perfect! Golden pulse!": "¡Perfecto! ¡Pulso dorado!", "Missed! Try again.": "¡Fallaste! Inténtalo de nuevo.", "Checkmate! The Twisteds' King has fallen.": "¡Jaque mate! El rey de los Twisteds ha caído.", "Stalemate! No legal moves — draw.": "¡Tablas! No hay movimientos legales.", "Your Toons checkmated the Twisteds!": "¡Tus Toons han dado jaque mate a los Twisteds!", "Your Twisteds checkmated the Toons!": "¡Tus Twisteds han dado jaque mate a los Toons!", "The Twisteds checkmated your king. Your win streak has been reset.": "Los Twisteds han dado jaque mate a tu rey. Tu racha de victorias se ha reiniciado.", "The bot's pieces are stuck in ichor — the bot skips its turn!": "Las piezas del bot están atrapadas en Icor: ¡el bot pierde su turno!", "The pieces are stuck in ichor — this side skips its turn!": "Las piezas están atrapadas en Icor: ¡este bando pierde su turno!", "The piece is stuck in ichor and will miss its next turn!": "La pieza está atrapada en Icor y perderá su próximo turno.", "An ally was captured! Sprout must capture an enemy piece.": "¡Han capturado a un aliado! Sprout debe capturar una pieza enemiga.", "Gigi has captured 3 enemy pieces! Spawn a piece on square ": "¡Gigi ha capturado 3 piezas enemigas! Invoca una pieza en la casilla ", "Sprout revived an ally on square ": "Sprout ha revivido a un aliado en la casilla ", "Day available today: ": "Día disponible hoy: ", "Rooks: currently ${": "Torres: actualmente ${", "Not enough Ichor: “": "No tienes suficiente Icor: «", "Warning! Check to the King of the “": "¡Advertencia! Jaque al rey de los «", "Checkmate! The King of the “": "¡Jaque mate! El rey de los «", "Piece moves shown (": "Movimientos de la pieza mostrados (", "${sideLabel} to move. Select a piece to see its moves.": "Juegan ${sideLabel}. Selecciona una pieza para ver sus movimientos.", "… dxe4 4. Bobette c3xe4 — recapture the Pawn and activate the piece.": "… dxe4 4. Bobette c3xe4: recupera el peón y activa la pieza.", "… Shrimpo c6–d5 — if d5 is clear, Shrimpo occupies it.": "… Shrimpo c6–d5: si d5 está libre, Shrimpo la ocupa.", "… Shrimpo c6–d5 — occupy an adjacent central square.": "… Shrimpo c6–d5: ocupa una casilla central adyacente.", "… Shrimpo c7–c6 — the first step toward the center.": "… Shrimpo c7–c6: el primer paso hacia el centro.", "… Tisha f8–f6 — develop Tisha if the intermediate square is clear.": "… Tisha f8–f6: desarrolla a Tisha si la casilla intermedia está libre.", "… Tisha f8–f6 — seek an active line if the path is clear.": "… Tisha f8–f6: busca una línea activa si el camino está despejado.", "3. Boxten e2–g4 — the diagonal dash is possible only if the path is clear and the position allows it.": "3. Boxten e2–g4: el avance diagonal solo es posible si el camino está despejado y la posición lo permite.", "2. Bobette b1–c3 — attack the central squares.": "2. Bobette b1–c3: ataca las casillas centrales.", "2. Nc3 — develop Bobette from b1 to c3.": "2. Nc3: desarrolla a Bobette de b1 a c3.", "2. Nf3 — develop with tempo.": "2. Nf3: desarrolla con ganancia de tiempo.", "1. d4 — occupy the center with a Pawn.": "1. d4: ocupa el centro con un peón.", "1. d4 — occupy the center.": "1. d4: ocupa el centro.", "1. e4 — open the diagonals and the center.": "1. e4: abre las diagonales y el centro.", "1. d4 d5 — fight for the center.": "1. d4 d5: lucha por el centro.", "… d5 — a typical opponent response.": "… d5: una respuesta habitual del rival.", "… d5 — the opponent responds.": "… d5: el rival responde.", "… e5 — contest the center.": "… e5: disputa el centro.", "… e5 — the opponent responds symmetrically.": "… e5: el rival responde de forma simétrica.", "… d6 — reinforce the central Pawn.": "… d6: refuerza el peón central.", "… Nc6 — the opponent defends the Pawn.": "… Nc6: el rival defiende el peón.", "… Nf6 — the opponent develops a Knight.": "… Nf6: el rival desarrolla un caballo.", "… Nf6 — the opponent develops a piece.": "… Nf6: el rival desarrolla una pieza.", "3. Nc3 — the opponent increases the pressure.": "3. Nc3: el rival aumenta la presión.", "3. Nc3 — the Toons increase the pressure.": "3. Nc3: los Toons aumentan la presión.", "3. d4 — the opponent reinforces the center.": "3. d4: el rival refuerza el centro.", "3. d4 — the opponent opens the center.": "3. d4: el rival abre el centro.", "2. d4 — the opponent reinforces the center.": "2. d4: el rival refuerza el centro.", "2. e4 — the opponent expands in the center.": "2. e4: el rival amplía su presencia en el centro.", "2. exf5 — the opponent may capture the Pawn.": "2. exf5: el rival puede capturar el peón.", "3. e4!? — offer a Pawn to gain tempo.": "3. e4!?: ofrece un peón para ganar tiempo.", "3. e4!? — offer a Pawn.": "3. e4!? : ofrece un peón.", "3. d4 — open the center and prepare to activate Ginger.": "3. d4: abre el centro y prepara la activación de Ginger.", "2. e3 — support the center.": "2. e3: apoya el centro.", "2. Nf3 — the opponent develops a Knight.": "2. Nf3: el rival desarrolla un caballo.", "BOO! Did I scare you? Hehehe! Welcome to our shop!": "¡BU! ¿Te he asustado? ¡Je, je! ¡Bienvenido a nuestra tienda!", "Moves any distance diagonally on its square color.": "Se mueve cualquier distancia en diagonal por casillas de su mismo color.", "Selection cancelled. Choose the highlighted piece.": "Selección cancelada. Elige la pieza resaltada.", "This piece is stuck in ichor and loses its turn!": "¡Esta pieza está atrapada en Icor y pierde su turno!", "Select any piece on the board to see its moves!": "¡Selecciona cualquier pieza del tablero para ver sus movimientos!", "Long-range pieces can easily restrict Shrimpo.": "Las piezas de largo alcance pueden limitar fácilmente a Shrimpo.", "Now select the highlighted destination square.": "Ahora selecciona la casilla de destino resaltada.", "This is a gambit idea, not a forced win.": "Esta es una idea de gambito, no una victoria forzada.", "Replace the outer Poppies on a2 and h2.": "Sustituye a las Poppy de los extremos en a2 y h2.", "You conquered the 100 Floors challenge!": "¡Has superado el desafío de los 100 pisos!", "Select a highlighted square to move!": "¡Selecciona una casilla resaltada para moverte!", "Use her for sudden moves along open files and ranks.": "Úsala para realizar movimientos repentinos por filas y columnas abiertas.", "Don't place both Bobettes on the same attacking line.": "No coloques a las dos Bobette en la misma línea de ataque.", "Try another diagonal route for Boxten: from e2 to c4.": "Prueba otra ruta diagonal para Boxten: de e2 a c4.", "At the start, eight Diodes stand on the seventh rank (a7–h7).": "Al inicio, ocho diodos ocupan la séptima fila (a7–h7).", "Every new piece is unique — check its abilities on the card!": "Cada pieza nueva es única: ¡consulta sus habilidades en la tarjeta!", "Squares c8 and f8 control both main diagonals of the board.": "Las casillas c8 y f8 controlan las dos diagonales principales del tablero.", "Start by advancing Shrimpo, then clear the path for Tisha.": "Empieza avanzando a Shrimpo y después despeja el camino para Tisha.", "Don't open the center while your King is still in danger.": "No abras el centro mientras tu rey siga en peligro.", "Replaces one rook • rook moves plus jumps to the outer ring.": "Sustituye a una torre: movimientos de torre y saltos al anillo exterior.", "Squares d7 and e7 are key to controlling the center in the opening.": "Las casillas d7 y e7 son clave para controlar el centro en la apertura.", "If your opponent doesn't capture the e4 Pawn, reassess the center.": "Si tu rival no captura el peón de e4, vuelve a evaluar el centro.", "From b8 and g8, Twisted Astro immediately threatens the center.": "Desde b8 y g8, Astro retorcido amenaza el centro de inmediato.", "At the start, the two Astro pieces occupy b1 and g1 next to Vee's Rooks.": "Al inicio, las dos piezas de Astro ocupan b1 y g1, junto a las torres de Vee.", "Clear the c-file for Tisha, then move Shrimpo to the empty a3 square.": "Despeja la columna c para Tisha y después mueve a Shrimpo a la casilla vacía a3.", "Starts on e1 (bottom rank, fifth square from the left, next to Dyle).": "Empieza en e1 (fila inferior, quinta casilla desde la izquierda, junto a Dyle).", "Starts on d1 (the yellow square near the center of the bottom rank).": "Empieza en d1 (la casilla amarilla cerca del centro de la fila inferior).", "Starts on d8 (the brown square near the center of the top rank).": "Empieza en d8 (la casilla marrón cerca del centro de la fila superior).", "Starts on e8, on the top rank.": "Empieza en e8, en la fila superior.", "Starts on b8 and g8.": "Empieza en b8 y g8.", "Starts on c8 and f8.": "Empieza en c8 y f8.", "Starts on square ": "Empieza en la casilla ", "Gigi spawned a piece on square ": "Gigi ha invocado una pieza en la casilla ", "Rooks: currently ": "Torres: actualmente ", "Training position not found: ": "No se encontró la posición de entrenamiento: ", "1. e4 — the Toons occupy the center.": "1. e4: los Toons ocupan el centro.", "1. d4 — the Toons occupy the center.": "1. d4: los Toons ocupan el centro.", "3. e4!? — offer a central Pawn to gain tempo.": "3. e4!? : ofrece un peón central para ganar tiempo.", "… dxe4 4. Bobette c3xe4 — regain the material.": "… dxe4 4. Bobette c3xe4: recupera el material.", "Two Gigi replace the outer Poppies on a2 and h2. They move like Pawns (one square forward, two from the starting rank, and capture diagonally forward), but can also move one square backward. After capturing three enemy pieces, a “Spawn a piece?” prompt appears. If you choose “Yes”, a random piece from your team appears on the square of the first captured enemy.": "Dos Gigi sustituyen a las Poppy de los extremos en a2 y h2. Se mueven como peones (una casilla hacia delante, dos desde su fila inicial y capturan en diagonal hacia delante), pero también pueden retroceder una casilla. Tras capturar tres piezas enemigas, aparece el aviso «¿Invocar una pieza?». Si eliges «Sí», una pieza aleatoria de tu equipo aparece en la casilla de la primera pieza enemiga capturada.", "Can replace one Pawn, half of the Pawns, or all of them. Moves one or two squares diagonally forward (forward-left or forward-right; cannot jump over pieces) and captures along those diagonals. On reaching the far rank, promotes to a Queen, Rook, or Knight — but not to a Bishop (Shelly).": "Puede sustituir a un peón, a la mitad de los peones o a todos. Se mueve una o dos casillas en diagonal hacia delante (a la izquierda o a la derecha; no puede saltar sobre otras piezas) y captura en esas diagonales. Al llegar a la última fila, se transforma en reina, torre o caballo, pero no en alfil (Shelly).", "Moves like a limited King: up to 3 squares in a row directly forward (forward-left, straight ahead, forward-right), and exactly one square backward. If an ally is captured, Sprout must capture an enemy if possible. When Sprout is captured, he can revive one captured ally of your choice.": "Se mueve como un rey limitado: puede avanzar hasta 3 casillas seguidas (hacia delante a la izquierda, recto o hacia delante a la derecha) y exactamente una casilla hacia atrás. Si capturan a un aliado, Sprout debe capturar a un enemigo si es posible. Cuando capturan a Sprout, puede revivir a un aliado capturado que tú elijas.", "Tip: If no tool is selected (click the active palette button again to deselect it), selecting a piece on the test board will show all its legal moves and let you move it!": "Consejo: si no hay ninguna herramienta seleccionada (vuelve a pulsar el botón activo de la paleta para deseleccionarla), al seleccionar una pieza del tablero de prueba verás todos sus movimientos legales y podrás moverla.", "Ginger is now available in the Shop for 25 Ichor — she replaces both Rooks and moves like a Rook, plus one square around herself like a King!": "¡Ginger ya está disponible en la tienda por 25 de Icor! Sustituye a las dos torres y se mueve como una torre, además de poder moverse una casilla a su alrededor como un rey.", "Occupies slots on the second rank (a2–h2): one Pawn (e2), half the rank (a2, c2, e2, g2), or the entire rank.": "Ocupa espacios de la segunda fila (a2–h2): un peón (e2), la mitad de la fila (a2, c2, e2, g2) o toda la fila.", "At the start, the two Shelly pieces occupy c1 (dark) and f1 (light). One can be replaced with Sprout.": "Al inicio, las dos piezas Shelly ocupan c1 (oscura) y f1 (clara). Puedes sustituir una de ellas por Sprout.", "I'm Delaila. If you're looking for something special, perhaps it'll appear on our shelves one day.": "Soy Delaila. Si buscas algo especial, quizá algún día aparezca en nuestras estanterías.", "What a thoughtful choice! In the Inventory (button 2), choose which Bishop to replace with Sprout!": "¡Qué elección tan considerada! En el inventario (botón 2), elige qué alfil quieres sustituir por Sprout.", "CONGRATULATIONS! You've proven you can beat even the craziest challenge. Your 150 Ichor is yours!": "¡FELICIDADES! Has demostrado que puedes superar incluso el desafío más disparatado. ¡Tus 150 de Icor son tuyos!", "Hehe, two Gigi on the flanks! After three captures, we'll bring a random piece onto the board!": "¡Je, je, dos Gigi en los flancos! ¡Después de tres capturas, traeremos una pieza aleatoria al tablero!", "Gordy is so proud of his piece! Open the Inventory (button 2) to replace your King with him!": "¡Gordy está muy orgulloso de su pieza! Abre el inventario (botón 2) para sustituir a tu rey por él.", "Hooray, my piece is awesome! Use Gordy for flexible horizontal maneuvers and keep him safe.": "¡Hurra, mi pieza es increíble! Usa a Gordy para realizar maniobras horizontales flexibles y mantenlo a salvo.", "A great addition! Open the Inventory (button 2) and replace one of your Rooks with Brusha!": "¡Una gran incorporación! Abre el inventario (botón 2) y sustituye una de tus torres por Brusha.", "The Queen thrives on open lines: d1 gives Dyle immediate control of the central diagonals.": "La reina destaca en líneas abiertas: desde d1, Dyle controla de inmediato las diagonales centrales.", "Wow, Bobette takes the board instead of both Knights! She spins around like a festive top!": "¡Vaya, Bobette ocupa el tablero en lugar de los dos caballos! ¡Gira como una peonza festiva!", "Hehe, Ginger! She replaces both Rooks and attacks along ranks, files, and nearby squares!": "¡Je, je, Ginger! Sustituye a las dos torres y ataca por filas, columnas y casillas cercanas.", "The corner squares a1 and h1 defend the flanks and allow castling at the right moment.": "Las casillas de las esquinas a1 y h1 defienden los flancos y permiten enrocarse en el momento adecuado.", "Replaces pawns c7 and g7 • moves 1 square forward in any direction, but not backward.": "Sustituye a los peones de c7 y g7 • se mueve una casilla hacia delante en cualquier dirección, pero no hacia atrás.", "Ooooh, Bessie! She can capture an ally and bring them back after defeating an enemy!": "¡Uuuuh, Bessie! ¡Puede capturar a un aliado y devolverlo al tablero después de derrotar a un enemigo!", "What a wonderful Bessie! In the Inventory (button 2), replace Dyle's Queen with her!": "¡Qué maravillosa Bessie! En el inventario (botón 2), sustituye con ella a la reina de Dyle.", "Dessa, please don't sit so close to the edge… Oh. She's not listening to me again.": "Dessa, por favor, no te sientes tan cerca del borde… Ah. Otra vez no me está escuchando.", "WHAT?! You cleared 100 floors?! HA-HA! That's incredible! I knew you could do it!": "¿¡QUÉ!? ¿¡Has superado los 100 pisos!? ¡JA, JA! ¡Es increíble! ¡Sabía que podías hacerlo!", "Hooray, my piece is awesome! Don't forget to equip it in your Inventory (2)!": "¡Hurra, mi pieza es increíble! ¡No olvides equiparla en tu inventario (2)!", "Oh, hello! Welcome. Have a look around, but try not to drop anything, okay?": "¡Oh, hola! Bienvenido. Echa un vistazo, pero intenta no tirar nada, ¿vale?", "Hehe, visit “3. Work” to repair the Ichor machine and earn black droplets!": "¡Je, je, visita «3. Trabajo» para reparar la máquina de Icor y conseguir gotas negras!", "Replaces the bishop on f8 • moves exactly 2 squares in a straight line.": "Sustituye al alfil en f8 • se mueve exactamente 2 casillas en línea recta.", "If the opponent blocks his path, Shrimpo may be cut off from the game.": "Si el rival bloquea su camino, Shrimpo puede quedar fuera de juego.", "Visit “3. Work” to repair the Ichor machine and earn black droplets!": "¡Visita «3. Trabajo» para reparar la máquina de Icor y conseguir gotas negras!", "Replaces both rooks • vertical moves and jumps over one square.": "Sustituye a las dos torres • movimientos verticales y saltos por encima de una casilla.", "Buy Long Shelly or Twisted Pebble in the Twisteds' Shop first.": "Compra primero a Long Shelly o a Pebble retorcido en la tienda de los Twisteds.", "Complete tasks in regular matches against the bot or a friend.": "Completa tareas en partidas normales contra el bot o contra un amigo.", "Earn Ichor in bot matches, at Work (3), or from Daily Rewards!": "¡Consigue Icor en partidas contra el bot, en Trabajo (3) o mediante las recompensas diarias!", "Hehe, Boxten! He dashes forward diagonally like a wind-up toy!": "¡Je, je, Boxten! ¡Avanza en diagonal como un juguete de cuerda!", "explore the pieces in your Inventory, repair the machine for ": "explora las piezas de tu inventario y repara la máquina para conseguir ", "The valve is turning... black ichor is filling the machine!": "La válvula está girando… ¡el Icor negro está llenando la máquina!", "Tisha moves exactly two squares vertically or horizontally.": "Tisha se mueve exactamente dos casillas en vertical u horizontal.", "You're back! Gordy and I have been waiting. Happy shopping!": "¡Has vuelto! Gordy y yo te estábamos esperando. ¡Felices compras!", "*Dessa dangles her legs from the shelf and waves happily.*": "*Dessa cuelga las piernas del estante y saluda alegremente.*", "Square d8 gives Dessa quick access to attacking diagonals.": "La casilla d8 permite a Dessa acceder rápidamente a las diagonales de ataque.", "The mastery skin was unlocked before completing all tasks.": "El aspecto de maestría se desbloqueó antes de completar todas las tareas.", "Hehe, choose a Toon with Ichor and add them to your team!": "¡Je, je, elige un Toon con Icor y añádelo a tu equipo!", "It's a quiet day here. Feel free to chat — I don't mind!": "Hoy es un día tranquilo. ¡Puedes charlar conmigo si quieres!", "Shrimpo moves one square around itself, except backward.": "Shrimpo se mueve una casilla a su alrededor, excepto hacia atrás.", "The reward for this challenge has already been claimed.": "La recompensa de este desafío ya se ha reclamado.", "*Dessa tilts her antenna as if listening carefully.*": "*Dessa inclina su antena como si escuchara con atención.*", " Ichor! The piece has been added to your Inventory.": " de Icor! La pieza se ha añadido a tu inventario.", "Toons Showcase": "Vitrina de los Toons", " available). Select a highlighted square to move!": " disponible). ¡Selecciona una casilla resaltada para mover!", "BEEP-BEEP! *a little heart appears on the screen*": "¡BIP-BIP! *aparece un corazoncito en la pantalla*", "Ginger currently replaces both rooks (a1 and h1).": "Ginger sustituye actualmente a las dos torres (a1 y h1).", "Jumps in an L-shape over any pieces on the board.": "Salta en forma de L por encima de cualquier pieza del tablero.", "The a8 and h8 corners are classic rook positions.": "Las esquinas a8 y h8 son las posiciones clásicas de las torres.", " to replace one, half, or all Pawns with Boxten ": " para sustituir uno, la mitad o todos los peones por Boxten ", "… f5!? — the Twisteds advance the f7 Pawn to f5.": "… f5!? — los Twisteds avanzan el peón de f7 a f5.", "”: select any square on the board to place it!": "»: ¡selecciona cualquier casilla del tablero para colocarla!", "Happy holidays! How can Gordy and I help you?": "¡Felices fiestas! ¿En qué podemos ayudarte Gordy y yo?", " to replace the outer Poppies with two Gigi ": " para sustituir las Poppy de los extremos por dos Gigi ", " to replace one of the Bishops with Sprout ": " para sustituir uno de los alfiles por Sprout ", "The piece has been added to your Inventory.": "La pieza se ha añadido a tu inventario.", "Advancing the f-Pawn weakens the kingside.": "Avanzar el peón de la columna f debilita el flanco de rey.", " Ichor — replaces both Rooks) or Brusha (": " de Icor — sustituye a las dos torres) o Brusha (", "Buy this piece in the Twisteds' Shop for ": "Compra esta pieza en la tienda de los Twisteds por ", " Ichor — replaces one Rook) in the Shop!": " de Icor — sustituye a una torre) en la tienda.", "Shop • 50 Ichor (replaces both Knights)": "Tienda • 50 de Icor (sustituye a los dos caballos)", "Starts on the corner squares a8 and h8.": "Empieza en las casillas de las esquinas a8 y h8.", "Shop • 30 Ichor (2 on the outer files)": "Tienda • 30 de Icor (2 en las columnas exteriores)", "Pebble on h8 and a regular Rook on a8": "Pebble en h8 y una torre normal en a8", "Shop • 25 Ichor (replaces both Rooks)": "Tienda • 25 de Icor (sustituye a las dos torres)", "Choose a highlighted square to move.": "Elige una casilla resaltada para mover.", "Shop • 35 Ichor (Queen replacement)": "Tienda • 35 de Icor (sustitución de la reina)", "Shop • 45 Ichor (replaces 1 Bishop)": "Tienda • 45 de Icor (sustituye a 1 alfil)", "… Shrimpo c7–c6 — begin closing in.": "… Shrimpo c7–c6 — empieza a acercarte.", "BEEP! *the screen flashes happily*": "¡BIP! *la pantalla parpadea alegremente*", "Shop • 15 Ichor (Pawn replacement)": "Tienda • 15 de Icor (sustitución de peón)", "Shop • 20 Ichor (King replacement)": "Tienda • 20 de Icor (sustitución del rey)", "Gordy & Bobette • Delaila & Dessa": "Gordy y Bobette • Delaila y Dessa", "Shop • 20 Ichor (replaces 1 Rook)": "Tienda • 20 de Icor (sustituye a 1 torre)", "Hooray, my piece is awesome!": "¡Hurra, mi pieza es increíble!", "Select the highlighted piece": "Selecciona la pieza resaltada", "Hit during the skill check!": "¡Pulsa durante la prueba de habilidad!", "← Return to Gordy & Bobette": "← Volver con Gordy y Bobette", " to replace both Knights ": " para sustituir a los dos caballos ", "Dark Side • The frontline": "Bando oscuro • Primera línea", "The active team slot is “": "La casilla activa del equipo es «", "Tisha + Pawn Breakthrough": "Tisha + avance de peón", "Twisteds' Shop • 15 Ichor": "Tienda de los Twisteds • 15 de Icor", "Twisteds' Shop • 20 Ichor": "Tienda de los Twisteds • 20 de Icor", "Twisteds' Shop • 25 Ichor": "Tienda de los Twisteds • 25 de Icor", "Twisteds' Shop • 30 Ichor": "Tienda de los Twisteds • 30 de Icor", "Long Shelly (both Rooks)": "Long Shelly (las dos torres)", "Poppy on the outer files": "Poppy en las columnas exteriores", "Ginger + Center Control": "Ginger + control del centro", "💛 Remove from Favorites": "💛 Quitar de favoritos", " to replace the Queen ": " para sustituir a la reina ", "At the start, the two ": "Al inicio, las dos ", "← Back to Encyclopedia": "← Volver a la enciclopedia", "📖 Opening Encyclopedia": "📖 Enciclopedia de aperturas", " to replace the King ": " para sustituir al rey ", "Could not load save: ": "No se pudo cargar la partida guardada: ", " or test the pieces!": " o probar las piezas!", "At the start, eight ": "Al inicio, ocho ", "Two Gigi (a2 and h2)": "Dos Gigi (a2 y h2)", "Incredible Victory!": "¡Victoria increíble!", "No pawn replacement": "Sin sustitución de peones", "Tisha + Open Center": "Tisha + centro abierto", "invalid file format": "formato de archivo no válido", "← Back to Inventory": "← Volver al inventario", " Ichor in the Shop": " de Icor en la tienda", "Position completed": "Posición completada", "♡ Add to Favorites": "♡ Añadir a favoritos", "Bishop (Twisteds)": "Alfil (Twisteds)", "Knight (Twisteds)": "Caballo (Twisteds)", "Mastery completed": "Maestría completada", "Successful hits: ": "Aciertos: ", " are thinking...": " están pensando...", " in the Shop to ": " en la tienda para ", "Buy Bobette for ": "Compra a Bobette por ", "Ginger + Bobette": "Ginger + Bobette", "Queen (Twisteds)": "Reina (Twisteds)", "Selected piece “": "Pieza seleccionada «", "Stalemate! Draw.": "¡Tablas! Empate.", "on your next win": "en tu próxima victoria", "Buy Bessie for ": "Compra a Bessie por ", "Buy Boxten for ": "Compra a Boxten por ", "Buy Sprout for ": "Compra a Sprout por ", "King (Twisteds)": "Rey (Twisteds)", "Pawn (Twisteds)": "Peón (Twisteds)", "Rook (Twisteds)": "Torre (Twisteds)", "Save not found.": "No se encontró el guardado.", "Successful hits": "Aciertos", "Twisteds (Dark)": "Twisteds (oscuros)", "📦 Boxten Gambit": "📦 Gambito de Boxten", " (extra turn!)": " (¡turno extra!)", "Bishop (Toons)": "Alfil (Toons)", "Buy Gordy for ": "Compra a Gordy por ", "Knight (Toons)": "Caballo (Toons)", "Knights: Astro": "Caballos: Astro", "Match finished": "Partida terminada", "Regular Bishop": "Alfil normal", "Toon's Journey": "El viaje de los Toons", "Twisted Shelly": "Shelly retorcida", "Use Lost Tisha": "Usa a Tisha perdida", "Vector Edition": "Edición vectorial", "regular bishop": "alfil normal", "✓ In Inventory": "✓ En el inventario", "📖 Encyclopedia": "📖 Enciclopedia", "🦐 Shrimpo Hunt": "🦐 Caza de Shrimpo", " in the Shop!": " en la tienda.", "All pawns (8)": "Todos los peones (8)", "Brusha is on ": "Brusha está en ", "Buy Gigi for ": "Compra a Gigi por ", "Diagonal Dash": "Avance diagonal", "Double Knight": "Doble caballo", "Make 20 moves": "Haz 20 movimientos", "Make 30 moves": "Haz 30 movimientos", "Queen (Toons)": "Reina (Toons)", "Queen: Bessie": "Reina: Bessie", "Regular Pawns": "Peones normales", "Regular Rooks": "Torres normales", "Reward ready!": "¡Recompensa lista!", "Toons (Light)": "Toons (claros)", "Twisted Astro": "Astro retorcido", "Twisteds Side": "Bando de los Twisteds", "Twisteds Win!": "¡Victoria de los Twisteds!", "Unknown piece": "Pieza desconocida", "With a Friend": "Con un amigo", "its next turn": "su próximo turno", "regular pawns": "peones normales", "⬆ Import Save": "⬆ Importar guardado", "⬇ Export Save": "⬇ Exportar guardado", " in the shop": " en la tienda", "Bot Victory!": "¡Victoria del bot!", "Brusha on a1": "Brusha en a1", "Brusha on h1": "Brusha en h1", "Buy Brusha (": "Compra a Brusha (", "Buy Ginger (": "Compra a Ginger (", "Experimental": "Experimental", "In Favorites": "En favoritos", "In Inventory": "En el inventario", "King (Toons)": "Rey (Toons)", "Pawn (Toons)": "Peón (Toons)", "Rook (Toons)": "Torre (Toons)", "Two Shrimpos": "Dos Shrimpos", "in favorites": "en favoritos", "1 pawn (e2)": "1 peón (e2)", "; you have ": "; tienes ", "King: Dandy": "Rey: Dandy", "King: Gordy": "Rey: Gordy", "Moves like ": "Se mueve como ", "Pebble (h8)": "Pebble (h8)", "Place on c1": "Colocar en c1", "Place on f1": "Colocar en f1", "Purchased “": "Comprado «", "Queen: Dyle": "Reina: Dyle", "Turn: Toons": "Turno: Toons", "Twisted Vee": "Vee retorcido", "all Boxtens": "todos los Boxten", "two Poppies": "dos Poppy", "100 Floors": "100 pisos", "Light Side": "Bando claro", "Not enough": "No hay suficiente", "Toons Side": "Bando de los Toons", "Toons Win!": "¡Victoria de los Toons!", "not enough": "no hay suficiente", "🩸 Twisteds": "🩸 Twisteds", "4 Boxtens": "4 Boxten", "Currently": "Actualmente", "Dark Side": "Bando oscuro", "Game Over": "Fin de la partida", "Purchase ": "Comprar ", "Replaces ": "Sustituye ", "Victory: ": "Victoria: ", "Your turn": "Tu turno", "checkmate": "jaque mate", "completed": "completado", "favorites": "favoritos", "inventory": "inventario", "” (costs ": "» (cuesta ", "✦ Mastery": "✦ Maestría", "Both Vee": "Ambas Vee", "Captured": "Capturado", "Half (4)": "Mitad (4)", "Mastery:": "Maestría:", "Reward: ": "Recompensa: ", "continue": "continuar", "occupies": "ocupa", "position": "posición", "practice": "práctica", "two Gigi": "dos Gigi", "” costs ": "» cuesta ", " Ichor.": " de Icor.", "Choose ": "Elegir ", "Claim +": "Reclamar +", "Delaila": "Delaila", "Matches": "Partidas", "Regular": "Normal", "Replace": "Sustituir", "Rewards": "Recompensas", "Russian": "Ruso", "Shop • ": "Tienda • ", "Stands ": "Está de pie ", "Working": "Trabajando", "disable": "desactivar", "invalid": "no válido", "machine": "máquina", "regular": "normal", "revives": "revive", "victory": "victoria", "” side!": "» ¡lado!", "” side.": "» lado.", "🌟 Toons": "🌟 Toons", "💡 Tip: ": "💡 Consejo: ", " Ichor": " de Icor", "Claim ": "Reclamar ", "Defeat": "Derrota", "Hooray": "¡Hurra!", "Ichor:": "Icor:", "Moves ": "Movimientos ", "Pieces": "Piezas", "Place ": "Colocar ", "Ready!": "¡Listo!", "Reward": "Recompensa", "Streak": "Racha", "Turn: ": "Turno: ", "Visit ": "Visita ", "Work •": "Trabajo •", "checks": "pruebas", "choose": "elegir", "defeat": "derrotar", "enable": "activar", "gambit": "gambito", "select": "seleccionar", "streak": "racha", "” for ": "» por ", " and ": " y ", "Back ": "Volver ", "Black": "Negro", "Buy (": "Comprar (", "Chess": "Ajedrez", "Dessa": "Dessa", "Diode": "Diodo", "Match": "Partida", "Moves": "Movimientos", "Open ": "Abrir ", "Piece": "Pieza", "Press": "Pulsa", "Tool:": "Herramienta:", "Valve": "Válvula", "again": "otra vez", "check": "jaque", "error": "error", "ichor": "Icor", "is on": "está en", "moved": "movido", "place": "colocar", "right": "derecha", "start": "inicio", "Buy ": "Comprar ", "Game": "Juego", "Make": "Hacer", "Use ": "Usar ", "days": "días", "game": "partida", "left": "izquierda", "save": "guardar", "shop": "tienda", "day": "día", "one": "uno", "two": "dos", "win": "victoria", "” (": "» (", "Eraser (remove)": "Borrador (quitar)"};
      const EN_TO_ES_WORDS = {"successfully": "correctamente", "horizontally": "horizontalmente", "unobstructed": "libres", "difficulty": "dificultad", "vertically": "verticalmente", "opponents": "rivales", "capturing": "capturando", "inventory": "inventario", "checkmate": "jaque mate", "stalemate": "tablas", "favorites": "favoritos", "available": "disponible", "automatic": "automático", "currently": "actualmente", "yourself": "ti mismo", "previous": "anterior", "opponent": "rival", "captures": "captura", "captured": "capturado", "practice": "práctica", "training": "entrenamiento", "position": "posición", "favorite": "favorito", "selected": "seleccionado", "continue": "continuar", "settings": "ajustes", "language": "idioma", "blackout": "apagón", "repaired": "reparada", "autosave": "guardado automático", "backward": "hacia atrás", "diagonal": "diagonal", "occupied": "ocupado", "replaces": "reemplaza", "replaced": "reemplazado", "randomly": "aleatoriamente", "original": "original", "twisteds": "Twisteds", "enemies": "enemigos", "squares": "casillas", "capture": "capturar", "bishops": "alfiles", "knights": "caballos", "matches": "partidas", "victory": "victoria", "special": "especial", "opening": "apertura", "rewards": "recompensas", "invalid": "no válido", "restart": "reiniciar", "machine": "máquina", "puddles": "charcos", "forward": "hacia delante", "replace": "sustituir", "instead": "en lugar", "without": "sin", "revived": "revivió", "spawned": "invocó", "exactly": "exactamente", "cleared": "superado", "current": "actual", "replies": "respuestas", "cannot": "no puede", "should": "debería", "second": "segundo", "purple": "morado", "golden": "dorado", "allies": "aliados", "pieces": "piezas", "square": "casilla", "bishop": "alfil", "knight": "caballo", "defeat": "derrota", "medium": "medio", "normal": "normal", "gambit": "gambito", "reward": "recompensa", "saving": "guardando", "export": "exportar", "import": "importar", "backup": "copia de seguridad", "failed": "falló", "earned": "obtenido", "choose": "elegir", "select": "seleccionar", "friend": "amigo", "puddle": "charco", "repair": "reparar", "streak": "racha", "center": "centro", "moving": "moviendo", "around": "alrededor", "points": "puntos", "chance": "probabilidad", "random": "aleatorio", "almost": "casi", "before": "antes", "revive": "revivir", "number": "número", "unique": "único", "these": "estas", "those": "esos", "three": "tres", "first": "primero", "black": "negro", "white": "blanco", "light": "claro", "green": "verde", "enemy": "enemigo", "piece": "pieza", "board": "tablero", "moves": "se mueve", "turns": "turnos", "pawns": "peones", "queen": "reina", "rooks": "torres", "match": "partida", "check": "prueba", "claim": "reclamar", "saved": "guardado", "error": "error", "place": "colocar", "start": "empezar", "again": "otra vez", "close": "cerrar", "valve": "válvula", "ichor": "Icor", "skill": "habilidad", "pulse": "pulso", "daily": "diario", "right": "derecha", "empty": "vacío", "point": "punto", "every": "cada", "after": "después", "spawn": "invocar", "their": "su", "while": "mientras", "up to": "hasta", "clear": "despejado", "level": "nivel", "total": "total", "ideas": "ideas", "watch": "observa", "reply": "respuesta", "legal": "legal", "toons": "Toons", "this": "este", "that": "ese", "were": "fueron", "have": "tiene", "must": "debe", "will": "", "your": "tu", "four": "cuatro", "both": "ambos", "each": "cada", "some": "algunos", "more": "más", "less": "menos", "next": "siguiente", "dark": "oscuro", "gold": "oro", "blue": "azul", "ally": "aliado", "move": "mover", "turn": "turno", "pawn": "peón", "king": "rey", "rook": "torre", "shop": "tienda", "game": "juego", "wins": "victorias", "draw": "tablas", "easy": "fácil", "hard": "difícil", "mode": "modo", "save": "guardar", "file": "columna", "back": "atrás", "open": "abrir", "hide": "ocultar", "show": "mostrar", "work": "trabajo", "week": "semana", "left": "izquierda", "line": "línea", "rank": "fila", "free": "libre", "path": "camino", "like": "como", "team": "equipo", "side": "bando", "when": "cuando", "with": "con", "from": "de", "than": "que", "they": "ellos", "then": "entonces", "also": "también", "only": "solo", "the": "el", "are": "son", "was": "fue", "has": "ha", "had": "tenía", "can": "puede", "you": "tú", "one": "uno", "two": "dos", "all": "todos", "any": "cualquier", "new": "nuevo", "old": "antiguo", "red": "rojo", "win": "ganar", "bot": "bot", "day": "día", "own": "propio", "and": "y", "for": "para", "not": "no", "its": "su", "she": "ella", "an": "un", "is": "es", "if": "si", "or": "o", "to": "a", "on": "en", "of": "de", "in": "en", "at": "en", "by": "por", "as": "como", "be": "ser", "no": "no", "it": "ello", "he": "él", "a": "un", "outer": "exteriores", "diagonally": "en diagonal", "regular": "normal", "central": "central", "jump": "saltar", "jumps": "saltos", "files": "columnas", "ranks": "filas", "long": "largo", "range": "alcance", "occupy": "ocupar", "occupies": "ocupa", "develop": "desarrollar", "develops": "desarrolla", "activate": "activar", "activated": "activado", "advance": "avanzar", "advancing": "avanzar", "pressure": "presión", "paint": "pintura", "covered": "cubierta", "steps": "pisa", "loses": "pierde", "eligible": "disponible", "unused": "sin usar", "appears": "aparece", "prompt": "aviso", "half": "mitad", "reaching": "llegar", "promotes": "se transforma", "diagonals": "diagonales", "directions": "direcciones", "limited": "limitado", "directly": "directamente", "ahead": "delante", "revives": "revive", "choice": "elección", "row": "fila", "idea": "idea", "rush": "apresurarse", "paths": "caminos", "give": "ceder", "away": "gratis", "distance": "distancia", "perimeter": "perímetro", "area": "área", "ring": "anillo", "itself": "sí mismo", "remains": "permanece", "standard": "normal", "equipped": "equipar", "together": "juntos", "aims": "intenta", "adjacent": "adyacente", "restrict": "limitar", "send": "enviar", "alone": "solo", "support": "apoyo", "especially": "especialmente", "joins": "se une", "attack": "ataque", "minor": "menores", "early": "pronto", "traded": "cambiada", "uses": "utiliza", "gain": "ganar", "leaves": "deja", "protection": "protección", "replacing": "sustituyendo", "avenge": "vengar", "protect": "proteger", "circle": "círculo", "marks": "marca", "bring": "traer", "defeating": "derrotar", "indicates": "indica", "combine": "combinar", "long-range": "largo alcance", "attacks": "ataques", "powerful": "poderosa", "pair": "pareja", "flanks": "flancos", "flank": "flanco", "plan": "plan", "relies": "se basa", "moment": "momento", "using": "utilizando", "unusual": "inusual", "apply": "ejercer", "controls": "controla", "lines": "líneas", "manoeuvres": "maniobra", "strength": "fuerza", "lies": "reside", "controlling": "controlar", "ranges": "distancias", "helps": "ayuda", "create": "crear", "element": "elemento", "temporary": "temporal", "sacrifice": "sacrificio", "revolves": "gira", "extra": "adicionales", "short": "cortos", "let": "permitir", "reposition": "reposicionarse", "fun": "divertido", "enable": "activar", "forget": "olvidar", "make": "hacer", "mess": "desorden", "stuck": "atrapados", "lose": "perder", "poppies": "Poppy", "poppy": "Poppy", "bobettes": "Bobette", "gingers": "Ginger", "toon": "Toon", "buy": "compra", "button": "botón", "highlighted": "resaltado", "mastery": "maestría", "completed": "completado", "unlocked": "desbloqueado", "skin": "aspecto", "monochrome": "monocromático", "breakthrough": "avance", "challenge": "desafío", "floors": "pisos", "droplets": "gotas", "ability": "habilidad", "faceless": "sin rostro", "shrimpos": "Shrimpos", "castling": "enroque", "corner": "esquina", "positions": "posiciones", "kingside": "flanco de rey", "tasks": "tareas", "automatically": "automáticamente", "another": "otro", "awesome": "increíble", "great": "genial", "ready": "listo", "visit": "visita", "today": "hoy", "zone": "zona", "hit": "pulsa", "correct": "correcto", "safe": "seguro", "bonus": "bonificación", "intermediate": "intermedia", "useful": "útil", "listening": "escuchando", "stepped": "pisó", "incredible": "increíble", "tool": "herramienta", "palette": "paleta", "deselect": "deseleccionar", "selecting": "seleccionar", "test": "prueba", "returns": "regresa", "direction": "dirección", "same": "mismo", "per": "por", "against": "contra", "press": "pulsa", "resets": "reinicia", "miss": "fallar", "gives": "da", "sure": "asegúrate", "beep": "bip", "heart": "corazón", "appear": "aparecer", "yes": "sí", "welcome": "bienvenido", "catalogue": "catálogo", "shelves": "estantes", "shelf": "estante", "hello": "hola", "lovely": "maravilloso", "thoughtful": "considerada", "festive": "festivo", "top": "trompo", "happy": "feliz", "holidays": "fiestas", "help": "ayudar", "return": "volver", "claimed": "reclamado", "third": "tercero", "up": "arriba", "down": "abajo", "horizontal": "horizontal", "vertical": "vertical", "straight": "recto", "but": "pero", "other": "otro", "just": "solo"};
      Object.assign(EN_TO_ES_PHRASES, {"Two Gigi replace the outer Poppies on a2 and h2. They move like Pawns (one square forward, two from the starting rank, and capture diagonally forward), but can also move one square backward. After capturing three enemy pieces, a “Spawn a piece?” prompt appears. If you choose “Yes”, a random eligible piece from your team (not the King or a piece currently unused in the Inventory) appears on the square of the first captured enemy.": "Dos Gigi sustituyen a las Poppies de los extremos en a2 y h2. Se mueven como peones (una casilla hacia delante, dos desde su posición inicial y capturan en diagonal hacia delante), pero también pueden retroceder una casilla. Tras capturar tres piezas enemigas, aparece el aviso «¿Invocar una pieza?». Si eliges «Sí», una pieza aleatoria disponible de tu equipo (excepto el rey y las piezas no activadas en el inventario) aparece en la casilla de la primera pieza enemiga capturada.", "Replaces the Queen on d1. Moves like a Queen from a distance of 2 squares or more (not to any of the 8 adjacent squares), and can also move exactly one square forward or backward. Once per game, Bessie can capture one of her own pieces; after she captures an enemy piece, that ally returns to its saved square.": "Sustituye a la reina en d1. Se mueve como una reina a partir de dos casillas de distancia (no puede ir a ninguna de las ocho casillas adyacentes) y también puede avanzar o retroceder exactamente una casilla. Una vez por partida, Bessie puede capturar una pieza aliada; después de capturar una pieza enemiga, esa aliada regresa a la casilla donde estaba guardada.", "Moves like a limited King: up to 3 squares in a row directly forward (forward-left, straight ahead, forward-right), and exactly one square backward. If an ally is captured, Sprout must capture an enemy if possible. When Sprout is captured, he revives one captured ally on an empty square on his side.": "Se mueve como un rey limitado: hasta tres casillas seguidas directamente hacia delante (en diagonal a la izquierda, recto o en diagonal a la derecha) y exactamente una casilla hacia atrás. Si capturan a un aliado, Sprout debe capturar a un enemigo si es posible. Cuando capturan a Sprout, revive a un aliado capturado y lo coloca en una casilla vacía de su bando.", "Can replace one Pawn, half of the Pawns, or all of them. Moves one or two squares diagonally forward (forward-left or forward-right; cannot jump over pieces) and captures along those diagonals. On reaching the far rank, promotes to a Queen, Rook, or Knight — but not to a Bishop (Shelly)!": "Puede sustituir a un peón, a la mitad de los peones o a todos. Se mueve una o dos casillas en diagonal hacia delante (a la izquierda o a la derecha; no puede saltar sobre otras piezas) y captura en esas diagonales. Al llegar al extremo del tablero, se transforma en reina, torre o caballo, ¡pero no en alfil (Shelly)!", "Replaces one Rook (a1 or h1). Moves one or two squares forward, or one square left or right; it can capture enemies in those directions. When Brusha captures an enemy, the square is covered in purple paint. An opponent who steps on it loses their next turn.": "Sustituye a una torre (a1 o h1). Avanza una o dos casillas, o se mueve una casilla a la izquierda o a la derecha; también puede capturar enemigos en esas direcciones. Cuando Brusha captura a un enemigo, cubre la casilla con pintura morada. El rival que la pisa pierde su siguiente turno.", "Moves any number of squares vertically while the path is clear. It can also jump two squares left or right on the same rank or one rank forward. These jumps are not blocked by intervening pieces.": "Se mueve cualquier número de casillas en vertical siempre que el camino esté libre. También puede saltar dos casillas a la izquierda o a la derecha en la misma fila, o una fila hacia delante. Las piezas intermedias no bloquean estos saltos.", "Replaces both Rooks on a1 and h1. Moves any number of unobstructed squares vertically or horizontally like a Rook, plus one square in any of the 8 directions around itself like a King.": "Sustituye a las dos torres de a1 y h1. Se mueve como una torre cualquier número de casillas libres en vertical u horizontal y, además, puede moverse una casilla en cualquiera de las ocho direcciones, como un rey.", "Replaces both Astro Knights on b1 and g1. Moves like a Knight in an L-shape, but can also move one square horizontally or vertically — as if circling around itself.": "Sustituye a los dos caballos de Astro en b1 y g1. Se mueve como un caballo, en forma de L, pero también puede avanzar una casilla en horizontal o vertical, como si girara a su alrededor.", "Moves any distance along ranks and files, and can jump to any of the 16 squares on the outer ring around itself (the perimeter of a 5×5 area, two squares away).": "Se mueve cualquier distancia por filas y columnas y puede saltar a cualquiera de las 16 casillas del anillo exterior que la rodea (el perímetro de un área de 5×5, a dos casillas de distancia).", "Shrimpo aims to occupy adjacent squares and restrict the opponent's advance. Don't send him alone: support from Pawns and other pieces is especially important.": "Shrimpo intenta ocupar casillas adyacentes y limitar el avance del rival. No lo envíes solo: el apoyo de los peones y de otras piezas es especialmente importante.", "Ginger controls straight lines, while Bobette manoeuvres quickly. Their strength lies in controlling different ranges.": "Ginger controla las líneas rectas, mientras que Bobette maniobra con rapidez. Su fuerza está en controlar distintas distancias.", "Boxten uses diagonal moves to pressure the center quickly. His advance can gain tempo, but leaves important squares without Pawn protection.": "Boxten utiliza movimientos diagonales para presionar rápidamente el centro. Su avance puede ganar tiempo, pero deja casillas importantes sin la protección de los peones.", "The plan revolves around Bobette's central jump. Her extra short moves let her attack and quickly reposition.": "El plan gira en torno al salto central de Bobette. Sus movimientos cortos adicionales le permiten atacar y cambiar rápidamente de posición.", "Tisha helps create pressure on central squares. The gambit element is a temporary Pawn sacrifice to gain tempo.": "Tisha ayuda a presionar las casillas centrales. El elemento de gambito consiste en sacrificar temporalmente un peón para ganar tiempo.", "The plan relies on advancing a Pawn at the right moment and using Tisha's unusual straight-line move to apply pressure.": "El plan se basa en avanzar un peón en el momento adecuado y aprovechar el movimiento rectilíneo especial de Tisha para ejercer presión.", "Turn the valve to pump black ichor, then hit the skill-check zone! Each repaired machine rewards +1 Ichor.": "Gira la válvula para bombear Icor negro y pulsa cuando el indicador llegue a la zona de acierto. Cada máquina reparada te recompensa con +1 Icor.", "Importing will replace your current progress. The game will create a backup before replacing it. Continue?": "La importación sustituirá tu progreso actual. Antes de hacerlo, el juego creará una copia de seguridad. ¿Quieres continuar?", "A shuffled back rank, near-constant hazards, and a Hard-difficulty bot. First victory reward: 150 Ichor.": "La última fila está mezclada, los peligros aparecen casi constantemente y el bot juega en dificultad difícil. Recompensa por la primera victoria: 150 de Icor.", "The machine is full of black ichor! You earned +1 Ichor! Press “Next Machine” to start another.": "¡La máquina está llena de Icor negro! ¡Has conseguido +1 de Icor! Pulsa «Siguiente máquina» para empezar otra.", "Beat the bot to earn Ichor, plus a win-streak bonus (up to 5 wins in a row, +2 per win)!": "¡Derrota al bot para ganar Icor y una bonificación por racha (hasta 5 victorias seguidas, +2 por victoria)!", "The opponent stepped on Brusha's purple paint and lost a turn! Toons to move.": "¡El rival ha pisado la pintura morada de Brusha y pierde un turno! Juegan los Toons.", "The Twisteds stepped on Brusha's purple paint and lose their turn! Toons to move.": "¡Los Twisteds han pisado la pintura morada de Brusha y pierden su turno! Juegan los Toons.", "Dandy is the heart of the team: keep him near the center of the back rank (e1) and castle behind Poppy's Pawns when possible!": "Dandy es el corazón del equipo: mantenlo cerca del centro de la última fila (e1) y, cuando sea posible, enrócate detrás de los peones de Poppy.", "Gigi can retreat one square and summon reinforcements on the first capture square after capturing 3 enemies!": "Gigi puede retroceder una casilla e invocar refuerzos en la casilla de su primera captura después de capturar a 3 enemigos.", "Moves like a Pawn, but can also move one square backward. Two Gigi replace the outer Poppies on a2 and h2.": "Se mueve como un peón, pero también puede retroceder una casilla. Dos Gigi sustituyen a las Poppies de los extremos en a2 y h2.", "The corner squares a1 and h1 defend the flanks and allow castling at the right moment.": "Las casillas de las esquinas a1 y h1 defienden los flancos y permiten enrocarse en el momento adecuado.", "Boxten moves one or two squares diagonally; check that the intermediate square is clear.": "Boxten se mueve una o dos casillas en diagonal; comprueba que la casilla intermedia esté libre.", "Don't treat an early dash as mandatory: developing a regular piece may be more useful.": "No consideres obligatorio avanzar rápidamente: desarrollar una pieza normal puede ser más útil.", "Dessa, please don't sit so close to the edge… Oh. She's not listening to me again.": "Dessa, por favor, no te sientes tan cerca del borde… Ah. Otra vez no me está escuchando.", "Clear the c-file by moving the Pawn from c2 to c4, then move Tisha from c1 to c3.": "Despeja la columna c moviendo el peón de c2 a c4 y después mueve a Tisha de c1 a c3.", "WHAT?! You cleared 100 floors?! HA-HA! That's incredible! I knew you could do it!": "¿¡QUÉ!? ¿¡Has superado los 100 pisos!? ¡JA, JA! ¡Es increíble! ¡Sabía que podías hacerlo!"} );
      Object.assign(RU_TO_EN, {
        '❄ Каток': '❄ Ice Rink',
        'Ледяная доска! После длинных ходов фигуры могут случайно проскользить на соседние клетки. Чем дальше ход — тем выше шанс и сильнее занос.': 'An icy board! After long moves, pieces may randomly slide to nearby squares. The longer the move, the higher the chance and the farther the slide.',
        'СНЕГ! ЛЁД! ПРАЗДНИК! Только осторожнее на доске — сегодня даже фигуры могут поскользнуться!': 'SNOW! ICE! HOLIDAYS! Careful on the board — even the pieces can slip today!',
        'Я украсила лавку гирляндами! Горди сказал, что это слишком блестит. Ха! Он просто завидует!': 'I decorated the shop with lights! Gourdy said it was too sparkly. Ha! He is just jealous!',
        'С наступающим Новым годом! Пусть каждый ход будет удачным, а скольжение — только в нужную сторону!': 'Happy New Year! May every move be lucky, and every slide go in the right direction!',
        'На катке главное — держать равновесие... Хотя, кажется, наши фигуры об этом не предупреждали!': 'The important thing on an ice rink is keeping your balance... Though I do not think our pieces got that memo!'
      });
      RU_TO_EN_ENTRIES.push(...Object.entries(RU_TO_EN).filter(([ru]) => ['❄ Каток','Ледяная доска! После длинных ходов фигуры могут случайно проскользить на соседние клетки. Чем дальше ход — тем выше шанс и сильнее занос.','СНЕГ! ЛЁД! ПРАЗДНИК! Только осторожнее на доске — сегодня даже фигуры могут поскользнуться!','Я украсила лавку гирляндами! Горди сказал, что это слишком блестит. Ха! Он просто завидует!','С наступающим Новым годом! Пусть каждый ход будет удачным, а скольжение — только в нужную сторону!','На катке главное — держать равновесие... Хотя, кажется, наши фигуры об этом не предупреждали!'].includes(ru)));
      RU_TO_EN_ENTRIES.sort((a,b) => b[0].length - a[0].length);
      Object.assign(EN_TO_ES_PHRASES, {
        '❄ Ice Rink': '❄ Pista de hielo',
        'An icy board! After long moves, pieces may randomly slide to nearby squares. The longer the move, the higher the chance and the farther the slide.': '¡Un tablero helado! Tras movimientos largos, las piezas pueden deslizarse al azar a casillas cercanas. Cuanto más largo sea el movimiento, mayor será la probabilidad y la distancia del deslizamiento.',
        'SNOW! ICE! HOLIDAYS! Careful on the board — even the pieces can slip today!': '¡NIEVE! ¡HIELO! ¡FIESTA! Cuidado en el tablero: ¡hoy hasta las piezas pueden resbalar!',
        'I decorated the shop with lights! Gourdy said it was too sparkly. Ha! He is just jealous!': '¡He decorado la tienda con luces! Gourdy dijo que brillan demasiado. ¡Ja! ¡Solo tiene envidia!',
        'Happy New Year! May every move be lucky, and every slide go in the right direction!': '¡Feliz Año Nuevo! ¡Que cada movimiento tenga suerte y cada deslizamiento vaya en la dirección correcta!',
        'The important thing on an ice rink is keeping your balance... Though I do not think our pieces got that memo!': 'Lo importante en una pista de hielo es mantener el equilibrio... ¡Aunque creo que nuestras piezas no recibieron el aviso!'
      });
      const EN_TO_ES_PHRASE_ENTRIES = Object.entries(EN_TO_ES_PHRASES).sort((a,b)=>b[0].length-a[0].length);
      const EN_TO_ES_WORD_ENTRIES = Object.entries(EN_TO_ES_WORDS).sort((a,b)=>b[0].length-a[0].length);
      function translateEnglishToSpanish(source) {
        let result = String(source);
        for (const [en, es] of EN_TO_ES_PHRASE_ENTRIES) {
          const escaped = en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const pattern = /^[A-Za-z0-9 ]+$/.test(en) && en.trim() === en ? new RegExp('\\b' + escaped + '\\b', 'gi') : new RegExp(escaped, 'gi');
          result = result.replace(pattern, es);
        }
        return result.replace(/\s{2,}/g,' ').replace(/\s+([,.;!?])/g,'$1');
      }

      function translateSourceText(source) {
        const value = String(source);
        if (currentLanguage === 'ru') return value;
        const english = translateRussianText(value);
        return currentLanguage === 'es' ? translateEnglishToSpanish(english) : english;
      }

      const originalTextNodes = new WeakMap();
      const lastTranslatedText = new WeakMap();
      const originalAttributes = new WeakMap();
      const lastTranslatedAttributes = new WeakMap();

      function isLanguageManagedText(node) {
        return !!(node.parentElement && (node.parentElement.closest('[data-i18n],script,style,textarea') || node.parentElement.closest('script,style,textarea')));
      }
      function translateTextNode(node) {
        if (!node || node.nodeType !== Node.TEXT_NODE || isLanguageManagedText(node)) return;
        const current = node.nodeValue;
        const last = lastTranslatedText.get(node);
        if (last !== undefined && current === last) {
          const source = originalTextNodes.get(node) ?? current;
          const translated = translateSourceText(source);
          if (translated !== current) {
            lastTranslatedText.set(node, translated);
            node.nodeValue = translated;
          }
          return;
        }
        originalTextNodes.set(node, current);
        const translated = translateSourceText(current);
        lastTranslatedText.set(node, translated);
        if (translated !== current) node.nodeValue = translated;
      }
      const LOCALIZED_ATTRIBUTES = ['title', 'aria-label', 'placeholder', 'alt'];
      function translateElementAttributes(element) {
        if (!element || element.nodeType !== Node.ELEMENT_NODE) return;
        let originals = originalAttributes.get(element);
        let lastValues = lastTranslatedAttributes.get(element);
        if (!originals) { originals = {}; originalAttributes.set(element, originals); }
        if (!lastValues) { lastValues = {}; lastTranslatedAttributes.set(element, lastValues); }
        for (const attr of LOCALIZED_ATTRIBUTES) {
          if (!element.hasAttribute(attr)) continue;
          const current = element.getAttribute(attr);
          if (lastValues[attr] !== undefined && current === lastValues[attr]) {
            const source = originals[attr] ?? current;
            const translated = translateSourceText(source);
            lastValues[attr] = translated;
            if (translated !== current) element.setAttribute(attr, translated);
          } else {
            originals[attr] = current;
            const translated = translateSourceText(current);
            lastValues[attr] = translated;
            if (translated !== current) element.setAttribute(attr, translated);
          }
        }
      }
      function translateAllVisibleText() {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) translateTextNode(node);
        document.body.querySelectorAll('*').forEach(translateElementAttributes);
      }
      const localizationObserver = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          if (mutation.type === 'characterData') translateTextNode(mutation.target);
          if (mutation.type === 'childList') {
            mutation.addedNodes.forEach((node) => {
              if (node.nodeType === Node.TEXT_NODE) translateTextNode(node);
              else if (node.nodeType === Node.ELEMENT_NODE) {
                const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
                let textNode;
                while ((textNode = walker.nextNode())) translateTextNode(textNode);
                translateElementAttributes(node);
                node.querySelectorAll && node.querySelectorAll('*').forEach(translateElementAttributes);
              }
            });
          }
          if (mutation.type === 'attributes') translateElementAttributes(mutation.target);
        }
      });
      localizationObserver.observe(document.body, {subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:LOCALIZED_ATTRIBUTES});

      function getSavedLanguage() {
        try {
          const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
          return saved === 'ru' || saved === 'es' ? saved : 'en';
        } catch (_) {
          return 'en';
        }
      }

      let currentLanguage = getSavedLanguage();

      // Native browser dialogs are outside the DOM observer, so localize them explicitly.
      const nativeAlert = window.alert.bind(window);
      const nativeConfirm = window.confirm.bind(window);
      window.alert = (message) => nativeAlert(translateSourceText(message));
      window.confirm = (message) => nativeConfirm(translateSourceText(message));

      function applyLanguage(language) {
        currentLanguage = language === 'ru' || language === 'es' ? language : 'en';
        const dictionary = LANGUAGE_TEXT[currentLanguage];
        document.documentElement.lang = currentLanguage;
        translateAllVisibleText();
        document.querySelectorAll('[data-i18n]').forEach((element) => {
          const key = element.getAttribute('data-i18n');
          if (Object.prototype.hasOwnProperty.call(dictionary, key)) element.textContent = dictionary[key];
        });
        document.querySelectorAll('[data-i18n-title]').forEach((element) => {
          const key = element.getAttribute('data-i18n-title');
          if (Object.prototype.hasOwnProperty.call(dictionary, key)) {
            element.setAttribute('title', dictionary[key]);
            element.setAttribute('aria-label', dictionary[key]);
          }
        });
        const select = document.getElementById('language-select');
        if (select) select.value = currentLanguage;
        try { localStorage.setItem(LANGUAGE_STORAGE_KEY, currentLanguage); } catch (_) {}
      }

      const PERFORMANCE_STORAGE_KEY = 'dandyWorldChessPerformance';
      const PERFORMANCE_DESCRIPTIONS = {
        off: 'performanceOffDescription',
        light: 'performanceLightDescription',
        medium: 'performanceMediumDescription',
        full: 'performanceFullDescription'
      };
      let currentPerformanceLevel = 'off';

      function getPerformanceLevel() {
        return currentPerformanceLevel;
      }

      function applyPerformanceLevel(level, persist = true) {
        const allowed = ['off', 'light', 'medium', 'full'];
        currentPerformanceLevel = allowed.includes(level) ? level : 'off';
        document.documentElement.dataset.performance = currentPerformanceLevel;
        const select = document.getElementById('performance-select');
        const description = document.getElementById('performance-description');
        const warning = document.getElementById('performance-warning');
        if (select) select.value = currentPerformanceLevel;
        if (description) {
          const key = PERFORMANCE_DESCRIPTIONS[currentPerformanceLevel];
          const dictionary = LANGUAGE_TEXT[currentLanguage] || LANGUAGE_TEXT.en;
          description.textContent = dictionary[key] || LANGUAGE_TEXT.en[key];
        }
        if (warning) warning.classList.toggle('hidden', currentPerformanceLevel !== 'full');
        if (persist) {
          try { localStorage.setItem(PERFORMANCE_STORAGE_KEY, currentPerformanceLevel); } catch (_) {}
        }
      }

      function loadPerformanceLevel() {
        let saved = 'off';
        try { saved = localStorage.getItem(PERFORMANCE_STORAGE_KEY) || 'off'; } catch (_) {}
        applyPerformanceLevel(saved, false);
      }

      const settingsModal = document.getElementById('settings-modal');
      document.getElementById('btn-open-settings').addEventListener('click', () => {
        SoundFX.move();
        settingsModal.classList.remove('hidden');
        settingsModal.classList.add('flex');
      });
      function closeSettings() {
        settingsModal.classList.add('hidden');
        settingsModal.classList.remove('flex');
      }
      document.getElementById('btn-close-settings').addEventListener('click', closeSettings);
      settingsModal.addEventListener('click', (event) => {
        if (event.target === settingsModal) closeSettings();
      });
      document.getElementById('language-select').addEventListener('change', (event) => {
        applyLanguage(event.target.value);
        applyPerformanceLevel(currentPerformanceLevel, false);
        SoundFX.move();
      });
      document.getElementById('performance-select').addEventListener('change', (event) => {
        applyPerformanceLevel(event.target.value);
        SoundFX.move();
      });
      loadPerformanceLevel();
      applyLanguage(currentLanguage);
      applyPerformanceLevel(currentPerformanceLevel, false);

      loadProgress();
      document.querySelectorAll('[data-twisted-buy]').forEach((btn) => {
        const key = btn.getAttribute('data-twisted-buy');
        if (rosterState.unlocked[key]) btn.textContent = 'В инвентаре';
      });
      updateMachineUI();
      renderBoard();
    })();
