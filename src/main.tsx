/// <reference lib="esnext" />
import * as React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { type FillAnswer, type FillPart, type Given, type L10n, type Lang, type Problem, type SkillId, type Topic, L, SKILL_NAME, TOPIC_ICON, TOPIC_NAME, TOPIC_OF, TOPIC_TARGET, fillMarks, fmt, makeRng, sameAnswer } from './engine/core';
import {
    type GameState, type HistoryFrom, ALL_SKILLS, HISTORY_MAX, addPaintStars, addTime, chooseNextPainting, applyAnswer, applyQuiz, applyTest, applyTheoryRead, buildTest, logQuizResult, logTheoryRead, minReadSec, currentHomework, dailyGoal, testPlan, dayOf, factDue, nextFact, fixRework, grade, hintOpen, kindOf, logMistake, missedRework, reworkDue, startedRework, newState, nextProblem, prepPicks, totalTime,
} from './engine/game';
import { ENCOURAGE, KIND, LOVE, PRAISE, WHY_MATH } from './engine/messages';
import { QUIZ_PASS, buildQuiz } from './engine/quiz';
import { CHAPTERS, STARS_PER_CHAPTER } from './engine/story';
import { type Section, type Theory, answerLine, buildTheory, readSeconds } from './engine/theory';
import { type ReworkItem, type ReworkPick, reworkGroups, reworkId, reworkNext, reworkQueue, reworkSkill, reworkTheory } from './engine/mistakes';
import { safeDiagnose } from './engine/diagnose';
import { type Period, type SkillRow, PERIODS, activeSkills, dayRows, itemsOf, skillRows, summarize, testsOf, theoryOf, theoryRows } from './engine/progress';
import { kindName } from './engine/kinds';
import { readTyped, retype, tidyTyped } from './engine/typed';
import { VisualView } from './ui/Boards';
import { Guide, Lina, Pip } from './ui/Buddy';
import { DARK_QUERY, isDarkTheme } from './theme';
import { FIRST_SET, MAGIC_SET, MATH_SET, NEW_SET, PAINTINGS, PaintingView, magicOpen, openPaintings } from './ui/Paintings';
import { Coach, type CoachStep } from './ui/Coach';
import { ProgressFile } from './ui/ProgressFile';
import { Notepad, START_VIEW, type PadTour, type Stroke, type View } from './ui/Notepad';
import { KEY as STORAGE_KEY, OLD_KEY, askPersistent, exportFile, loadDb, loadLocal, newer, save, saveNow } from './storage';
import { importProgress } from './progressCheck';
import { type Attention, type Step, IDLE_MS, TICK_MS, attention, shuffleWith, boredAsk, boredBonus } from './engine/attention';

// ========================================
// UI TEXTS
// ========================================
const UI = {
    en: {
        title: 'Math Quest', subtitle: 'with Lina and Pip', play: 'Play', playSub: 'Learn by playing', test: 'Practice test', testSub: (n: number) => `${n} tasks: every kind of this week's homework once, like at school`,
        story: 'Story book', gallery: 'My paintings', progress: 'Progress', settings: 'Settings', home: 'Home', check: 'Check', hint: 'Hint', hintRest: 'You cannot use a hint right now. Tap "Read the theory first": the answer to your question is there!', next: 'Next task',
        learn: 'Let\'s learn it with Lina', learnFirst: 'Read the theory first', readDone: 'I read it! Quiz time', notRead: 'You have not read the theory yet. Read it carefully, every example, and the quiz opens.', quiz: 'Mini quiz', question: 'Question', of: 'of',
        quizPassed: 'Quiz passed!', quizFailed: 'Not yet, let\'s read it once more', tryNew: 'Try a new task', backToTask: 'Back to my task', readAgain: 'Read again with new examples',
        howSolve: 'How to solve it', correct: 'Correct!', wrong: 'Not quite', stars: 'Stars', streak: 'Streak', today: 'Today', accuracy: 'Correct', quotient: 'Answer',
        remainder: 'R', empty: 'Type your answer first', wholeOnly: 'Write a whole number, only digits: 45', pick: 'Choose an answer', startTest: 'Start the test', finish: 'Finish the test', result: 'Your result', gradeL: 'Grade',
        time: 'Time', practiceMistakes: 'Practice my mistakes', back: 'Back', locked: 'Opens at', chapter: 'Chapter', read: 'Read', language: 'Language', theme: 'Theme', themeHelp: 'Light and Dark stay as chosen. Auto follows the setting of this device and changes with it.',
        sound: 'Sound', reset: 'Reset all progress', resetConfirm: 'Really delete all stars and progress?', parents: 'For Mom and Dad', minutes: 'min', goal: 'Daily goal', goalShort: 'Goal', goalPrep: 'Goal: this week\'s homework', goalPrepSub: 'Right answers for every kind of task of the homework, three each on the day it was given, plus the old skills due for a review', goalReview: 'Review day: old material', goalReviewSub: (n: number) => `No new homework today. ${n} right answers, the old skills due for a review first`, goalSub: (n: number) => `${n} right answers today`, goalDone: 'Goal done! Extra practice makes you even stronger',
        balance: 'Learning time', target: 'goal', skill: 'Skill', solved: 'Solved', reads: 'Theory', quizzes: 'Quizzes', review: 'Review', reviewToday: 'today', reviewEvery: (n: number) => (n === 0 ? 'ladder restarted, next step 1 day after a right answer' : `every ${n} ${n === 1 ? 'day' : 'days'}`), tests: 'Practice tests', noTests: 'No tests yet',
        period: { today: 'Today', week: '7 days', all: 'All time' } as Record<string, string>, repTasks: 'Tasks', repRight: 'Right', repWrong: 'Wrong', repHints: 'Hints', repDays: 'Days', repLogNote: (n: number) => `The log keeps the last ${n} tasks`,
        repSkills: 'What she can solve', repTheory: 'Theory and quizzes', repTheorySub: 'Every theory page: how many times she read it, how long she read before the quiz (from opening the page to the first question), the least time the page asked for, how long a full careful read takes, 🚩 = pressed for the quiz before that least time, and the quiz results', repReads: 'reads', repRead: 'read', repLeast: 'at least', repEarly: 'pressed too early', repQuiz: 'quiz', repNotRead: 'not read yet', repFull: 'a full read takes', repAllTime: 'all time', repSkillsSub: 'Tap a skill to see every kind of its tasks: how often it was asked, how it went and which were never asked', repAsked: 'asked', repNotAsked: 'not asked yet', repNeed: 'homework today', repLast: 'last', repFailed: 'wrong last time: theory and quiz before the next task', repWeak: 'needs work', repGood: 'solid', repFew: 'too early to tell',
        repNotStarted: (n: number) => `${n} more skills were not touched in this period`, repNoTasks: 'No tasks in this period yet', repLog: 'Task log', repOnlyWrong: 'Only mistakes', repAll: 'All tasks', repMore: 'Show more', repOld: 'the task itself was not saved before this update',
        repByDay: 'By day', repTest: 'test', repFrom: { play: 'play', homework: 'homework', rework: 'rework', test: 'test' } as Record<string, string>, repSec: 's',
        painting: 'Magic painting', finished: 'Finished paintings', newPainting: 'Your painting is finished! A new one is waiting.', light: 'Light', dark: 'Dark', system: 'Auto',
        on: 'On', off: 'Off', yourAnswer: 'Your answer', rightAnswer: 'Right answer', starsWord: 'stars', reviewFirst: 'Let\'s look at the theory for this one first, then you will crush it!',
        testIntro: 'Like a real test: no hints, answer every task, the results come at the end. Ready?', theoryFor: 'Theory', skipTheory: 'Back to the task', paintingHelp: 'Every 2 stars paint one more part of the picture. When it is finished, you choose the next one.',
        parentsText: 'Learning time follows 50% division, 25% motion and speed, 25% rounding and estimating. A wrong answer always leads to theory and a mini quiz, and that skill comes back a few tasks later. Content follows the NJ Student Learning Standards for grade 4 (4.NBT.A.3, 4.NBT.B.5, 4.NBT.B.6, 4.OA.A.3, 4.M.A.1-2, 4-PS3-1, 4-PS3-3); velocity and acceleration are bonus explorer words.',
        perfect: 'Perfect test!', stepsWord: 'Steps', yes: 'Yes', no: 'No', taskOf: 'Task',
        congrats: (name: string) => `Hooray, Ameliia! You finished «${name}»!`, chooseNext: 'Choose my next picture', whichNext: 'Which picture do you want to paint next?', paintedTimes: 'painted', nextRewards: 'Your next rewards', partIn: (n: number) => `${n} ${n === 1 ? 'star' : 'stars'} to a new color in your picture: what will it be?`, chapterIn: (n: number, ch: number) => `${n} more ${n === 1 ? 'star' : 'stars'} to open chapter ${ch} of the story`, newColor: 'Your picture got a new color! Solve more to see what comes next', surprise: 'The colors are a surprise!', newBadge: 'New', magicLocked: (done: number, all: number, more: number) => `${more} magic pictures open when you have painted all the first ${all}: ${done} of ${all} done`, storageNote: 'Your progress is saved on this device (localStorage and IndexedDB). Tip for Safari on the iPad: add the game to the Home Screen so Safari never clears it.', exportBtn: 'Save progress to a file', importBtn: 'Load progress from a file', importOk: 'Progress loaded!', importConfirm: (day: string, file: { stars: number; answered: number }, here: { stars: number; answered: number }) => `Replace the progress on this device (stars: ${here.stars}, tasks: ${here.answered}) with the file${day ? ` saved on ${day}` : ''} (stars: ${file.stars}, tasks: ${file.answered})?${file.answered < here.answered ? ' The file has less than this device!' : ''}`, importFail: 'This file does not look like Math Quest progress',
        dailyTodo: 'End of the day: take today\'s practice test', dailyTodoSub: 'Like the real test on Friday. Once every day!', dailyDone: (s: number, n: number) => `Today\'s test: ${s} of ${n}. See you tomorrow!`, dailyAgain: 'You can try it again', pickAll: 'Select all that apply', wordLabel: 'Type the missing word', attHere: 'Ameliia, are you here?', attHereSub: 'The study clock is waiting for you.', attYes: 'Yes', attNo: 'No', attDunno: 'I don\'t know',
        attBack: 'Welcome back!', attBackSub: 'The study clock stopped while you were away.', attContinue: 'Continue', attStop: 'Stop', attPaused: 'The study clock is paused',
        attBored: 'Ameliia, are you bored?', attBoredSub: 'Honest answer, please. Sometimes a star falls out of this question!', attBoredBit: 'A little', attBoredNo: 'Not at all', attBoredFun: 'Let\'s do something fun', attBonus: '⭐ A star for the honest answer! One step closer to your picture and the story', attThanks: 'Thanks for the honest answer! Every right answer is a star: back to the task',
        byeTitle: 'Your progress is saved', byeBody: 'Everything is saved on this iPad. You can close the app now. See you soon!', byeBack: 'I am here, let\'s go on', rework: (n: number) => `Fix my mistakes: ${n} left`, reworkSub: 'Homework and app mistakes: first the right way, then a new task of the same kind', reworkRandom: 'Start: all mistakes in random order', reworkChoose: 'Or choose a topic you have just learned and fix all its mistakes at once, or open a topic and pick one mistake to fix first.', reworkTopic: (n: number) => `Fix all ${n}`, reworkTopicDone: 'All mistakes of this topic are fixed! Choose the next one.', reworkDone: 'All mistakes are fixed! Great work!', reworkRemember: 'Remember this mistake? Let\'s fix it, then we go on!', reworkKicker: (n: number) => `Fix my mistakes · ${n} left`, reworkGo: 'Solve a new task of this kind', howToPlay: 'How to play (the welcome tour)',
        tourNext: 'Next', tourBack: 'Back', tourSkip: 'Skip', tourStart: 'Let\'s start!', tourGo: 'Got it!',
        notepad: 'Notepad', notepadOpen: 'Notepad: draw and think', notepadDone: 'Done', notepadClear: 'Clear', notepadUndo: 'Undo', notepadEraser: 'Eraser', notepadMove: 'Move the page', notepadZoomIn: 'Zoom in', notepadZoomOut: 'Zoom out', notepadZoomReset: 'Back to 100%', notepadHas: 'notes',
        intro: [
            { icon: '👋', title: 'Hi Ameliia! I am Lina', body: 'And this is Pip the capybara: every time you see her she has a new hobby. Together we will make math your superpower: division, speed and rounding.' },
            { target: 'play', icon: '🚀', title: 'Play', body: 'Press here to solve tasks. Every right answer gives you stars: 3 on the first try, 2 with a hint.' },
            { icon: '💡', title: 'Mistakes are OK', body: 'If an answer is wrong, I show you a short story with the theory and examples, then a mini quiz of 3 questions. After that you try a new task. That is how brains grow!' },
            { target: 'home-painting', icon: '🎨', title: 'Your magic painting', body: 'Every 2 stars paint one part of this picture. When it is finished, you choose which picture to paint next.' },
            { target: 'story', icon: '📖', title: 'Your story book', body: 'Stars open chapters of a story about your family and the trip to Italy: a new chapter every 30 stars.' },
            { target: 'progress', icon: '📊', title: 'Progress', body: 'Here you see how many minutes you learned today and which skills are already strong.' },
            { target: 'daily-test', icon: '📝', title: 'Every day: the practice test', body: 'At the end of each day, press here and take the practice test. It is like your real test on Friday. Every day you will do it better!' },
            { icon: '❤️', title: 'Mom and Dad love you', body: 'Reach your daily goal of right answers, take little breaks and have fun. The clock shows how long you have studied today. Ready?' },
        ] as CoachStep[],
        playTour: [
            { target: 'prompt', icon: '📖', title: 'Read the task', body: 'Read it slowly, like a story. What do we know, and what do we need to find?' },
            { target: 'notepad-open', icon: '✏️', title: 'Your notepad', body: 'Draw and write with your finger here: break the problem into pieces, do the long division. Close it when you have the answer. Every new task gets a clean page.' },
            { target: 'answer-form', icon: '⌨️', title: 'Your answer', body: 'Type the answer here and press Check.' },
            { target: 'hint', icon: '💡', title: 'Stuck?', body: 'A hint gives a little push. You still get 2 stars.' },
            { target: 'learn-first', icon: '📚', title: 'Theory first', body: 'Want to learn it before you try? Read the theory, pass the mini quiz, then come back to this task.' },
        ] as CoachStep[],
        padTour: [
            { target: 'notepad-pens', icon: '✏️', title: 'Three pens', body: 'Write and draw with your finger, like in a notebook. Pick a color: black, blue or red.' },
            { target: 'notepad-eraser', icon: '🧽', title: 'Eraser', body: 'Rub out a little piece, then keep writing.' },
            { target: 'notepad-hand', icon: '✋', title: 'Move the page', body: 'Tap the hand and drag the page in any direction. The page never ends, so there is room for any long division.' },
            { target: 'notepad-zooms', icon: '🔍', title: 'Zoom', body: '− makes everything smaller, so you see the whole solution. + makes it bigger for small digits. The percent button goes back to 100% and the start of the page.' },
            { target: 'notepad-edit', icon: '↩️', title: 'Undo and clear', body: 'Undo takes back the last line. The bin clears the whole page.' },
            { target: 'notepad-close', icon: '✅', title: 'Done', body: 'Close the notepad and type your answer. Your notes stay here until you finish this task.' },
        ] as CoachStep[],
        fillAll: 'Fill in every box first',
        nextQ: 'Next question', finishQuiz: 'Finish the quiz', youAnswered: 'You answered', testIn: (n: number) => n === 0 ? 'The test is today! You are ready!' : n === 1 ? 'The test is tomorrow!' : `The test is in ${n} days`, testDate: 'School test date', almost: '2 of 3, almost perfect! Great learning.', earned: 'stars earned',
    },
    ru: {
        title: 'Математический квест', subtitle: 'с Линой и Пип', play: 'Играть', playSub: 'Учимся, играя', test: 'Пробный тест', testSub: (n: number) => `${n} заданий: каждый вид из домашек недели по одному разу, как в школе`,
        story: 'Книжка-история', gallery: 'Мои картины', progress: 'Прогресс', settings: 'Настройки', home: 'Домой', check: 'Проверить', hint: 'Подсказка', hintRest: 'Подсказку пока нельзя взять. Нажми «Сначала прочитать теорию»: там есть ответ на твой вопрос!', next: 'Следующее задание',
        learn: 'Разберёмся вместе с Линой', learnFirst: 'Сначала прочитать теорию', readDone: 'Прочитала! К викторине', notRead: 'Ты ещё не прочитала теорию. Прочитай внимательно, каждый пример, и тогда откроется викторина.', quiz: 'Мини-викторина', question: 'Вопрос', of: 'из',
        quizPassed: 'Викторина пройдена!', quizFailed: 'Пока не получилось, прочитаем ещё раз', tryNew: 'Новое задание', backToTask: 'Вернуться к заданию', readAgain: 'Прочитать ещё раз с новыми примерами',
        howSolve: 'Как решать', correct: 'Верно!', wrong: 'Не совсем', stars: 'Звёзды', streak: 'Серия', today: 'Сегодня', accuracy: 'Верно', quotient: 'Ответ',
        remainder: 'Ост.', empty: 'Сначала напиши ответ', wholeOnly: 'Напиши целое число, только цифры: 45', pick: 'Выбери ответ', startTest: 'Начать тест', finish: 'Закончить тест', result: 'Твой результат', gradeL: 'Оценка',
        time: 'Время', practiceMistakes: 'Потренировать ошибки', back: 'Назад', locked: 'Откроется при', chapter: 'Глава', read: 'Читать', language: 'Язык', theme: 'Тема', themeHelp: 'Светлая и Тёмная остаются как выбрано. Авто следует настройке этого устройства и меняется вместе с ней.',
        sound: 'Звук', reset: 'Сбросить весь прогресс', resetConfirm: 'Точно удалить все звёзды и прогресс?', parents: 'Для мамы и папы', minutes: 'мин', goal: 'Цель на день', goalShort: 'Цель', goalPrep: 'Цель: домашка этой недели', goalPrepSub: 'Верные ответы на каждый вид заданий из домашки, по три в день, когда её задали, плюс старые навыки, которым пора повториться', goalReview: 'День повторения: старое', goalReviewSub: (n: number) => `Сегодня нет новой домашки. ${n} верных ответов, сначала старые навыки, которым пора повториться`, goalSub: (n: number) => `${n} верных ответов за день`, goalDone: 'Цель выполнена! Дополнительная практика сделает тебя ещё сильнее',
        balance: 'Время учёбы', target: 'цель', skill: 'Навык', solved: 'Решено', reads: 'Теория', quizzes: 'Викторины', review: 'Повтор', reviewToday: 'сегодня', reviewEvery: (n: number) => (n === 0 ? 'лестница заново: следующий шаг через 1 день после верного ответа' : `раз в ${n} ${n === 1 ? 'день' : n < 5 ? 'дня' : 'дней'}`), tests: 'Пробные тесты', noTests: 'Тестов пока нет',
        period: { today: 'Сегодня', week: '7 дней', all: 'Всё время' } as Record<string, string>, repTasks: 'Заданий', repRight: 'Верно', repWrong: 'Ошибок', repHints: 'Подсказок', repDays: 'Дней', repLogNote: (n: number) => `Журнал хранит последние ${n} заданий`,
        repSkills: 'Что она умеет решать', repTheory: 'Теория и викторины', repTheorySub: 'Каждая страница теории: сколько раз прочитана, сколько читала до викторины (от открытия страницы до первого вопроса), сколько минимум требовала страница, сколько занимает внимательное чтение целиком, 🚩 = нажала на викторину раньше этого минимума, и результаты викторин', repReads: 'прочтений', repRead: 'читала', repLeast: 'минимум', repEarly: 'нажала слишком рано', repQuiz: 'викторина', repNotRead: 'ещё не читала', repFull: 'полное чтение занимает', repAllTime: 'за всё время', repSkillsSub: 'Нажми на навык: все виды его заданий, сколько раз спрашивали, как получилось и какие ни разу не попадались', repAsked: 'спрошено', repNotAsked: 'ещё не спрашивали', repNeed: 'домашка сегодня', repLast: 'последний', repFailed: 'в прошлый раз ошибка: перед следующим заданием теория и викторина', repWeak: 'надо подтянуть', repGood: 'уверенно', repFew: 'рано судить',
        repNotStarted: (n: number) => `Ещё ${n} навыков в этот период не трогали`, repNoTasks: 'В этот период заданий ещё не было', repLog: 'Журнал заданий', repOnlyWrong: 'Только ошибки', repAll: 'Все задания', repMore: 'Показать ещё', repOld: 'само задание до этого обновления не сохранялось',
        repByDay: 'По дням', repTest: 'тест', repFrom: { play: 'игра', homework: 'домашка', rework: 'работа над ошибками', test: 'тест' } as Record<string, string>, repSec: 'с',
        painting: 'Волшебная картина', finished: 'Готовые картины', newPainting: 'Картина готова! Тебя ждёт новая.', light: 'Светлая', dark: 'Тёмная', system: 'Авто',
        on: 'Вкл', off: 'Выкл', yourAnswer: 'Твой ответ', rightAnswer: 'Правильный ответ', starsWord: 'звёзд', reviewFirst: 'Давай сначала заглянем в теорию к этому заданию, и всё получится!',
        testIntro: 'Как настоящий тест: без подсказок, ответь на все задания, результаты в конце. Готова?', theoryFor: 'Теория', skipTheory: 'Вернуться к заданию', paintingHelp: 'Каждые 2 звезды раскрашивают ещё кусочек картины. Когда картина готова, ты выбираешь следующую.',
        parentsText: 'Время учёбы делится так: 50% деление, 25% движение и скорость, 25% округление и прикидка. После ошибки всегда идёт теория и мини-викторина, а навык возвращается через несколько заданий. Содержание по стандартам NJ для 4 класса (4.NBT.A.3, 4.NBT.B.5, 4.NBT.B.6, 4.OA.A.3, 4.M.A.1-2, 4-PS3-1, 4-PS3-3); velocity и ускорение - бонусные слова исследователя.',
        perfect: 'Идеальный тест!', stepsWord: 'Шаги', yes: 'Да', no: 'Нет', taskOf: 'Задание',
        congrats: (name: string) => `Ура, Амелия! Ты закончила картину «${name}»!`, chooseNext: 'Выбрать следующую картину', whichNext: 'Какую картину будешь раскрашивать дальше?', paintedTimes: 'раскрашено', nextRewards: 'Твои следующие награды', partIn: (n: number) => `${n} ${n === 1 ? 'звезда' : 'звезды'} до нового цвета в картине: какой он будет?`, chapterIn: (n: number, ch: number) => `Ещё ${n} ${n % 10 === 1 && n % 100 !== 11 ? 'звезда' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'звезды' : 'звёзд'} до ${ch}-й главы истории`, newColor: 'В твоей картине появился новый цвет! Решай дальше, чтобы увидеть, что будет', surprise: 'Цвета - это сюрприз!', newBadge: 'Новое', magicLocked: (done: number, all: number, more: number) => `${more} волшебных картин откроются, когда раскрасишь все первые ${all}: готово ${done} из ${all}`, storageNote: 'Прогресс сохраняется на этом устройстве (localStorage и IndexedDB). Совет для Safari на iPad: добавь игру на экран «Домой», тогда Safari её не очистит.', exportBtn: 'Сохранить прогресс в файл', importBtn: 'Загрузить прогресс из файла', importOk: 'Прогресс загружен!', importConfirm: (day: string, file: { stars: number; answered: number }, here: { stars: number; answered: number }) => `Заменить прогресс на этом устройстве (звёзды: ${here.stars}, задания: ${here.answered}) файлом${day ? ` от ${day}` : ''} (звёзды: ${file.stars}, задания: ${file.answered})?${file.answered < here.answered ? ' В файле меньше, чем на этом устройстве!' : ''}`, importFail: 'Этот файл не похож на прогресс игры',
        dailyTodo: 'В конце дня: пройди сегодняшний пробный тест', dailyTodoSub: 'Как настоящий тест в пятницу. Один раз каждый день!', dailyDone: (s: number, n: number) => `Тест сегодня: ${s} из ${n}. До завтра!`, dailyAgain: 'Можно пройти ещё раз', pickAll: 'Выбери все подходящие ответы', wordLabel: 'Впиши пропущенное слово', attHere: 'Амелия, ты здесь?', attHereSub: 'Часы учёбы ждут тебя.', attYes: 'Да', attNo: 'Нет', attDunno: 'Не знаю',
        attBack: 'С возвращением!', attBackSub: 'Пока тебя не было, часы учёбы стояли.', attContinue: 'Продолжить', attStop: 'Прекратить', attPaused: 'Часы учёбы на паузе',
        attBored: 'Амелия, тебе скучно?', attBoredSub: 'Ответь честно. Из этого вопроса иногда выпадает звезда!', attBoredBit: 'Немножко', attBoredNo: 'Совсем нет', attBoredFun: 'Давай что-нибудь весёлое', attBonus: '⭐ Звезда за честный ответ! На шаг ближе к картине и истории', attThanks: 'Спасибо за честный ответ! Каждый верный ответ - звезда: назад к заданию',
        byeTitle: 'Прогресс сохранён', byeBody: 'Всё сохранено на этом iPad. Теперь можно закрыть приложение. До скорой встречи!', byeBack: 'Я здесь, продолжим', rework: (n: number) => `Работа над ошибками: ${n === 1 ? 'осталась' : 'осталось'} ${n}`, reworkSub: 'Ошибки из домашки и из приложения: сначала как правильно, потом новое задание того же вида', reworkRandom: 'Начать: все ошибки в случайном порядке', reworkChoose: 'Или выбери тему, которую только что разобрала, и исправь все её ошибки сразу, или открой тему и выбери, какую ошибку исправить первой.', reworkTopic: (n: number) => `Исправить все ${n}`, reworkTopicDone: 'Все ошибки этой темы исправлены! Выбери следующую.', reworkDone: 'Все ошибки исправлены! Отличная работа!', reworkRemember: 'Помнишь эту ошибку? Исправим её и пойдём дальше!', reworkKicker: (n: number) => `Работа над ошибками · ${n === 1 ? 'осталась' : 'осталось'} ${n}`, reworkGo: 'Решить новое задание такого вида', howToPlay: 'Как играть (знакомство с игрой)',
        tourNext: 'Дальше', tourBack: 'Назад', tourSkip: 'Пропустить', tourStart: 'Поехали!', tourGo: 'Понятно!',
        notepad: 'Блокнот', notepadOpen: 'Блокнот: рисуй и думай', notepadDone: 'Готово', notepadClear: 'Очистить', notepadUndo: 'Отменить', notepadEraser: 'Ластик', notepadMove: 'Двигать лист', notepadZoomIn: 'Увеличить', notepadZoomOut: 'Уменьшить', notepadZoomReset: 'Вернуть 100%', notepadHas: 'записей',
        intro: [
            { icon: '👋', title: 'Привет, Амелия! Я Лина', body: 'А это капибара Пип: каждый раз, когда ты её видишь, у неё новое увлечение. Вместе мы сделаем математику твоей суперсилой: деление, скорость и округление.' },
            { target: 'play', icon: '🚀', title: 'Играть', body: 'Нажимай сюда, чтобы решать задания. За каждый правильный ответ ты получаешь звёзды: 3 с первого раза, 2 с подсказкой.' },
            { icon: '💡', title: 'Ошибаться не страшно', body: 'Если ответ неверный, я покажу короткую историю с теорией и примерами, а потом мини-викторину из 3 вопросов. После этого ты попробуешь новое задание. Так растёт мозг!' },
            { target: 'home-painting', icon: '🎨', title: 'Твоя волшебная картина', body: 'Каждые 2 звезды раскрашивают кусочек этой картины. Когда она готова, ты сама выбираешь, какую раскрашивать дальше.' },
            { target: 'story', icon: '📖', title: 'Твоя книжка-история', body: 'Звёзды открывают главы истории про твою семью и поездку в Италию: новая глава каждые 30 звёзд.' },
            { target: 'progress', icon: '📊', title: 'Прогресс', body: 'Здесь видно, сколько минут ты сегодня училась и какие навыки уже сильные.' },
            { target: 'daily-test', icon: '📝', title: 'Каждый день: пробный тест', body: 'В конце каждого дня нажимай сюда и проходи пробный тест. Он как настоящий тест в пятницу. С каждым днём будет получаться лучше!' },
            { icon: '❤️', title: 'Мама и папа тебя любят', body: 'Выполни дневную цель верных ответов, делай маленькие перерывы и получай удовольствие. Часы показывают, сколько ты сегодня занималась. Готова?' },
        ] as CoachStep[],
        playTour: [
            { target: 'prompt', icon: '📖', title: 'Прочитай задание', body: 'Читай медленно, как историю. Что мы знаем и что нужно найти?' },
            { target: 'notepad-open', icon: '✏️', title: 'Твой блокнот', body: 'Рисуй и пиши здесь пальцем: разбей задачу на части, дели столбиком. Когда ответ готов, закрой блокнот. Для каждого нового задания - чистая страница.' },
            { target: 'answer-form', icon: '⌨️', title: 'Твой ответ', body: 'Напиши ответ здесь и нажми «Проверить».' },
            { target: 'hint', icon: '💡', title: 'Застряла?', body: 'Подсказка немного подтолкнёт. Всё равно получишь 2 звезды.' },
            { target: 'learn-first', icon: '📚', title: 'Сначала теория', body: 'Хочешь сначала разобраться? Прочитай теорию, пройди мини-викторину и возвращайся к этому заданию.' },
        ] as CoachStep[],
        padTour: [
            { target: 'notepad-pens', icon: '✏️', title: 'Три ручки', body: 'Пиши и рисуй пальцем, как в тетради. Выбери цвет: чёрный, синий или красный.' },
            { target: 'notepad-eraser', icon: '🧽', title: 'Ластик', body: 'Сотри кусочек и пиши дальше.' },
            { target: 'notepad-hand', icon: '✋', title: 'Двигай лист', body: 'Нажми на руку и тяни лист в любую сторону. Лист бесконечный, места хватит на любой столбик.' },
            { target: 'notepad-zooms', icon: '🔍', title: 'Зум', body: '− делает всё меньше, чтобы видеть всё решение. + делает крупнее для мелких цифр. Кнопка с процентами возвращает 100% и начало листа.' },
            { target: 'notepad-edit', icon: '↩️', title: 'Отменить и очистить', body: 'Стрелка убирает последнюю линию. Корзина очищает весь лист.' },
            { target: 'notepad-close', icon: '✅', title: 'Готово', body: 'Закрой блокнот и впиши ответ. Записи останутся, пока ты решаешь это задание.' },
        ] as CoachStep[],
        fillAll: 'Сначала заполни все окошки',
        nextQ: 'Следующий вопрос', finishQuiz: 'Закончить викторину', youAnswered: 'Ты ответила', testIn: (n: number) => n === 0 ? 'Тест сегодня! Ты готова!' : n === 1 ? 'Тест завтра!' : `До теста ${n} ${n < 5 ? 'дня' : 'дней'}`, testDate: 'Дата теста в школе', almost: '2 из 3 - почти идеально! Отлично учишься.', earned: 'звёзд заработано',
    },
};
type UIText = typeof UI.en;

// two stars paint one part of the magic picture
const STARS_PER_PART = 2;
// stars until the next locked story chapter opens (chapter i opens at i × STARS_PER_CHAPTER stars), null when all are open
const nextChapter = (stars: number): { n: number; in: number } | null => {
    const open = Math.min(CHAPTERS.length, 1 + Math.floor(stars / STARS_PER_CHAPTER));
    return open < CHAPTERS.length ? { n: open + 1, in: open * STARS_PER_CHAPTER - stars } : null;
};
const params = new URLSearchParams(location.search);
// checks only: ?idleMs=5000&tickMs=1000 make "are you here?" come after 5 s instead of 60 s
const IDLE_LIMIT = Number(params.get('idleMs')) || IDLE_MS;
const TICK_EVERY = Number(params.get('tickMs')) || TICK_MS;
const SELFTEST = params.has('selftest');
// the reading clock of a theory page is off in self tests, unless &readgate=1 checks the clock itself
const READ_GATE = !SELFTEST || params.has('readgate');
// checks only: &bored=1 makes every idle window the "are you bored?" one, with the extra star
const FORCE_BORED = SELFTEST && params.has('bored');
// self checks only: ?skill=mult-area makes every practice task that skill
const FORCED_SKILL = SELFTEST && params.get('skill') && ALL_SKILLS.includes(params.get('skill') as SkillId) ? (params.get('skill') as SkillId) : undefined;
const seed = Number(params.get('seed')) || (Date.now() % 2147483647);
// the day on the device clock (dayOf): after 8 pm in New York UTC is already tomorrow
const today = () => dayOf(new Date());
// Russian texts group thousands with a no-break space so a number never breaks across lines
const tr = (l: L10n, lang: Lang) => (lang === 'ru' ? l.ru.replace(/(\d) (?=\d{3}(?!\d))/g, '$1\u00a0') : l.en);

// ========================================
// SOUND
// ========================================
const Sound = {
    ctx: null as AudioContext | null,
    tone(freqs: number[], type: OscillatorType = 'sine', len = 0.12) {
        // automated self checks run in a hidden browser: never a sound there
        if (SELFTEST) return;
        try {
            this.ctx = this.ctx ?? new AudioContext();
            const ctx = this.ctx;
            freqs.forEach((f, i) => {
                const o = ctx.createOscillator(), g = ctx.createGain();
                o.type = type; o.connect(g); g.connect(ctx.destination);
                const t = ctx.currentTime + i * len;
                o.frequency.setValueAtTime(f, t);
                g.gain.setValueAtTime(0.18, t);
                g.gain.exponentialRampToValueAtTime(0.01, t + len * 1.8);
                o.start(t); o.stop(t + len * 2);
            });
        } catch { /* audio is optional */ }
    },
    good() { this.tone([523, 659, 784]); },
    bad() { this.tone([330, 262], 'triangle', 0.16); },
    win() { this.tone([523, 659, 784, 1047, 1319], 'sine', 0.1); },
};

// ========================================
// SMALL PIECES
// ========================================
const card = 'bg-white dark:bg-slate-800 p-5 md:p-7 rounded-3xl shadow-2xl w-full border border-slate-100 dark:border-slate-700';
const primary = 'bg-indigo-600 dark:bg-indigo-500 text-white rounded-2xl font-black shadow-lg shadow-indigo-500/20 active:scale-95 hover:opacity-90 transition-all disabled:opacity-40';
const secondary = 'bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-600 rounded-2xl font-black active:scale-95 hover:bg-slate-200 dark:hover:bg-slate-600 transition-all';

const Confetti: React.FC<{ on: boolean }> = ({ on }) => {
    if (!on) return null;
    const colors = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ef4444'];
    return (
        <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
            {Array.from({ length: 36 }, (_, i) => (
                <div key={i} className="absolute animate-confetti-fall" style={{ left: `${(i * 37) % 100}%`, top: `${(i * 13) % 30}%`, width: 9, height: 9, borderRadius: i % 2 ? '50%' : '2px', background: colors[i % colors.length], animationDelay: `${(i % 9) * 0.06}s` }} />
            ))}
        </div>
    );
};

// 75 -> 1:15, 3725 -> 1:02:05
const clockText = (sec: number) => {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = sec % 60;
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
};

// today's study time: the counted seconds plus the running part, ticking every second only while the clock runs;
// any pause shows ⏸ and the counted value, which never jumps forward
const LiveTimer: React.FC<{ base: number; att: Attention; learning: boolean }> = ({ base, att, learning }) => {
    const running = att.state === 'running';
    const [now, setNow] = useState(Date.now());
    useEffect(() => {
        if (!running) return;
        setNow(Date.now());
        const id = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(id);
    }, [running, att.from]);
    return <span data-testid="timer" data-running={String(running)} className={learning && !running ? 'opacity-60' : ''}>{learning && !running ? '⏸ ' : ''}{clockText(base + attention.liveSec(att, running ? now : att.from))}</span>;
};

// "Ameliia, are you here?" and "Welcome back": nothing else on the page can be touched while it is open,
// the buttons come in a new random order for every window and wait half a second, so a finger already on the screen
// does not answer by accident
const AttentionModal: React.FC<{ kind: 'idle' | 'resume' | 'bored'; order: string[]; t: UIText; onAnswer: (v: string) => void }> = ({ kind, order, t, onAnswer }) => {
    const [armed, setArmed] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    useEffect(() => { box.current?.focus(); const id = setTimeout(() => setArmed(true), 500); return () => clearTimeout(id); }, []);
    const label: Record<string, string> = { yes: t.attYes, no: t.attNo, dunno: t.attDunno, continue: t.attContinue, stop: t.attStop, 'bored-bit': t.attBoredBit, 'bored-no': t.attBoredNo, 'bored-fun': t.attBoredFun };
    // Tab stays inside the window
    const keys = (e: React.KeyboardEvent) => {
        if (e.key !== 'Tab') return;
        const buttons = Array.from(box.current?.querySelectorAll('button') ?? []);
        const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
        e.preventDefault();
        buttons[(i + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus();
    };
    return (
        <div className="fixed inset-0 z-[60] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4" data-testid="attention-overlay">
            <div ref={box} tabIndex={-1} onKeyDown={keys} role="dialog" aria-modal="true" aria-labelledby="attention-title" data-testid="attention-modal" data-kind={kind}
                className={`${card} max-w-md w-full text-center space-y-4 outline-none animate-bounce-in`}>
                <div className="flex justify-center"><Lina mood={kind === 'resume' ? 'happy' : 'think'} size={72} /></div>
                <h2 id="attention-title" className="text-2xl md:text-3xl font-black text-indigo-600 dark:text-indigo-400">{kind === 'idle' ? t.attHere : kind === 'bored' ? t.attBored : t.attBack}</h2>
                <p className="font-bold text-slate-600 dark:text-slate-300">{kind === 'idle' ? t.attHereSub : kind === 'bored' ? t.attBoredSub : t.attBackSub}</p>
                <div className={`grid gap-3 ${order.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
                    {order.map(v => (
                        <button key={v} data-testid="attention-btn" data-value={v} disabled={!armed} onClick={() => onAnswer(v)}
                            className="py-4 rounded-2xl font-black text-lg bg-indigo-600 text-white disabled:opacity-60 active:scale-[0.97]">{label[v]}</button>
                    ))}
                </div>
            </div>
        </div>
    );
};

const StatsBar: React.FC<{ g: GameState; t: UIText; pop: boolean; att: Attention; learning: boolean }> = ({ g, t, pop, att, learning }) => {
    const acc = g.answered ? Math.round((g.correct / g.answered) * 100) : 0;
    const goal = dailyGoal(g, today());
    const label = 'opacity-70 text-[9px] sm:text-[10px] md:text-xs uppercase font-extrabold tracking-wider';
    const value = 'text-base sm:text-xl md:text-2xl font-black whitespace-nowrap';
    return (
        <div className="grid grid-cols-5 gap-1 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-2xl p-3 md:p-4 text-center text-white shadow-xl mb-4 w-full" data-testid="statsbar">
            <div><div className={`${value} ${pop ? 'animate-counter-up' : ''}`} data-testid="stars">⭐ {g.stars}</div><div className={label}>{t.stars}</div></div>
            <div><div className={value}>🔥 {g.streak}</div><div className={label}>{t.streak}</div></div>
            <div><div className={value} data-testid="goal-bar">{goal.done >= goal.total ? '🏆' : '🎯'} {goal.done}/{goal.total}</div><div className={label}>{t.goalShort}</div></div>
            <div><div className={`${value} tabular-nums`}>⏱ <LiveTimer base={g.daily[today()] ?? 0} att={att} learning={learning} /></div><div className={label}>{t.today}</div></div>
            <div><div className={value}>✓ {acc}%</div><div className={label}>{t.accuracy}</div></div>
        </div>
    );
};

const Steps: React.FC<{ steps: L10n[]; lang: Lang }> = ({ steps, lang }) => (
    <ol className="space-y-1.5 text-base md:text-lg font-medium leading-relaxed">
        {steps.map((s, i) => <li key={i} className="whitespace-pre-line">{tr(s, lang)}</li>)}
    </ol>
);

// ========================================
// ANSWER INPUT
// ========================================
// A strategy worksheet (Area Model, Distributive Property, Partial Products, Standard Algorithm).
// Editable while she solves; with review it shows her numbers, green when right, red with the right number when wrong.
const FillSheet: React.FC<{ answer: FillAnswer; lang: Lang; values?: string[]; setValue?: (i: number, v: string) => void; review?: number[] }> = ({ answer, lang, values, setValue, review }) => {
    // marks by meaning (parts in any order, area boxes against her own top and left numbers)
    const marks = review ? fillMarks(answer, review) : [];
    // size: the column layout uses digit boxes ('digit') and small carry boxes ('carry')
    const blank = (i: number, size?: 'digit' | 'carry') => {
        if (review) {
            const ok = marks[i];
            return (
                <span key={`b${i}`} className={`inline-flex flex-col items-center ${size ? 'px-1 min-w-[1.75rem]' : 'px-2'} py-0.5 rounded-lg border-2 font-black ${size === 'carry' ? 'text-sm' : 'text-lg'} ${ok ? 'border-emerald-400 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200' : 'border-rose-400 bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200'}`} data-testid={`review-${i}`} data-ok={String(ok)}>
                    <span className={ok ? '' : 'line-through opacity-70'}>{review[i] === undefined || Number.isNaN(review[i]) ? '?' : size === 'carry' && review[i] === 0 ? '·' : fmt(review[i], lang)}</span>
                    {!ok && <span className="text-xs text-emerald-700 dark:text-emerald-300">{fmt(answer.values[i], lang)}</span>}
                </span>
            );
        }
        const input = (
            <input key={`b${i}`} data-testid={`blank-${i}`} inputMode="numeric" enterKeyHint="next" autoComplete="off" value={values?.[i] ?? ''} placeholder={size === 'carry' ? '' : '?'} maxLength={size ? 2 : undefined}
                onChange={e => {
                    const el = e.target, next = retype(values?.[i] ?? '', el.value);
                    if (next !== el.value) {
                        // our separator goes away under her cursor: the cursor stays after the digit she typed, not at the end
                        const at = el.value.slice(0, el.selectionStart ?? el.value.length).replace(/[,\s]/g, '').length;
                        el.value = next;
                        el.setSelectionRange(at, at);
                    }
                    setValue?.(i, next);
                }} aria-label={`blank ${i + 1}`}
                // a typed number gets its thousands separator: 1045 -> 1,045
                onBlur={e => setValue?.(i, tidyTyped(e.target.value, lang))}
                // Enter jumps to the next box in solving order (the order of the blanks); on the last box it checks the sheet
                onKeyDown={e => {
                    if (e.key !== 'Enter') return;
                    const next = e.currentTarget.closest('[data-testid=fill-sheet]')?.querySelector<HTMLInputElement>(`[data-testid="blank-${i + 1}"]`);
                    if (next) { e.preventDefault(); next.focus(); }
                }}
                className={size === 'digit' ? 'w-11 h-12 sm:w-12 sm:h-14 text-center text-2xl font-black rounded-lg border-[3px] border-indigo-400 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-4 focus:ring-indigo-500/20 font-mono'
                    : size === 'carry' ? 'w-8 h-8 text-center text-sm font-black rounded-md border-2 border-dashed border-rose-400 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 focus:outline-none focus:ring-2 focus:ring-rose-400/40 font-mono placeholder:text-rose-300'
                    : `${answer.layout === 'area' && answer.top.length > 3 ? 'w-[3.75rem] text-sm !px-0' : 'w-[4.5rem]'} sm:w-20 md:w-24 px-1 py-1.5 ${answer.layout === 'vertical' ? 'text-right pr-2' : 'text-center'} text-lg md:text-xl font-black rounded-xl border-[3px] border-indigo-400 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-4 focus:ring-indigo-500/20`} />
        );
        // a carry box looks small, but a finger hits the whole 44 px square around it
        return size === 'carry' ? <label key={`b${i}`} className="w-11 h-11 flex items-center justify-center cursor-text">{input}</label> : input;
    };
    // sheet texts carry English thousands commas (3,578); Russian shows 3 578
    const local = (s: string) => (lang === 'ru' ? s.replace(/(\d),(?=\d{3}(?!\d))/g, '$1\u00a0') : s);
    const echo = (i: number) => {
        const typed = readTyped(values?.[i] ?? '');
        const v = review ? review[i] : typed.kind === 'number' ? typed.value : NaN;
        const shown = v === undefined || Number.isNaN(v) ? '?' : fmt(v, lang);
        return <span className="inline-block min-w-[2.5rem] px-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-indigo-700 dark:text-indigo-300 text-center">{shown}</span>;
    };
    const part = (p: FillPart, k: number) => (typeof p === 'string' ? <span key={k} className="whitespace-pre">{local(p)}</span>
        : 't' in p ? <span key={k} className="text-sm md:text-base font-bold text-slate-500 dark:text-slate-400">{tr(p.t, lang)}</span>
            : 'echo' in p ? <React.Fragment key={k}>{echo(p.echo)}</React.Fragment> : blank(p.b));
    // a line breaks only before a lone " + " between parts, so "(3 × [ ])" and "+ [ ]" always stay together
    const chunks = (parts: FillPart[]) => parts.reduce<FillPart[][]>((acc, p) => {
        if ((p === ' + ' || p === '  →  ' || p === '  ') && acc[acc.length - 1].length) acc.push([p]); else acc[acc.length - 1].push(p);
        return acc;
    }, [[]]);
    if (answer.layout === 'area') {
        return (
            <div className="overflow-x-auto" data-testid="fill-sheet" data-layout="area">
                <table className="border-separate border-spacing-1.5 mx-auto font-black text-slate-800 dark:text-slate-100">
                    <thead><tr><th className="text-slate-400">×</th>{answer.top.map((p, k) => <th key={k} className="text-indigo-600 dark:text-indigo-400">{part(p, k)}</th>)}</tr></thead>
                    <tbody>
                        {answer.cells.map((row, r) => (
                            <tr key={r}>
                                <th className="text-indigo-600 dark:text-indigo-400 pr-1">{part(answer.left[r], r)}</th>
                                {row.map((b, c) => <td key={c} className={`${['bg-rose-100 dark:bg-rose-900/40', 'bg-amber-100 dark:bg-amber-900/40', 'bg-emerald-100 dark:bg-emerald-900/40', 'bg-sky-100 dark:bg-sky-900/40', 'bg-violet-100 dark:bg-violet-900/40'][(r * row.length + c) % 5]} rounded-xl ${answer.top.length > 3 ? 'p-1' : 'p-2'} sm:p-2 text-center`}>{blank(b)}</td>)}
                            </tr>
                        ))}
                    </tbody>
                </table>
                <div className="flex items-center justify-center gap-2 mt-2 font-black text-lg"><span>{lang === 'en' ? 'Total' : 'Итого'} =</span>{blank(answer.total)}</div>
            </div>
        );
    }
    if (answer.layout === 'column') {
        // the standard algorithm on paper: carries in small boxes over the digits, × and the multiplier under the ones, a line, the answer digits
        const top = String(answer.top);
        const width = Math.max(top.length, answer.digits.length) + 1;
        const at = (col: number) => ({ gridColumn: width - col });
        return (
            <div className="w-fit mx-auto" data-testid="fill-sheet" data-layout="column">
                <div className="grid grid-cols-[repeat(var(--cols),2.75rem)] sm:grid-cols-[repeat(var(--cols),3rem)] gap-x-1 gap-y-1 items-center justify-items-center font-mono font-black text-2xl md:text-3xl text-slate-800 dark:text-slate-100" style={{ '--cols': width } as React.CSSProperties}>
                    {answer.carries.map(c => <div key={`c${c.col}`} style={{ ...at(c.col), gridRow: 1 }}>{blank(c.b, 'carry')}</div>)}
                    {top.split('').reverse().map((d, col) => <div key={`t${col}`} style={{ ...at(col), gridRow: 2 }}>{d}</div>)}
                    <div style={{ gridColumn: 1, gridRow: 3 }} className="text-slate-500">×</div>
                    <div style={{ ...at(0), gridRow: 3 }}>{answer.by}</div>
                    <div style={{ gridColumn: `1 / span ${width}`, gridRow: 4 }} className="w-full border-b-4 border-slate-700 dark:border-slate-300" />
                    {answer.digits.map(d => <div key={`d${d.col}`} style={{ ...at(d.col), gridRow: 5 }}>{blank(d.b, 'digit')}</div>)}
                </div>
                {!review && <p className="text-xs font-bold text-slate-400 mt-2 text-center max-w-xs">{lang === 'en' ? 'Small pink boxes: the carries. Nothing to carry? Leave it empty.' : 'Маленькие розовые окошки - для переноса. Переносить нечего? Оставь пустым.'}</p>}
            </div>
        );
    }
    if (answer.layout === 'vertical') {
        // Partial Products: one column of numbers aligned on the right (ones under ones), the notes in a second column
        return (
            <div className="grid grid-cols-[auto_auto] gap-x-3 gap-y-2 items-center w-fit mx-auto font-black text-lg md:text-xl font-mono text-slate-800 dark:text-slate-100" data-testid="fill-sheet" data-layout="vertical">
                {answer.lines.map((l, k) => (
                    <React.Fragment key={k}>
                        <div className={`flex items-center justify-end gap-1 ${l.label ? 'border-t-[3px] border-slate-500 pt-2' : ''}`}>{l.parts.map(part)}</div>
                        <div className={`text-sm font-bold text-slate-400 font-sans ${l.label ? 'pt-2' : ''}`}>{l.note ? local(l.note) : l.label ? tr(l.label, lang) : ''}</div>
                    </React.Fragment>
                ))}
            </div>
        );
    }
    return (
        <div className="space-y-2 font-black text-lg md:text-xl text-slate-800 dark:text-slate-100" data-testid="fill-sheet" data-layout={answer.layout}>
            {answer.lines.map((l, k) => (
                <div key={k}>
                    {l.label && <div className="text-xs uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-1">{tr(l.label, lang)}</div>}
                    <div className="flex flex-wrap items-center gap-x-1 gap-y-2">
                        {chunks(l.parts).map((c, j) => <span key={j} className="inline-flex items-center gap-1 whitespace-nowrap">{c.map(part)}</span>)}
                        {l.note && <span className="ml-2 text-sm font-bold text-slate-400 font-sans">{local(l.note)}</span>}
                    </div>
                </div>
            ))}
        </div>
    );
};

const AnswerInput: React.FC<{ problem: Problem; lang: Lang; t: UIText; onSubmit: (g: Given) => void; label?: string }> = ({ problem, lang, t, onSubmit, label }) => {
    // notes belong to this task only: a new task remounts the input and starts a clean page
    const [strokes, setStrokes] = useState<Stroke[]>([]);
    const [view, setView] = useState<View>(START_VIEW);
    // open, then closing while the sheet slides away, then gone
    const [pad, setPad] = useState<'open' | 'closing' | null>(null);
    const closePad = React.useCallback(() => setPad(p => (p === 'open' ? 'closing' : p)), []);
    useEffect(() => { if (pad !== 'closing') return; const id = setTimeout(() => setPad(null), 220); return () => clearTimeout(id); }, [pad]);
    const padTour = React.useContext(PadTourContext);
    const [v, setV] = useState('');
    const [r, setR] = useState('');
    const [c, setC] = useState<number | null>(null);
    const [picked, setPicked] = useState<number[]>([]);
    const [blanks, setBlanks] = useState<string[]>(() => (problem.answer.kind === 'fill' ? problem.answer.values.map(() => '') : []));
    const [warn, setWarn] = useState<null | 'empty' | 'unclear'>(null);
    const nudge = (why: 'empty' | 'unclear') => { setWarn(why); setTimeout(() => setWarn(w => (w === why ? null : w)), why === 'unclear' ? 4000 : 1800); };
    const ref = useRef<HTMLInputElement>(null);
    // a new task remounts this input (key = task id), so a fast first tap is never wiped by a late reset
    useEffect(() => { const id = setTimeout(() => ref.current?.focus({ preventScroll: true }), 80); return () => clearTimeout(id); }, []);
    const a = problem.answer;
    const submit = (e?: React.FormEvent) => {
        e?.preventDefault();
        if (a.kind === 'choice') { if (c === null) { nudge('empty'); return; } onSubmit({ choice: c }); return; }
        if (a.kind === 'multi') { if (!picked.length) { nudge('empty'); return; } onSubmit({ choices: [...picked].sort((x, y) => x - y) }); return; }
        if (a.kind === 'word') { if (!v.trim()) { nudge('empty'); return; } onSubmit({ text: v.trim() }); return; }
        // a carry of 0 may stay empty, like on paper; a box that is not a whole number is asked again and costs no try
        const opt = a.kind === 'fill' && a.layout === 'column' ? a.optional : [];
        const typed = (a.kind === 'fill' ? blanks : a.kind === 'remainder' ? [v, r] : [v]).map(readTyped);
        if (typed.some((x, i) => x.kind === 'empty' && !opt.includes(i))) { nudge('empty'); return; }
        if (typed.some(x => x.kind === 'unclear')) { nudge('unclear'); return; }
        const ns = typed.map(x => (x.kind === 'number' ? x.value : 0));
        if (a.kind === 'fill') onSubmit({ blanks: ns });
        else if (a.kind === 'remainder') onSubmit({ q: ns[0], r: ns[1] });
        else onSubmit({ value: ns[0] });
    };
    const box = 'p-3 md:p-4 text-center border-[3px] border-indigo-500 rounded-2xl text-2xl md:text-3xl font-black bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-4 focus:ring-indigo-500/20 shadow-md';
    return (
        <form onSubmit={submit} data-testid="answer-form">
          {/* the answers step back while the pad is open; the pad itself stays outside this transform, or its fixed box
              would be clipped to the form */}
          <div className={`space-y-3 transition-all duration-300 ${pad === 'open' ? 'scale-[0.98] opacity-60' : ''}`}>
            {/* the notepad is for thinking before the answer, so its button sits above the answers, far from Check; a memory check has none */}
            {problem.skill !== 'mult-facts' && (
                <div className="flex justify-end">
                    <button type="button" data-testid="notepad-open" onClick={() => setPad('open')} className={`${secondary} min-h-11 px-4 py-2 text-sm`}>✏️ {t.notepadOpen}{strokes.length ? ` · ${strokes.length} ${t.notepadHas}` : ''}</button>
                </div>
            )}
            {warn && <div data-testid="answer-warn" className="text-center text-rose-500 font-bold animate-bounce-in">⚠️ {warn === 'unclear' ? t.wholeOnly : a.kind === 'choice' || a.kind === 'multi' ? t.pick : a.kind === 'fill' ? t.fillAll : t.empty}</div>}
            {a.kind === 'fill' ? (
                <FillSheet answer={a} lang={lang} values={blanks} setValue={(i, x) => setBlanks(bs => bs.map((y, k) => (k === i ? x : y)))} />
            ) : a.kind === 'word' ? (
                // the iPad keyboard must not fix her spelling: no autocorrect, no capital letters, no suggestions
                <div className="flex justify-center">
                    <input ref={ref} data-testid="answer-word" type="text" inputMode="text" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
                        value={v} onChange={e => setV(e.target.value)} placeholder="✍️" aria-label={t.wordLabel} className={`${box} w-full max-w-sm !text-xl md:!text-2xl`} />
                </div>
            ) : a.kind === 'multi' ? (
                <div className="grid gap-2" data-testid="multi">
                    <div className="text-sm font-black text-indigo-600 dark:text-indigo-300">☑️ {t.pickAll}</div>
                    {a.options.map((o, i) => {
                        const on = picked.includes(i);
                        return (
                            <button type="button" key={i} data-testid={`choice-${i}`} aria-pressed={on} onClick={() => setPicked(ps => (ps.includes(i) ? ps.filter(x => x !== i) : [...ps, i]))}
                                className={`text-left p-4 rounded-2xl border-2 font-bold text-base md:text-lg transition-all active:scale-[0.98] flex items-center ${on ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-900 dark:text-indigo-100' : 'border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-800 dark:text-slate-100'}`}>
                                <span className={`inline-flex shrink-0 w-7 h-7 rounded-md border-2 items-center justify-center text-sm mr-3 ${on ? 'bg-indigo-500 border-indigo-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-500'}`}>{on ? '✓' : ''}</span>{tr(o, lang)}
                            </button>
                        );
                    })}
                </div>
            ) : a.kind === 'choice' ? (
                <div className="grid gap-2">
                    {a.options.map((o, i) => (
                        <button type="button" key={i} data-testid={`choice-${i}`} onClick={() => setC(i)}
                            className={`text-left p-4 rounded-2xl border-2 font-bold text-base md:text-lg transition-all active:scale-[0.98] ${c === i ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-900 dark:text-indigo-100' : 'border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-800 dark:text-slate-100'}`}>
                            <span className="inline-flex w-7 h-7 rounded-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-500 items-center justify-center text-sm mr-2">{'ABCD'[i]}</span>{tr(o, lang)}
                        </button>
                    ))}
                </div>
            ) : (
                <div className="flex flex-wrap justify-center items-center gap-3">
                    <input ref={ref} data-testid="answer" inputMode="numeric" autoComplete="off" value={v} onChange={e => setV(e.target.value)} placeholder="?" aria-label={label ?? t.quotient} className={`${box} w-36 md:w-44`} />
                    {a.kind === 'remainder' && (<>
                        <span className="text-2xl font-black text-rose-500">{t.remainder}</span>
                        <input data-testid="remainder" inputMode="numeric" autoComplete="off" value={r} onChange={e => setR(e.target.value)} placeholder="?" aria-label={t.remainder} className={`${box} w-24 border-rose-400`} />
                    </>)}
                </div>
            )}
            {/* Check is the one primary action: narrower than the answers above it and set apart by a gap, so a tap meant
                for the last option or the notepad never lands on it (owner, 2026-10-29) */}
            <div className="flex justify-center pt-3">
                <button type="submit" data-testid="check" className={`${primary} min-w-48 px-10 py-4 text-xl`}>{t.check}</button>
            </div>
          </div>
            {pad && <Notepad strokes={strokes} setStrokes={setStrokes} view={view} setView={setView} prompt={tr(problem.prompt, lang)} onClose={closePad} closing={pad === 'closing'} tour={padTour} labels={{ done: t.notepadDone, clear: t.notepadClear, undo: t.notepadUndo, eraser: t.notepadEraser, title: t.notepad, move: t.notepadMove, zoomIn: t.notepadZoomIn, zoomOut: t.notepadZoomOut, zoomReset: t.notepadZoomReset }} />}
        </form>
    );
};

// ========================================
// THEORY PAGE (a page from a storybook)
// ========================================
const SectionView: React.FC<{ s: Section; lang: Lang }> = ({ s, lang }) => {
    const box = 'rounded-2xl p-4 md:p-5';
    if (s.kind === 'story') return <p className="text-lg md:text-xl leading-relaxed font-serif italic text-slate-700 dark:text-slate-200 bg-amber-50 dark:bg-amber-950/20 border-l-4 border-amber-400 rounded-r-2xl p-4">{tr(s.body, lang)}</p>;
    if (s.kind === 'life') return <div className={`${box} bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 font-bold`}>🌱 {tr(s.body, lang)}</div>;
    if (s.kind === 'prereq') return (
        <details className="rounded-2xl border-2 border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/30 p-3 md:p-4" data-testid="prereq">
            <summary className="font-black text-lg md:text-xl cursor-pointer text-indigo-700 dark:text-indigo-300">🧱 {tr(s.title, lang)}</summary>
            <div className="space-y-3 mt-3">{s.sections.map((x, i) => <SectionView key={i} s={x} lang={lang} />)}</div>
        </details>
    );
    if (s.kind === 'love') return <div className={`${box} bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200 font-black text-center`}>{tr(s.body, lang)}</div>;
    const tone = s.kind === 'warn' ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800' : s.kind === 'trick' ? 'bg-violet-50 dark:bg-violet-950/30 border-violet-200 dark:border-violet-800'
        : s.kind === 'example' ? 'bg-sky-50 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800' : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700';
    const icon = { idea: '💡', steps: '🪜', example: '✏️', warn: '⚠️', trick: '🧠' }[s.kind];
    return (
        <div className={`${box} border ${tone}`}>
            <h3 className="font-black text-lg md:text-xl mb-2 text-slate-800 dark:text-slate-100">{icon} {tr(s.title, lang)}</h3>
            {s.kind === 'example' && <p className="font-bold text-slate-700 dark:text-slate-200 mb-2 whitespace-pre-line">{tr(s.prompt, lang)}</p>}
            <ul className="space-y-1.5 text-base md:text-lg leading-relaxed text-slate-700 dark:text-slate-200">
                {s.body.map((b, i) => <li key={i} className="whitespace-pre-line">{tr(b, lang)}</li>)}
            </ul>
            {s.kind === 'example' && <VisualView visual={s.visual} lang={lang} />}
        </div>
    );
};

// labels: the rework page leads to a new task (not a quiz) and back home
// notice: said right above the quiz button when she pressed it before reading the page
const TheoryView: React.FC<{ theory: Theory; lang: Lang; t: UIText; onDone: () => void; onSkip?: () => void; labels?: { kicker: string; done: string; skip: string }; notice?: string }> = ({ theory, lang, t, onDone, onSkip, labels, notice }) => (
    <div className={`${card} space-y-4`} data-testid="theory">
        <div className="flex items-center gap-3">
            <Lina mood="happy" size={64} />
            <div>
                <div className="text-xs font-black uppercase tracking-wider text-indigo-500">{labels ? '🩹' : TOPIC_ICON[TOPIC_OF[theory.skill]]} {labels?.kicker ?? t.theoryFor}</div>
                <h2 className="text-2xl md:text-3xl font-black text-indigo-600 dark:text-indigo-400">{tr(theory.title, lang)}</h2>
            </div>
        </div>
        {onSkip && <button data-testid="theory-back-top" onClick={onSkip} className={`${secondary} w-full py-3`}>↩ {labels?.skip ?? t.skipTheory}</button>}
        {theory.sections.map((s, i) => <SectionView key={i} s={s} lang={lang} />)}
        {notice && <div data-testid="theory-not-read" className="p-4 rounded-2xl border-[3px] bg-amber-50 border-amber-400 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200 font-black animate-slide-up">📖 {notice}</div>}
        <button data-testid="theory-done" onClick={onDone} className={`${primary} w-full py-4 text-xl`}>{labels ? `✏️ ${labels.done}` : `📝 ${t.readDone}`}</button>
        {onSkip && <button onClick={onSkip} className={`${secondary} w-full py-3`}>{labels?.skip ?? t.skipTheory}</button>}
    </div>
);

// ========================================
// QUIZ
// ========================================
const QuizView: React.FC<{ items: Problem[]; lang: Lang; t: UIText; sound: boolean; onDone: (correct: number) => void }> = ({ items, lang, t, sound, onDone }) => {
    const [i, setI] = useState(0);
    const [results, setResults] = useState<boolean[]>([]);
    const [shown, setShown] = useState<boolean | null>(null);
    const [lastBlanks, setLastBlanks] = useState<number[] | undefined>();
    const p = items[i];
    const answer = (g: Given) => {
        const ok = sameAnswer(p.answer, g);
        setLastBlanks(g.blanks);
        if (sound) ok ? Sound.good() : Sound.bad();
        setShown(ok);
        setResults(r => [...r, ok]);
    };
    const next = () => {
        if (i + 1 >= items.length) { onDone(results.filter(Boolean).length); return; }
        setI(i + 1); setShown(null);
    };
    return (
        <div className={`${card} space-y-4`} data-testid="quiz" data-selftest-answer={SELFTEST ? JSON.stringify(p.answer) : undefined}>
            <div className="flex justify-between items-center">
                <h2 className="text-xl md:text-2xl font-black text-violet-600 dark:text-violet-400">📝 {t.quiz}</h2>
                <span className="text-sm font-black text-slate-400" data-testid="quiz-progress">{t.question} {i + 1} {t.of} {items.length}</span>
            </div>
            <div className="flex gap-1.5">{items.map((_, k) => <div key={k} className={`h-2 flex-1 rounded-full ${k < results.length ? (results[k] ? 'bg-emerald-400' : 'bg-rose-400') : k === i ? 'bg-violet-400' : 'bg-slate-200 dark:bg-slate-700'}`} />)}</div>
            <p className="text-lg md:text-xl font-bold text-slate-800 dark:text-slate-100 whitespace-pre-line leading-relaxed" data-testid="quiz-prompt">{tr(p.prompt, lang)}</p>
            {shown === null ? <AnswerInput key={p.id} problem={p} lang={lang} t={t} onSubmit={answer} /> : (
                <div className="space-y-3 animate-slide-up">
                    <div className={`p-4 rounded-2xl border-[3px] ${shown ? 'bg-emerald-50 border-emerald-400 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200' : 'bg-rose-50 border-rose-400 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200'}`} data-testid="quiz-feedback" data-ok={String(shown)}>
                        <div className="font-black text-lg mb-1">{shown ? `✅ ${t.correct}` : `💭 ${t.wrong}`}</div>
                        {p.answer.kind === 'fill' && lastBlanks && !shown && <div className="mb-3"><FillSheet answer={p.answer} lang={lang} review={lastBlanks} /></div>}
                        <Steps steps={[...p.steps, answerLine(p)]} lang={lang} />
                    </div>
                    <button data-testid="quiz-next" onClick={next} className={`${primary} w-full py-4 text-xl`}>{i + 1 < items.length ? `${t.nextQ} ▶` : `${t.finishQuiz} ✓`}</button>
                </div>
            )}
        </div>
    );
};

// ========================================
// APP
// ========================================
// side pages open over the flow (up) and close back into it (down); everything else is a step forward, home a step back
const SIDE_SCREENS: Screen[] = ['stats', 'story', 'gallery', 'settings', 'reworkList'];
type Screen = 'home' | 'play' | 'theory' | 'review' | 'reworkList' | 'quiz' | 'quizResult' | 'test' | 'testResult' | 'stats' | 'story' | 'gallery' | 'settings';
// opened, need, min, early: the reading clock of the page (the quiz opens after min seconds; need is a full read)
type Learn = { skill: SkillId; failed?: Problem; mode: 'failed' | 'first' | 'due'; theory: Theory; quiz: Problem[]; quizScore: number; opened: number; need: number; min: number; early: number };
// newPart: this right answer painted a new part of the picture: [picture, parts painted now]
type Attempt = { hint: boolean; wrong: boolean; afterLearn: boolean; start: number; result: null | { ok: boolean; stars: number; praise: L10n; given: string; blanks?: number[]; newPart?: [number, number]; why?: L10n } };
type TestRun = { problems: Problem[]; idx: number; given: Given[]; start: number; results?: boolean[] };

// the notepad lives deep inside every answer form; its first-opening tour comes from the game state
const PadTourContext = React.createContext<PadTour | undefined>(undefined);

export const App: React.FC = () => {
    // read on every start of the app, not once per page: after a crash the error screen starts the app again,
    // and it must begin from the latest saved progress, never write an older copy over it
    const [firstLocal] = useState(loadLocal);
    const [g, setG] = useState<GameState>(() => firstLocal?.state ?? newState());
    const [paintDone, setPaintDone] = useState<number | null>(null);
    const [screen, setScreen] = useState<Screen>('home');
    // the direction of a screen change: forward from the right, back from the left, a side page up and down
    // (kept until the next change, so a re-render of the same screen never cuts the motion short)
    const prevScreen = useRef<Screen>('home'), pageAnimRef = useRef('');
    if (screen !== prevScreen.current) pageAnimRef.current = SIDE_SCREENS.includes(screen) ? 'animate-page-up' : SIDE_SCREENS.includes(prevScreen.current) ? 'animate-page-down' : screen === 'home' ? 'animate-page-back' : 'animate-page-forward';
    const pageAnim = pageAnimRef.current;
    useEffect(() => { prevScreen.current = screen; }, [screen]);
    const [problem, setProblem] = useState<Problem | null>(null);
    const [attempt, setAttempt] = useState<Attempt>({ hint: false, wrong: false, afterLearn: false, start: Date.now(), result: null });
    const [learn, setLearn] = useState<Learn | null>(null);
    // a theory page or its quiz not finished yet: Play, the homework and the rework come back to it (owner, 2026-10-29:
    // "you cannot get past the theory without finishing the quiz, passed or failed")
    const [learnStage, setLearnStage] = useState<'theory' | 'quiz' | null>(null);
    // the mistake being reworked: its review page first, then new tasks of its kind until one is right
    const [rework, setRework] = useState<ReworkItem | null>(null);
    // how the rework list goes on: one topic only (skill) or all, at random or in order
    const [reworkPick, setReworkPick] = useState<ReworkPick>({ random: true });
    const [test, setTest] = useState<TestRun | null>(null);
    const [chapter, setChapter] = useState<number | null>(null);
    const [confetti, setConfetti] = useState(false);
    const [pop, setPop] = useState(false);
    const [banner, setBanner] = useState<L10n | null>(null);
    const rng = useRef(makeRng(seed)).current;
    const lang = g.lang;
    const t = UI[lang];
    const greeting = useMemo(() => [rng() < 0.5 ? LOVE[Math.floor(rng() * LOVE.length)] : WHY_MATH[Math.floor(rng() * WHY_MATH.length)]], [screen === 'home']);

    // persist and theme
    // two open copies of the game (two tabs, an old tab and a new link) share one progress: a copy that comes back
    // or sees another copy save takes the newer progress and never writes its older one over it (the "19 of 20" bug)
    const savedAt = useRef(0);
    const fromOther = useRef(false);
    useEffect(() => {
        if (fromOther.current) { fromOther.current = false; return; }
        savedAt.current = save(g);
    }, [g]);
    useEffect(() => {
        const pull = () => {
            const other = loadLocal();
            if (other && other.savedAt > savedAt.current) { fromOther.current = true; savedAt.current = other.savedAt; setG(other.state); }
        };
        const onStorage = (e: StorageEvent) => { if (e.key === STORAGE_KEY || e.key === OLD_KEY) pull(); };
        const onVisible = () => { if (document.visibilityState === 'visible') pull(); };
        window.addEventListener('storage', onStorage);
        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('pageshow', pull);
        return () => { window.removeEventListener('storage', onStorage); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('pageshow', pull); };
    }, []);
    // the IndexedDB copy wins when it is newer, for example after Safari cleared localStorage
    useEffect(() => {
        void askPersistent();
        void loadDb().then(db => { const best = newer(firstLocal, db); if (best && best !== firstLocal) setG(best.state); });
    }, []);
    useEffect(() => {
        // Auto follows the system setting live, no reload
        const mq = window.matchMedia(DARK_QUERY);
        const paint = () => document.documentElement.classList.toggle('dark', isDarkTheme(g.theme, mq.matches));
        paint();
        if (g.theme !== 'system') return;
        mq.addEventListener('change', paint);
        return () => mq.removeEventListener('change', paint);
    }, [g.theme]);
    useEffect(() => { document.title = lang === 'en' ? 'Math Quest with Lina' : 'Математический квест с Линой'; document.documentElement.lang = lang; }, [lang]);
    useEffect(() => { window.scrollTo({ top: 0 }); }, [screen, problem?.id]);
    useEffect(() => { if (!banner) return; const id = setTimeout(() => setBanner(null), 7000); return () => clearTimeout(id); }, [banner]);
    const go = (s: Screen) => { setBanner(null); setScreen(s); };

    // learning time: counts only while the page is visible, she is active and on a learning screen
    const currentTopic: Topic | null = screen === 'play' && problem ? problem.topic
        : screen === 'review' && rework ? TOPIC_OF[reworkSkill(rework)]
        : (screen === 'theory' || screen === 'quiz') && learn ? TOPIC_OF[learn.skill]
            : screen === 'test' && test ? test.problems[test.idx]?.topic ?? null : null;
    // the study clock (engine/attention.ts): the ref is the truth for event handlers, the state re-renders the screen
    const attRef = useRef<Attention>(attention.stopped(Date.now()));
    const [att, setAtt] = useState<Attention>(attRef.current);
    const topicRef = useRef<Topic | null>(null);
    const [attOrder, setAttOrder] = useState<string[]>([]);
    // the idle window is "are you here?" or, now and then, "are you bored?" (at most once in 15 minutes)
    const [attKind, setAttKind] = useState<'idle' | 'bored'>('idle');
    const boredAt = useRef(0);
    const [goodbye, setGoodbye] = useState(false);
    const applyAtt = (r: Step | Attention, topic = topicRef.current) => {
        const s: Step = 'addSec' in r ? r : { a: r, addSec: 0 };
        const was = attRef.current.state;
        attRef.current = s.a;
        setAtt(s.a);
        if (s.addSec > 0 && topic) setG(x => addTime(x, topic, s.addSec, today()));
        // every new window gets its own random order of buttons (Q3)
        if (s.a.state !== was && s.a.state === 'idle-check') {
            const now = Date.now(), bored = FORCE_BORED || boredAsk(rng(), boredAt.current, now);
            if (bored) boredAt.current = now;
            setAttKind(bored ? 'bored' : 'idle');
            setAttOrder(shuffleWith(bored ? ['bored-bit', 'bored-no', 'bored-fun'] : ['yes', 'no', 'dunno'], rng));
        }
        if (s.a.state !== was && s.a.state === 'resume-check') setAttOrder(shuffleWith(['continue', 'stop'], rng));
    };
    // a learning screen starts the clock, leaving it stops the clock, a topic change counts the time for the old topic first
    useEffect(() => {
        const prev = topicRef.current, now = Date.now();
        if (prev && currentTopic && prev !== currentTopic) applyAtt(attention.flush(attRef.current), prev);
        if (prev && !currentTopic) applyAtt(attention.leaveLearning(attRef.current, now), prev);
        if (!prev && currentTopic) applyAtt(attention.enterLearning(attRef.current, now));
        topicRef.current = currentTopic;
    }, [currentTopic]);
    useEffect(() => {
        const tick = setInterval(() => applyAtt(attention.tick(attRef.current, Date.now(), IDLE_LIMIT)), TICK_EVERY);
        // what counts as studying: touches, keys, the mouse wheel, finger moves, scrolling anywhere (capture: inner blocks too)
        const mark = () => { attRef.current = attention.activity(attRef.current, Date.now()); };
        let lastMove = 0;
        const move = () => { const now = Date.now(); if (now - lastMove >= 1000) { lastMove = now; mark(); } };
        const opts: AddEventListenerOptions = { capture: true, passive: true };
        const marks = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'], moves = ['pointermove', 'touchmove'];
        marks.forEach(e => document.addEventListener(e, mark, opts));
        moves.forEach(e => document.addEventListener(e, move, opts));
        // hidden: another tab, another app, a locked screen; blur and focus are not used (they fire on dialogs and the address bar)
        const hide = () => applyAtt(attention.hide(attRef.current));
        const show = () => { if (document.visibilityState === 'visible') applyAtt(attention.show(attRef.current, Date.now())); };
        const vis = () => (document.visibilityState === 'hidden' ? hide() : show());
        document.addEventListener('visibilitychange', vis);
        window.addEventListener('pagehide', hide);
        window.addEventListener('pageshow', show);
        document.addEventListener('freeze', hide);
        document.addEventListener('resume', show);
        return () => {
            clearInterval(tick);
            marks.forEach(e => document.removeEventListener(e, mark, opts));
            moves.forEach(e => document.removeEventListener(e, move, opts));
            document.removeEventListener('visibilitychange', vis);
            window.removeEventListener('pagehide', hide);
            window.removeEventListener('pageshow', show);
            document.removeEventListener('freeze', hide);
            document.removeEventListener('resume', show);
        };
    }, []);
    const attAnswer = (v: string) => {
        const now = Date.now();
        if (v === 'continue') { applyAtt(attention.resume(attRef.current, now)); return; }
        if (v === 'stop') { applyAtt(attention.stop(attRef.current, now)); return; }
        if (v.startsWith('bored-')) {
            // she answered, so she is here: the clock runs on; 2-3 times of 5 the honest answer earns a star
            applyAtt(attention.answer(attRef.current, 'yes', now));
            const bonus = FORCE_BORED ? 1 : boredBonus(rng());
            if (bonus) { setG(x => paint({ ...x, stars: x.stars + bonus }, bonus)); setBanner({ en: UI.en.attBonus, ru: UI.ru.attBonus }); if (g.sound) Sound.good(); }
            else setBanner({ en: UI.en.attThanks, ru: UI.ru.attThanks });
            return;
        }
        applyAtt(attention.answer(attRef.current, v as 'yes' | 'no' | 'dunno', now));
        if (v === 'yes') return;
        // No / I don't know: someone else is at the iPad. Save everything now, then close the tab;
        // a browser that does not let a page close its tab gets a goodbye screen instead (Q2)
        setGoodbye(true);
        void saveNow(g).then(() => { try { window.close(); } catch { /* not allowed */ } });
    };

    // the stars also paint the magic picture
    const parts = (i: number) => PAINTINGS[i].regions.length;
    const paint = (s: GameState, stars: number): GameState => {
        const { state, finished } = addPaintStars(s, stars, parts, STARS_PER_PART);
        if (finished !== null) { setPaintDone(finished); celebrate(); }
        return state;
    };
    const celebrate = () => { setConfetti(true); if (g.sound) Sound.win(); setTimeout(() => setConfetti(false), 2200); };

    const openTheory = (skill: SkillId, mode: Learn['mode'], failed?: Problem) => {
        const theory = buildTheory(skill, rng, failed);
        const need = readSeconds(theory, lang);
        setLearn({ skill, failed, mode, theory, quiz: [], quizScore: 0, opened: Date.now(), need, min: READ_GATE ? minReadSec(need, g.skills[skill].theoryReads + 1, rng()) : 0, early: 0 });
        setLearnStage('theory');
        setG(s => applyTheoryRead(s, skill));
        setScreen('theory');
    };

    const startProblem = (p: Problem, afterLearn = false) => {
        setProblem(p);
        setAttempt({ hint: false, wrong: false, afterLearn, start: Date.now(), result: null });
        setScreen('play');
    };

    // test prep: only the kinds of tasks of the homework for the test, first the ones she has not covered today;
    // a topic she has never read starts with its theory, like a lesson
    // rework: the mistakes of the homework and of the app, one by one: review, then new tasks of that kind until one is right
    type Mode = 'free' | 'prep' | 'rework';
    const [focus, setFocus] = useState<Mode>('free');
    // a mistake mixed into Play or test prep: one round of it (review, task), then back to that mode
    const [reworkBack, setReworkBack] = useState<Mode | null>(null);
    const reworkTask = (item: ReworkItem) => {
        const kind = item.from === 'homework' ? item.m.kind : kindOf(item.e.problem);
        const p = nextProblem(g, rng, reworkSkill(item), { kind, day: today() });
        // failed last time: the theory and its quiz come before the task here too
        if (g.skills[p.skill].needsTheory) { setProblem(p); setAttempt({ hint: false, wrong: false, afterLearn: true, start: Date.now(), result: null }); setBanner({ en: UI.en.reviewFirst, ru: UI.ru.reviewFirst }); openTheory(p.skill, 'due'); return; }
        startProblem(p);
    };
    // an open theory or quiz comes first, whatever button she presses
    const backToLearn = () => {
        if (!learn || !learnStage) return false;
        setScreen(learnStage);
        return true;
    };
    const openRework = (pick: ReworkPick = reworkPick) => {
        const queue = reworkQueue(g.homeworkFixed, g.mistakeLog);
        if (!queue.length) { setRework(null); setFocus('free'); setScreen('home'); setBanner({ en: UI.en.reworkDone, ru: UI.ru.reworkDone }); return; }
        const next = reworkNext(queue, pick, rng());
        // the chosen topic is fixed: back to the list to choose again
        if (!next) { setRework(null); setReworkPick({ random: true }); setScreen('reworkList'); setBanner({ en: UI.en.reworkTopicDone, ru: UI.ru.reworkTopicDone }); return; }
        setRework(next);
        setScreen('review');
    };
    // from the list: a whole topic, one mistake first (then the rest at random), or all at random
    const startRework = (pick: ReworkPick, first?: ReworkItem) => {
        setBanner(null); setReworkBack(null); setFocus('rework'); setReworkPick(pick);
        if (first) { setRework(first); setScreen('review'); return; }
        openRework(pick);
    };
    const nextTask = (f: Mode) => {
        if (f === 'rework' && reworkBack) {
            const back = reworkBack;
            setReworkBack(null); setRework(null); setFocus(back);
            nextTask(back);
            return;
        }
        if (f !== 'rework' && !FORCED_SKILL) {
            // now and then an old mistake comes back by itself, more often when more of them are waiting
            const queue = reworkQueue(g.homeworkFixed, g.mistakeLog);
            if (queue.length && reworkDue(g, queue.length)) {
                setReworkBack(f); setFocus('rework'); setRework(queue[0]);
                setG(s => startedRework(s));
                setBanner({ en: UI.en.reworkRemember, ru: UI.ru.reworkRemember });
                setScreen('review');
                return;
            }
        }
        if (f === 'rework') {
            // the same mistake until a right answer fixes it, then the next one
            const still = rework && reworkQueue(g.homeworkFixed, g.mistakeLog).some(r => reworkId(r) === reworkId(rework));
            if (rework && still) { reworkTask(rework); return; }
            openRework();
            return;
        }
        const open = prepPicks(g, today());
        const [skill, kind] = f === 'prep' ? open[Math.floor(rng() * open.length)] : [undefined, undefined];
        // every few tasks a multiplication fact from memory, in Play and in the homework alike
        const p = !FORCED_SKILL && factDue(g) ? nextFact(g, rng) : nextProblem(g, rng, FORCED_SKILL ?? skill, { kind: FORCED_SKILL ? undefined : kind, day: today() });
        const st = g.skills[p.skill];
        if (st.needsTheory || (f === 'prep' && st.theoryReads === 0 && p.skill !== 'mult-facts')) { setProblem(p); setAttempt({ hint: false, wrong: false, afterLearn: true, start: Date.now(), result: null }); if (st.needsTheory) setBanner({ en: UI.en.reviewFirst, ru: UI.ru.reviewFirst }); openTheory(p.skill, 'due'); return; }
        startProblem(p);
    };
    const play = () => {
        if (backToLearn()) return;
        if (problem && !attempt.result && focus === 'free') { setScreen('play'); return; }
        setFocus('free');
        nextTask('free');
    };
    const playHomework = () => { if (backToLearn()) return; setFocus('prep'); nextTask('prep'); };
    const playRework = () => {
        if (backToLearn()) return;
        setReworkBack(null); setRework(null);
        if (!reworkQueue(g.homeworkFixed, g.mistakeLog).length) { setFocus('free'); setBanner({ en: UI.en.reworkDone, ru: UI.ru.reworkDone }); setScreen('home'); return; }
        setScreen('reworkList');
    };

    const submit = (given: Given) => {
        if (!problem) return;
        const ok = sameAnswer(problem.answer, given);
        const from: HistoryFrom = focus === 'free' ? 'play' : focus === 'prep' ? 'homework' : 'rework';
        const why = ok ? undefined : safeDiagnose(problem, given) ?? undefined;
        const { state, stars } = applyAnswer(g, problem, ok, { firstTry: !attempt.afterLearn, hint: attempt.hint, sec: (Date.now() - attempt.start) / 1000, day: today(), given: givenL10n(problem, given), from, why });
        let next = paint(state, stars);
        // every wrong answer goes to the rework list; a right answer while reworking fixes that mistake
        if (!ok && focus !== 'rework') next = logMistake(next, problem, givenText(problem, given, lang), Date.now(), given);
        if (focus === 'rework' && rework && reworkSkill(rework) === problem.skill) next = ok ? fixRework(next, rework) : missedRework(next, rework);
        setG(next);
        // a part painted by this answer shows up right here, so every right answer feels like a brush stroke
        const before = Math.floor(g.painting.filled / STARS_PER_PART), after = Math.floor(next.painting.filled / STARS_PER_PART);
        const newPart: [number, number] | undefined = ok && !g.painting.choosing && next.painting.index === g.painting.index && after > before ? [g.painting.index, after] : undefined;
        if (g.sound) ok ? Sound.good() : Sound.bad();
        if (ok) { setPop(true); setTimeout(() => setPop(false), 500); if (state.streak > 0 && state.streak % 5 === 0) celebrate(); }
        setAttempt(a => ({ ...a, wrong: !ok, result: { ok, stars, given: givenText(problem, given, lang), blanks: given.blanks, newPart, why, praise: ok ? (state.streak % 5 === 0 ? LOVE[Math.floor(rng() * LOVE.length)] : PRAISE[Math.floor(rng() * PRAISE.length)]) : ENCOURAGE[Math.floor(rng() * ENCOURAGE.length)] } }));
    };

    const theoryDone = () => {
        if (!learn) return;
        // pressed too early: she has not read it yet (the time asked is random, so she cannot learn it)
        const sec = Math.round((Date.now() - learn.opened) / 1000);
        if (sec < learn.min) { setLearn({ ...learn, early: learn.early + 1 }); return; }
        const quiz = buildQuiz(learn.skill, rng, new Set(g.recent));
        setG(s => logTheoryRead(s, { t: learn.opened, skill: learn.skill, mode: learn.mode, sec, need: learn.need, min: learn.min, early: learn.early }));
        setLearn({ ...learn, quiz });
        setLearnStage('quiz');
        setScreen('quiz');
    };

    const quizDone = (correct: number) => {
        if (!learn) return;
        const passed = correct >= QUIZ_PASS;
        setG(s => logQuizResult(applyQuiz(s, learn.skill, passed, learn.quiz.map(q => q.id)), learn.skill, correct, learn.quiz.length, passed));
        setLearn({ ...learn, quizScore: correct });
        setLearnStage(null);
        if (passed && g.sound) Sound.win();
        setScreen('quizResult');
    };

    const afterQuiz = () => {
        if (!learn) return;
        if (learn.quizScore < QUIZ_PASS) { openTheory(learn.skill, learn.mode, learn.failed); return; }
        // read first: back to the same task; after a mistake: a brand-new task of the same skill
        if (learn.mode === 'first' && problem && !attempt.result) { setScreen('play'); return; }
        if (learn.mode === 'due' && problem && !attempt.result) { setScreen('play'); return; }
        if (focus === 'rework' && rework) { reworkTask(rework); return; }
        startProblem(nextProblem(g, rng, learn.skill, { day: today() }), true);
    };

    const startTest = () => { setTest({ problems: buildTest(g, rng, today()), idx: 0, given: [], start: Date.now() }); go('test'); };
    const testAnswer = (given: Given) => {
        if (!test) return;
        const all = [...test.given, given];
        if (test.idx + 1 < test.problems.length) { setTest({ ...test, given: all, idx: test.idx + 1 }); return; }
        const results = test.problems.map((p, i) => sameAnswer(p.answer, all[i]));
        const sec = (Date.now() - test.start) / 1000;
        let next = paint(applyTest(g, test.problems, results, sec, today(), test.problems.map((p, i) => givenL10n(p, all[i]))), results.filter(Boolean).length);
        test.problems.forEach((p, i) => { if (!results[i]) next = logMistake(next, p, givenText(p, all[i], lang), Date.now(), all[i]); });
        setG(next);
        setTest({ ...test, given: all, results });
        if (results.every(Boolean)) celebrate();
        setScreen('testResult');
    };

    // self-check hooks: the browser checks read the current right answer
    useEffect(() => {
        if (!SELFTEST) return;
        (window as unknown as { __mq: unknown }).__mq = { screen, problem, learn, test, state: g, seed };
    });

    const setLang = (l: Lang) => setG(s => ({ ...s, lang: l }));
    const chaptersOpen = Math.min(CHAPTERS.length, 1 + Math.floor(g.stars / STARS_PER_CHAPTER));

    const padTour: PadTour | undefined = g.padTourSeen ? undefined
        : { steps: t.padTour, labels: { next: t.tourNext, back: t.tourBack, skip: t.tourSkip, start: t.tourGo }, onDone: () => setG(s => ({ ...s, padTourSeen: true })) };

    return (
        <PadTourContext.Provider value={padTour}>
        <div className="min-h-screen w-full px-4 py-3 md:p-6 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 transition-colors flex flex-col items-center overflow-x-hidden">
            <Confetti on={confetti} />
            {!g.introSeen && screen === 'home' && <Coach key={`intro-${lang}`} testId="intro" steps={t.intro} labels={{ next: t.tourNext, back: t.tourBack, skip: t.tourSkip, start: t.tourStart }} onDone={() => setG(s => ({ ...s, introSeen: true }))}
                extra={<button onClick={() => setLang(lang === 'en' ? 'ru' : 'en')} className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-600 text-xs font-black">{lang === 'en' ? 'RU' : 'EN'}</button>} />}
            {g.introSeen && !g.playTourSeen && screen === 'play' && problem && !attempt.result && <Coach testId="playtour" steps={t.playTour} labels={{ next: t.tourNext, back: t.tourBack, skip: t.tourSkip, start: t.tourGo }} onDone={() => setG(s => ({ ...s, playTourSeen: true }))} />}
            {!goodbye && att.state === 'idle-check' && <AttentionModal key={`idle-${attOrder.join()}`} kind={attKind} order={attOrder} t={t} onAnswer={attAnswer} />}
            {!goodbye && att.state === 'resume-check' && <AttentionModal key={`resume-${attOrder.join()}`} kind="resume" order={attOrder} t={t} onAnswer={attAnswer} />}
            {goodbye && (
                <div className="fixed inset-0 z-[60] bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4" data-testid="goodbye">
                    <div className={`${card} max-w-md w-full text-center space-y-4`}>
                        <div className="flex justify-center gap-2"><Lina mood="happy" size={72} /><Pip size={48} /></div>
                        <h2 className="text-2xl font-black text-indigo-600 dark:text-indigo-400">💾 {t.byeTitle}</h2>
                        <p className="font-bold text-slate-600 dark:text-slate-300">{t.byeBody}</p>
                        <button data-testid="goodbye-back" onClick={() => { setGoodbye(false); applyAtt(attention.resume(attRef.current, Date.now())); }} className={`${primary} w-full py-4 text-xl`}>{t.byeBack}</button>
                    </div>
                </div>
            )}
            {g.introSeen && !(screen === 'play' && !g.playTourSeen) && g.painting.choosing && <PaintingChoice g={g} t={t} lang={lang} justDone={paintDone} onChoose={i => { setG(s => chooseNextPainting(s, i, parts, STARS_PER_PART)); setPaintDone(null); }} />}
            <div className="w-full max-w-md md:max-w-2xl lg:max-w-3xl flex flex-col">
                <header className="flex justify-between items-center py-3 mb-1 gap-2">
                    <button onClick={() => go('home')} className="flex items-center gap-2 text-left min-w-0 min-h-11" data-testid="nav-home">
                        <Pip size={40} className="shrink-0" />
                        {/* the Russian title is long: on a phone it wraps onto two lines instead of sliding under the buttons;
                            below 375 px even the single word «Математический» is wider than the room left, so the title gets
                            smaller there and may hyphenate (the page lang is ru then, so the browser knows where to break) */}
                        <div className="min-w-0">
                            <h1 className="text-[15px] max-[375px]:text-[13px] max-[375px]:hyphens-auto sm:text-xl md:text-3xl font-black text-indigo-600 dark:text-indigo-400 tracking-wide leading-tight sm:leading-none">{t.title}</h1>
                            <p className="text-[10px] md:text-xs text-slate-400 font-bold italic">{t.subtitle}</p>
                        </div>
                    </button>
                    <div className="flex gap-1.5 sm:gap-2 shrink-0">
                        <button data-testid="lang" onClick={() => setLang(lang === 'en' ? 'ru' : 'en')} className="min-w-11 min-h-11 px-2.5 sm:px-3 py-2 bg-white dark:bg-slate-800 shadow-md rounded-xl border border-slate-200 dark:border-slate-700 text-xs md:text-sm font-black">{lang === 'en' ? 'RU' : 'EN'}</button>
                        <button data-testid="nav-stats" onClick={() => go('stats')} className="min-w-11 min-h-11 px-2.5 sm:px-3 py-2 bg-white dark:bg-slate-800 shadow-md rounded-xl border border-slate-200 dark:border-slate-700 text-xs md:text-sm font-black">📊</button>
                        <button data-testid="nav-settings" onClick={() => go('settings')} className="min-w-11 min-h-11 px-2.5 sm:px-3 py-2 bg-white dark:bg-slate-800 shadow-md rounded-xl border border-slate-200 dark:border-slate-700 text-xs md:text-sm font-black">⚙️</button>
                    </div>
                </header>
                <StatsBar g={g} t={t} pop={pop} att={att} learning={!!currentTopic} />
                {currentTopic && att.state === 'stopped' && !goodbye && (
                    <button data-testid="timer-resume" onClick={() => applyAtt(attention.resume(attRef.current, Date.now()))}
                        className="mb-3 w-full rounded-2xl border-2 border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 py-2 font-black text-indigo-700 dark:text-indigo-200">⏸ {t.attPaused} · ▶ {t.attContinue}</button>
                )}
                {banner && <div className="mb-3 animate-bounce-in" onClick={() => setBanner(null)}><Guide mood="cheer">{tr(banner, lang)}</Guide></div>}
                <main className="w-full pb-8">
                  <div key={screen} className={pageAnim} data-testid="page" data-anim={pageAnim}>
                    {screen === 'home' && <Home g={g} t={t} lang={lang} greeting={greeting[0]} chaptersOpen={chaptersOpen} onPlay={play} onHomework={playHomework} onRework={playRework} onTest={startTest} onStory={() => { setChapter(null); go('story'); }} onGallery={() => go('gallery')} onStats={() => go('stats')} />}
                    {screen === 'play' && problem && (
                        <PlayView problem={problem} attempt={attempt} lang={lang} t={t} nextChapter={nextChapter(g.stars)} partIn={g.painting.choosing ? 0 : (STARS_PER_PART - (g.painting.filled % STARS_PER_PART)) % STARS_PER_PART}
                            onSubmit={submit}
                            hintOpen={hintOpen(g)} onHint={() => { if (hintOpen(g)) setAttempt(a => ({ ...a, hint: true })); }}
                            onLearnFirst={() => openTheory(problem.skill, 'first')}
                            onLearn={() => { setBanner(null); openTheory(problem.skill, 'failed', problem); }}
                            onNext={() => { setBanner(null); nextTask(focus); }} />
                    )}
                    {screen === 'reworkList' && <ReworkList queue={reworkQueue(g.homeworkFixed, g.mistakeLog)} lang={lang} t={t} onStart={startRework} />}
                    {screen === 'review' && rework && <TheoryView theory={reworkTheory(rework)} lang={lang} t={t} labels={{ kicker: t.reworkKicker(reworkQueue(g.homeworkFixed, g.mistakeLog).length), done: t.reworkGo, skip: t.home }} onDone={() => { setBanner(null); reworkTask(rework); }} onSkip={() => { setReworkBack(null); setFocus('free'); go('home'); }} />}
                    {screen === 'theory' && learn && <TheoryView key={learn.opened} theory={learn.theory} lang={lang} t={t} notice={learn.early ? t.notRead : undefined} onDone={() => { setBanner(null); theoryDone(); }} />}
                    {screen === 'quiz' && learn && <QuizView key={learn.quiz.map(q => q.id).join()} items={learn.quiz} lang={lang} t={t} sound={g.sound} onDone={quizDone} />}
                    {screen === 'quizResult' && learn && (
                        <div className={`${card} space-y-4 text-center animate-bounce-in`} data-testid="quiz-result" data-passed={String(learn.quizScore >= QUIZ_PASS)}>
                            <Lina mood={learn.quizScore >= QUIZ_PASS ? 'cheer' : 'care'} size={110} className="mx-auto" />
                            <h2 className="text-3xl font-black text-indigo-600 dark:text-indigo-400">{learn.quizScore >= QUIZ_PASS ? `🎉 ${t.quizPassed}` : t.quizFailed}</h2>
                            <p className="text-xl font-black">{learn.quizScore} / {learn.quiz.length}</p>
                            <p className="font-bold text-rose-500">{learn.quizScore === learn.quiz.length ? tr(PRAISE[learn.quizScore % PRAISE.length], lang) : learn.quizScore >= QUIZ_PASS ? t.almost : tr(KIND[learn.quizScore % KIND.length], lang)}</p>
                            <button data-testid="quiz-continue" onClick={afterQuiz} className={`${primary} w-full py-4 text-xl`}>
                                {learn.quizScore < QUIZ_PASS ? `📖 ${t.readAgain}` : (learn.mode !== 'failed' && problem && !attempt.result) ? `▶ ${t.backToTask}` : `▶ ${t.tryNew}`}
                            </button>
                        </div>
                    )}
                    {screen === 'test' && test && <TestView run={test} lang={lang} t={t} onAnswer={testAnswer} />}
                    {screen === 'testResult' && test?.results && <TestResult run={test} lang={lang} t={t} onPractice={playRework} onHome={() => go('home')} />}
                    {screen === 'stats' && <StatsView g={g} t={t} lang={lang} />}
                    {screen === 'story' && <StoryView open={chaptersOpen} chapter={chapter} setChapter={i => { setChapter(i); if (i !== null && !g.chaptersRead.includes(i)) setG(s => ({ ...s, chaptersRead: [...s.chaptersRead, i] })); }} lang={lang} t={t} stars={g.stars} />}
                    {screen === 'gallery' && <GalleryView g={g} t={t} lang={lang} />}
                    {screen === 'settings' && <SettingsView g={g} setG={setG} t={t} />}
                  </div>
                </main>
            </div>
        </div>
        </PadTourContext.Provider>
    );
};

// ========================================
// SCREENS
// ========================================
// Fix my mistakes: all of them at random, one topic at once, or one mistake first (owner, 2026-10-29)
const ReworkList: React.FC<{ queue: ReworkItem[]; lang: Lang; t: UIText; onStart: (pick: ReworkPick, first?: ReworkItem) => void }> = ({ queue, lang, t, onStart }) => {
    const [open, setOpen] = useState<SkillId | null>(null);
    const label = (r: ReworkItem) => (r.from === 'homework' ? `${tr(r.m.where, lang)}: ${tr(r.m.task, lang)}` : tr(r.e.problem.prompt, lang));
    return (
        <div className={`${card} space-y-3`} data-testid="rework-list">
            <h2 className="text-2xl font-black text-indigo-600 dark:text-indigo-400">🩹 {t.rework(queue.length)}</h2>
            <button data-testid="rework-random" onClick={() => onStart({ random: true })} className={`${primary} w-full py-4 text-lg`}>🎲 {t.reworkRandom}</button>
            <p className="text-sm font-bold text-slate-400">{t.reworkChoose}</p>
            {reworkGroups(queue).map(gr => (
                <div key={gr.skill} className="border-t border-slate-100 dark:border-slate-700 pt-2" data-testid="rework-group" data-skill={gr.skill}>
                    <div className="flex items-center gap-2">
                        <button onClick={() => setOpen(o => (o === gr.skill ? null : gr.skill))} className="flex-1 min-h-11 text-left font-black">
                            <span className="text-slate-400 text-xs mr-1">{open === gr.skill ? '▾' : '▸'}</span>{TOPIC_ICON[TOPIC_OF[gr.skill]]} {tr(SKILL_NAME[gr.skill], lang)} <span className="text-rose-600 dark:text-rose-400">· {gr.items.length}</span>
                        </button>
                        <button data-testid="rework-topic" onClick={() => onStart({ skill: gr.skill, random: false })} className={`${secondary} min-h-11 px-3 text-sm whitespace-nowrap`}>{t.reworkTopic(gr.items.length)}</button>
                    </div>
                    {open === gr.skill && <div className="mt-1 space-y-1">
                        {gr.items.map(r => (
                            <button key={reworkId(r)} data-testid="rework-item" onClick={() => onStart({ random: true }, r)} className="w-full min-h-11 text-left text-sm font-medium p-2 rounded-xl bg-slate-50 dark:bg-slate-700/50 active:scale-[0.99]">
                                <span className="line-clamp-2 whitespace-pre-line">{label(r)}</span>
                                {r.from === 'app' && (r.e.times ?? 1) > 1 && <span className="text-xs font-black text-rose-600 dark:text-rose-400">✗ {r.e.times}</span>}
                            </button>
                        ))}
                    </div>}
                </div>
            ))}
        </div>
    );
};

const Home: React.FC<{ g: GameState; t: UIText; lang: Lang; greeting: L10n; chaptersOpen: number; onPlay: () => void; onHomework: () => void; onRework: () => void; onTest: () => void; onStory: () => void; onGallery: () => void; onStats: () => void }> = ({ g, t, lang, greeting, chaptersOpen, onPlay, onHomework, onRework, onTest, onStory, onGallery, onStats }) => {
    const toRework = reworkQueue(g.homeworkFixed, g.mistakeLog).length;
    const mins = Math.floor((g.daily[today()] ?? 0) / 60);
    const todayItems = itemsOf(g, today(), 'today'), todayRight = todayItems.filter(h => h.ok).length, todayWrong = todayItems.length - todayRight;
    // the daily goal is right answers: while a homework is current, every kind of task of it
    const goal = dailyGoal(g, today());
    const hw = currentHomework(g, today());
    const done = goal.done >= goal.total;
    const p = PAINTINGS[g.painting.index];
    return (
        <div className="space-y-4" data-testid="home">
            <Guide mood="happy" pip>{lang === 'en' ? 'Hi Ameliia! ' : 'Привет, Амелия! '}{tr(greeting, lang)}</Guide>
            {(() => { const days = Math.round((Date.parse(g.testDate) - Date.parse(today())) / 86_400_000); return days >= 0 ? <div className="text-center font-black text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl py-2" data-testid="countdown">📅 {t.testIn(days)}</div> : null; })()}
            <button data-testid="play" onClick={onPlay} className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-3xl p-5 md:p-6 shadow-2xl shadow-indigo-500/30 active:scale-[0.98] transition-all text-left flex items-center gap-4">
                <span className="text-5xl">🚀</span>
                <span><span className="block text-3xl font-black">{t.play}</span><span className="block font-bold opacity-80">{t.playSub}</span></span>
            </button>
            <button data-testid="homework" onClick={onHomework} className="w-full rounded-3xl p-4 text-left flex items-center gap-3 bg-sky-100 dark:bg-sky-950/40 border-2 border-sky-300 dark:border-sky-700 active:scale-[0.98]"><span className="text-3xl">📚</span><span><span className="block font-black text-sky-800 dark:text-sky-200">{tr(hw.title, lang)}</span><span className="block text-xs font-bold text-sky-700/70 dark:text-sky-300/70">{tr(hw.sub, lang)}</span></span></button>
            {toRework > 0 && <button data-testid="rework" data-count={toRework} onClick={onRework} className="w-full rounded-3xl p-4 text-left flex items-center gap-3 bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-300 dark:border-rose-700 active:scale-[0.98]"><span className="text-3xl">🩹</span><span><span className="block font-black text-rose-800 dark:text-rose-200">{t.rework(toRework)}</span><span className="block text-xs font-bold text-rose-700/70 dark:text-rose-300/70">{t.reworkSub}</span></span></button>}
            {(() => {
                const mine = g.tests.filter(x => dayOf(new Date(x.t)) === today());
                const lastToday = mine[mine.length - 1];
                return lastToday
                    ? <button data-testid="daily-test" data-done="true" onClick={onTest} className={`${card} !p-4 text-left flex items-center gap-3 !border-emerald-300 active:scale-[0.98]`}><span className="text-3xl">✅</span><span><span className="block font-black">{t.dailyDone(lastToday.score, lastToday.total)}</span><span className="block text-xs font-bold text-slate-400">{t.dailyAgain}</span></span></button>
                    : <button data-testid="daily-test" data-done="false" onClick={onTest} className="w-full rounded-3xl p-4 text-left flex items-center gap-3 bg-amber-100 dark:bg-amber-950/40 border-2 border-amber-300 dark:border-amber-700 active:scale-[0.98]"><span className="text-3xl">📝</span><span><span className="block font-black text-amber-800 dark:text-amber-200">{t.dailyTodo}</span><span className="block text-xs font-bold text-amber-700/70 dark:text-amber-300/70">{t.dailyTodoSub}</span></span></button>;
            })()}
            <div className="grid grid-cols-2 gap-3">
                <button data-testid="progress" onClick={onStats} className={`${card} !p-4 text-left active:scale-[0.98]`}><div className="text-3xl">📊</div><div className="font-black text-lg">{t.progress}</div><div className="text-xs font-bold text-slate-400">{todayRight} ✓ · {todayWrong} ✗ · {mins} {t.minutes}</div></button>
                <button data-testid="story" onClick={onStory} className={`${card} !p-4 text-left active:scale-[0.98]`}><div className="text-3xl">📖</div><div className="font-black text-lg">{t.story}</div><div className="text-xs font-bold text-slate-400">{chaptersOpen} / {CHAPTERS.length}</div></button>
                <button data-testid="gallery" onClick={onGallery} className={`${card} !p-4 text-left active:scale-[0.98]`}><div className="text-3xl">🎨</div><div className="font-black text-lg">{t.gallery}</div><div className="text-xs font-bold text-slate-400">{g.painting.done.length} ✓</div></button>
                <button data-testid="test" onClick={onTest} className={`${card} !p-4 text-left active:scale-[0.98]`}><div className="text-3xl">📝</div><div className="font-black text-lg">{t.test}</div><div className="text-xs font-bold text-slate-400">{t.testSub(testPlan(g, today()).length)}</div></button>
            </div>
            <div className={`${card} !p-4`} data-testid="goal" data-done={String(done)}>
                <div className="flex justify-between font-black mb-1"><span>{done ? '🏆' : '🎯'} {goal.homework ? t.goalPrep : goal.rows.length ? t.goalReview : t.goal}</span><span>{goal.done} / {goal.total}</span></div>
                <div className="text-xs font-bold text-slate-400 mb-2">{done ? t.goalDone : goal.homework ? t.goalPrepSub : goal.rows.length ? t.goalReviewSub(goal.total) : t.goalSub(goal.total)} · ⏱ {mins} {t.minutes}</div>
                <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden"><div className={`h-full bg-gradient-to-r ${done ? 'from-amber-400 to-amber-500' : 'from-emerald-400 to-emerald-600'}`} style={{ width: `${Math.min(100, (goal.done / goal.total) * 100)}%` }} /></div>
                {goal.rows.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3" data-testid="goal-rows">
                        {goal.rows.map(r => (
                            <span key={r.skill} data-testid={`goal-${r.skill}`} className={`text-xs font-bold rounded-full px-2.5 py-1 border ${r.done >= r.need ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200' : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300'}`}>
                                {r.done >= r.need ? '✓' : `${r.done}/${r.need}`} {r.review ? '🔁 ' : ''}{tr(SKILL_NAME[r.skill], lang)}
                            </span>
                        ))}
                    </div>
                )}
            </div>
            {(() => {
                // what the next stars bring: a new part of the picture, the next story chapter
                const partIn = g.painting.choosing ? 0 : STARS_PER_PART - (g.painting.filled % STARS_PER_PART);
                const ch = nextChapter(g.stars);
                return (
                    <div className={`${card} !p-4 space-y-1`} data-testid="next-rewards">
                        <div className="font-black">🎁 {t.nextRewards}</div>
                        {partIn > 0 && <div className="text-sm font-bold text-violet-700 dark:text-violet-300">🎨 {t.partIn(partIn)}</div>}
                        {ch && <div className="text-sm font-bold text-amber-700 dark:text-amber-300">📖 {t.chapterIn(ch.in, ch.n)}</div>}
                    </div>
                );
            })()}
            <div className={`${card} !p-4`} data-testid="home-painting">
                <div className="flex justify-between items-center font-black mb-2"><span>🎨 {t.painting}</span><span className="text-sm text-slate-400">{Math.floor(g.painting.filled / STARS_PER_PART)} / {p.regions.length}</span></div>
                <PaintingView painting={p} filled={Math.floor(g.painting.filled / STARS_PER_PART)} half={!g.painting.choosing && g.painting.filled % STARS_PER_PART > 0} />
                <p className="text-xs font-bold text-slate-400 mt-2">{t.paintingHelp}</p>
            </div>
        </div>
    );
};

// hintOpen: hints are rare; when it is not there, a tap says so and sends her to the theory (she never sees how often)
const PlayView: React.FC<{ problem: Problem; attempt: Attempt; lang: Lang; t: UIText; nextChapter: { n: number; in: number } | null; partIn: number; hintOpen: boolean; onSubmit: (g: Given) => void; onHint: () => void; onLearnFirst: () => void; onLearn: () => void; onNext: () => void }> = ({ problem, attempt, lang, t, nextChapter: chapterNext, partIn, hintOpen, onSubmit, onHint, onLearnFirst, onLearn, onNext }) => {
    const [noHint, setNoHint] = useState(false);
    useEffect(() => { setNoHint(false); }, [problem.id]);
    const res = attempt.result;
    return (
        <div className={`${card} space-y-4 ${res && !res.ok ? 'animate-shake' : ''}`} data-testid="play-card" data-skill={problem.skill} data-kind={SELFTEST ? kindOf(problem) : undefined} data-selftest-answer={SELFTEST ? JSON.stringify(problem.answer) : undefined}>
            <div className="flex flex-wrap items-center gap-2 text-xs font-black tracking-wider uppercase">
                <span className="bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 px-2.5 py-1 rounded-lg">{TOPIC_ICON[problem.topic]} {tr(TOPIC_NAME[problem.topic], lang)}</span>
                <span className="text-slate-400 normal-case italic">{tr(SKILL_NAME[problem.skill], lang)}</span>
            </div>
            <p className="text-lg md:text-2xl text-slate-800 dark:text-slate-100 font-bold leading-relaxed whitespace-pre-line" data-testid="prompt">{tr(problem.prompt, lang)}</p>
            {!res && (<>
                {attempt.hint ? <Guide mood="think" testId="hint-text">{tr(problem.hint, lang)}</Guide> : null}
                {noHint && !attempt.hint ? <Guide mood="think" testId="hint-rest">{t.hintRest}</Guide> : null}
                <AnswerInput key={problem.id} problem={problem} lang={lang} t={t} onSubmit={onSubmit} />
                <div className="grid grid-cols-2 gap-2">
                    <button data-testid="hint" data-open={String(hintOpen)} disabled={attempt.hint} onClick={() => (hintOpen ? onHint() : setNoHint(true))} className={`${secondary} py-3 disabled:opacity-40`}>💡 {t.hint}</button>
                    <button data-testid="learn-first" onClick={onLearnFirst} className={`${secondary} py-3`}>📖 {t.learnFirst}</button>
                </div>
            </>)}
            {res && res.ok && (
                <div className="space-y-3 animate-slide-up" data-testid="result" data-ok="true">
                    <div className="p-4 rounded-2xl border-[3px] bg-emerald-50 border-emerald-400 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200 dark:border-emerald-500 animate-correct-flash">
                        <div className="flex items-center gap-3"><Lina mood="cheer" size={56} /><div><div className="font-black text-xl">✅ {t.correct} +{res.stars} ⭐</div><div className="font-bold">{tr(res.praise, lang)}</div></div></div>
                    </div>
                    {res.newPart && (
                        <div className="flex items-center gap-3 rounded-2xl border-2 border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-950/30 p-3" data-testid="new-color">
                            <PaintingView painting={PAINTINGS[res.newPart[0]]} filled={res.newPart[1]} className="!w-32 shrink-0" />
                            <div className="font-black text-violet-800 dark:text-violet-200">🎨 {t.newColor}<div className="text-xs font-bold opacity-70">{res.newPart[1]} / {PAINTINGS[res.newPart[0]].regions.length}</div></div>
                        </div>
                    )}
                    {/* a star that did not finish a part yet: say how close the new color is, so a right answer never looks like nothing */}
                    {!res.newPart && partIn > 0 && <div className="text-center font-bold text-violet-700 dark:text-violet-300" data-testid="part-in">🎨 {t.partIn(partIn)}</div>}
                    {chapterNext && <div className="text-center font-bold text-amber-700 dark:text-amber-300" data-testid="next-chapter">📖 {t.chapterIn(chapterNext.in, chapterNext.n)}</div>}
                    <details className="rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 p-4">
                        <summary className="font-black cursor-pointer">🪜 {t.howSolve}</summary>
                        <div className="mt-2"><Steps steps={problem.steps} lang={lang} /><VisualView visual={problem.visual} lang={lang} stepByStep={false} /></div>
                    </details>
                    <button data-testid="next" onClick={onNext} className={`${primary} w-full py-4 text-xl`}>{t.next} ▶</button>
                </div>
            )}
            {res && !res.ok && (
                <div className="space-y-3 animate-slide-up" data-testid="result" data-ok="false">
                    {problem.answer.kind === 'fill' && res.blanks
                        ? <div data-testid="your-answer"><div className="text-center font-black text-rose-600 dark:text-rose-400 mb-2">{t.youAnswered}:</div><FillSheet answer={problem.answer} lang={lang} review={res.blanks} /></div>
                        : <div className="text-center font-black text-rose-600 dark:text-rose-400" data-testid="your-answer">{t.youAnswered}: {res.given}</div>}
                    {res.why && <div className="rounded-2xl border-2 border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 p-3 font-bold text-amber-900 dark:text-amber-100" data-testid="why">🔎 {tr(res.why, lang)}</div>}
                    <Guide mood="care" pip>{tr(res.praise, lang)}</Guide>
                    <button data-testid="learn" onClick={onLearn} className={`${primary} w-full py-4 px-4 text-base sm:text-xl`}>📖 {t.learn}</button>
                </div>
            )}
        </div>
    );
};

const TestView: React.FC<{ run: TestRun; lang: Lang; t: UIText; onAnswer: (g: Given) => void }> = ({ run, lang, t, onAnswer }) => {
    const p = run.problems[run.idx];
    return (
        <div className={`${card} space-y-4`} data-testid="test-card" data-selftest-answer={SELFTEST ? JSON.stringify(p.answer) : undefined}>
            {run.idx === 0 && <Guide mood="happy">{t.testIntro}</Guide>}
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-black text-indigo-600 dark:text-indigo-400">📝 {t.test}</h2>
                <span className="text-sm font-black text-slate-400" data-testid="test-progress">{t.taskOf} {run.idx + 1} {t.of} {run.problems.length}</span>
            </div>
            <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden"><div className="h-full bg-indigo-500 transition-all" style={{ width: `${(run.idx / run.problems.length) * 100}%` }} /></div>
            <p className="text-lg md:text-2xl font-bold leading-relaxed whitespace-pre-line" data-testid="prompt">{tr(p.prompt, lang)}</p>
            <AnswerInput key={`${run.idx}:${p.id}`} problem={p} lang={lang} t={t} onSubmit={onAnswer} />
        </div>
    );
};

// her boxes of a sheet, each with the label of its line and a mark, the right number after a wrong one
// (owner, 2026-11-16: "hard to understand from stats page what was wrong"): Blue: 40 ✓; Silver: 60 ✗ (50)
const fillReport = (a: FillAnswer, blanks: number[], lang: Lang) => {
    const ok = fillMarks(a, blanks);
    const mark = (i: number) => `${blanks[i] === undefined ? '-' : fmt(blanks[i], lang)}${ok[i] ? ' ✓' : ` ✗ (${fmt(a.values[i], lang)})`}`;
    if (a.layout === 'lines' || a.layout === 'vertical') {
        const rows = a.lines.flatMap(l => { const bs = l.parts.flatMap(x => (typeof x === 'object' && 'b' in x ? [x.b] : [])); return bs.length ? [`${l.label ? `${tr(l.label, lang)}: ` : ''}${bs.map(mark).join(', ')}`] : []; });
        if (rows.length) return rows.join('; ');
    }
    return a.values.map((_, i) => mark(i)).join(', ');
};
const givenText = (p: Problem, g: Given, lang: Lang) => p.answer.kind === 'fill' ? fillReport(p.answer, g.blanks ?? [], lang) : p.answer.kind === 'choice' ? (g.choice !== undefined ? tr(p.answer.options[g.choice], lang) : '-')
    : p.answer.kind === 'word' ? (g.text || '-')
    : p.answer.kind === 'multi' ? ((g.choices ?? []).map(i => tr((p.answer as { options: L10n[] }).options[i], lang)).join('; ') || '-')
    : p.answer.kind === 'remainder' ? `${g.q ?? '-'} R ${g.r ?? '-'}` : fmt(g.value ?? 0, lang);
// her answer in both languages, for the task log
const givenL10n = (p: Problem, g: Given): L10n => L(givenText(p, g, 'en'), givenText(p, g, 'ru'));

const TestResult: React.FC<{ run: TestRun; lang: Lang; t: UIText; onPractice: () => void; onHome: () => void }> = ({ run, lang, t, onPractice, onHome }) => {
    const results = run.results ?? [];
    const score = results.filter(Boolean).length;
    const sec = Math.round((Date.now() - run.start) / 1000);
    return (
        <div className="space-y-4" data-testid="test-result" data-score={score}>
            <div className={`${card} text-center space-y-2`}>
                <Lina mood={score === results.length ? 'cheer' : 'happy'} size={100} className="mx-auto" />
                <h2 className="text-2xl font-black">{score === results.length ? `🏆 ${t.perfect}` : t.result}</h2>
                <div className="text-5xl font-black text-indigo-600 dark:text-indigo-400">{score} / {results.length}</div>
                <div className="font-black text-slate-500">+{score} ⭐ {t.earned} · {t.time}: {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')}</div>
                <p className="font-bold text-rose-500">{tr(LOVE[score % LOVE.length], lang)}</p>
            </div>
            {run.problems.map((p, i) => (
                <details key={i} className={`${card} !p-4`} open={!results[i]}>
                    <summary className="font-black cursor-pointer">{results[i] ? '✅' : '❌'} {i + 1}. {tr(SKILL_NAME[p.skill], lang)}</summary>
                    <p className="mt-2 font-bold whitespace-pre-line">{tr(p.prompt, lang)}</p>
                    {!results[i] && (p.answer.kind === 'fill' ? <div className="mt-2"><FillSheet answer={p.answer} lang={lang} review={run.given[i].blanks ?? []} /></div> : <p className="mt-1 text-rose-600 dark:text-rose-400 font-black">{t.yourAnswer}: {givenText(p, run.given[i], lang)}</p>)}
                    <div className="mt-2 text-emerald-700 dark:text-emerald-300 font-black">{tr(answerLine(p), lang)}</div>
                    {!results[i] && <div className="mt-2"><Steps steps={p.steps} lang={lang} /><VisualView visual={p.visual} lang={lang} stepByStep={false} /></div>}
                </details>
            ))}
            <div className="grid grid-cols-2 gap-3">
                <button data-testid="practice-mistakes" onClick={onPractice} className={`${primary} py-4`}>{t.practiceMistakes}</button>
                <button onClick={onHome} className={`${secondary} py-4`}>{t.home}</button>
            </div>
        </div>
    );
};

// ========================================
// PROGRESS (for Mom and Dad): what was done today, this week or in all, which kinds of tasks she solves and which she does not
// ========================================
const pctOf = (right: number, asked: number) => (asked ? Math.round((right / asked) * 100) : null);
const pctClass = (pct: number | null) => (pct === null ? 'text-slate-400' : pct >= 80 ? 'text-emerald-600 dark:text-emerald-400' : pct >= 60 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400');

// 93 -> 1:33, so a reading time reads like a clock
const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
const StatsView: React.FC<{ g: GameState; t: UIText; lang: Lang }> = ({ g, t, lang }) => {
    const [period, setPeriod] = useState<Period>('today');
    const [onlyWrong, setOnlyWrong] = useState(false);
    const [shown, setShown] = useState(30);
    // skills whose kinds are open; the homework skills start open
    const [toggled, setToggled] = useState<SkillId[]>([]);
    const day = today();
    const loc = lang === 'en' ? 'en-US' : 'ru-RU';
    const fmtDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short' });
    const fmtTime = (ms: number) => new Date(ms).toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' });
    const sum = useMemo(() => summarize(g, day, period), [g, day, period]);
    const skills = useMemo(() => activeSkills(skillRows(g, day, period)), [g, day, period]);
    const items = useMemo(() => itemsOf(g, day, period).slice().reverse(), [g, day, period]);
    const days = useMemo(() => dayRows(g, day, period), [g, day, period]);
    const tests = useMemo(() => testsOf(g, day, period).slice().reverse(), [g, day, period]);
    const theories = useMemo(() => theoryRows(g, day, period), [g, day, period]);
    const reads = useMemo(() => theoryOf(g, day, period).slice().reverse(), [g, day, period]);
    const isOpen = (r: SkillRow) => toggled.includes(r.skill) !== r.planned;
    const toggle = (sk: SkillId) => setToggled(x => (x.includes(sk) ? x.filter(y => y !== sk) : [...x, sk]));
    const log = onlyWrong ? items.filter(h => !h.ok) : items;
    const total = totalTime(g) || 1;
    const tile = (icon: string, value: React.ReactNode, label: string, testid: string) => (
        <div className="bg-slate-50 dark:bg-slate-900/40 rounded-2xl p-2.5 text-center" data-testid={testid}><div className="text-lg md:text-2xl font-black whitespace-nowrap">{icon} {value}</div><div className="text-[10px] md:text-xs uppercase font-extrabold tracking-wider text-slate-400">{label}</div></div>
    );
    const status = (r: SkillRow) => {
        const st = g.skills[r.skill], pct = pctOf(r.right, r.asked);
        if (st.needsTheory) return <span className="text-rose-600 dark:text-rose-400">🔴 {t.repFailed}</span>;
        if (r.asked === 0) return <span className="text-slate-400">⚪ {t.repNotAsked}</span>;
        if (r.asked < 3) return <span className="text-slate-400">⚪ {t.repFew}</span>;
        if (pct !== null && pct < 70) return <span className="text-amber-600 dark:text-amber-400">🟠 {t.repWeak}</span>;
        return <span className="text-emerald-600 dark:text-emerald-400">🟢 {t.repGood}</span>;
    };
    let lastDay = '';
    return (
        <div className="space-y-4" data-testid="stats">
            <div className={card}>
                <div className="flex gap-2 mb-3" data-testid="period">
                    {PERIODS.map(p => <button key={p} data-testid={`period-${p}`} data-active={String(p === period)} onClick={() => { setPeriod(p); setShown(30); }} className={`${p === period ? primary : secondary} flex-1 min-h-11 py-2 text-sm md:text-base`}>{t.period[p]}</button>)}
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {tile('⏱', sum.minutes, t.minutes, 'sum-minutes')}
                    {tile('📝', sum.asked, t.repTasks, 'sum-asked')}
                    {tile('✅', sum.right, t.repRight, 'sum-right')}
                    {tile('❌', sum.wrong, t.repWrong, 'sum-wrong')}
                    {tile('💡', sum.hints, t.repHints, 'sum-hints')}
                    {period === 'today' ? tile('⭐', sum.stars, t.stars, 'sum-stars') : tile('📅', sum.days, t.repDays, 'sum-days')}
                </div>
                {period === 'all' && <p className="text-xs font-bold text-slate-400 mt-2">{t.repLogNote(HISTORY_MAX)}</p>}
            </div>

            <div className={card} data-testid="skills">
                <h2 className="text-xl font-black text-indigo-600 dark:text-indigo-400">📚 {t.repSkills}</h2>
                <p className="text-xs font-bold text-slate-400 mb-2">{t.repSkillsSub}</p>
                {skills.length === 0 && <p className="text-slate-400 font-bold">{t.repNoTasks}</p>}
                {skills.map(r => {
                    const pct = pctOf(r.right, r.asked);
                    return (
                        <div key={r.skill} className="border-t border-slate-100 dark:border-slate-700" data-testid="skill-row" data-skill={r.skill} data-open={String(isOpen(r))}>
                            <button onClick={() => toggle(r.skill)} className="w-full min-h-11 py-2 flex items-center gap-2 text-left">
                                <span className="text-slate-400 text-xs w-3">{isOpen(r) ? '▾' : '▸'}</span>
                                <span className="flex-1 font-black">{TOPIC_ICON[TOPIC_OF[r.skill]]} {tr(SKILL_NAME[r.skill], lang)}{r.planned && <span className="ml-1 text-[10px] uppercase font-black text-sky-600 dark:text-sky-300">📚</span>}</span>
                                <span className="text-xs font-bold whitespace-nowrap"><span className="text-emerald-600 dark:text-emerald-400">✓ {r.right}</span> <span className="text-rose-600 dark:text-rose-400">✗ {r.wrong}</span> <span className={pctClass(pct)}>{pct === null ? '-' : `${pct}%`}</span></span>
                                <span className="hidden sm:inline text-xs font-bold whitespace-nowrap">{status(r)}</span>
                            </button>
                            {isOpen(r) && (
                                <div className="pb-2 pl-5 space-y-1">
                                    <div className="sm:hidden text-xs font-bold mb-1">{status(r)}</div>
                                    {g.skills[r.skill].dueOn && <div className={`text-xs font-bold mb-1 ${g.skills[r.skill].dueOn <= day ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}`}>🔁 {t.review}: {g.skills[r.skill].dueOn <= day ? t.reviewToday : g.skills[r.skill].dueOn.slice(5)} · {t.reviewEvery(g.skills[r.skill].level)}</div>}
                                    {r.kinds.map(k => {
                                        const kp = pctOf(k.right, k.asked);
                                        return (
                                            <div key={k.kind} className={`flex items-center gap-2 text-sm ${k.asked ? '' : 'opacity-60'}`} data-testid="kind-row" data-kind={k.kind} data-asked={k.asked}>
                                                <span className="flex-1 font-medium leading-tight">{tr(kindName(r.skill, k.kind), lang)}{k.need > 0 && <span className={`ml-1 text-[10px] font-black ${k.done >= k.need ? 'text-emerald-600' : 'text-sky-600 dark:text-sky-300'}`}>· {t.repNeed} {k.done}/{k.need}</span>}</span>
                                                {k.asked
                                                    ? <span className="text-xs font-bold whitespace-nowrap"><span className="text-slate-400">{k.asked} {t.repAsked}</span> <span className="text-emerald-600 dark:text-emerald-400">✓ {k.right}</span> <span className="text-rose-600 dark:text-rose-400">✗ {k.wrong}</span> <span className={pctClass(kp)}>{kp}%</span>{period !== 'today' && <span className="text-slate-400"> · {k.last.slice(5)}</span>}</span>
                                                    : <span className="text-xs font-bold text-slate-400 whitespace-nowrap">{t.repNotAsked}</span>}
                                            </div>
                                        );
                                    })}
                                    {r.unknown > 0 && <div className="text-xs font-bold text-slate-400">{r.unknown} · {t.repOld}</div>}
                                </div>
                            )}
                        </div>
                    );
                })}
                {skills.length > 0 && skills.length < ALL_SKILLS.length && <p className="text-xs font-bold text-slate-400 mt-2 border-t border-slate-100 dark:border-slate-700 pt-2">{t.repNotStarted(ALL_SKILLS.length - skills.length)}</p>}
            </div>

            <div className={card} data-testid="theory-stats">
                <h2 className="text-xl font-black text-indigo-600 dark:text-indigo-400">📖 {t.repTheory}</h2>
                <p className="text-xs font-bold text-slate-400 mb-2">{t.repTheorySub}</p>
                {theories.map(r => (
                    <div key={r.skill} className={`border-t border-slate-100 dark:border-slate-700 py-1.5 flex flex-wrap items-center gap-x-2 text-sm ${r.readsAll ? '' : 'opacity-60'}`} data-testid="theory-row" data-skill={r.skill} data-reads={r.reads}>
                        <span className="flex-1 min-w-40 font-bold">{TOPIC_ICON[TOPIC_OF[r.skill]]} {tr(SKILL_NAME[r.skill], lang)}</span>
                        {r.readsAll === 0 ? <span className="text-xs font-bold text-slate-400">{t.repNotRead}</span> : (
                            <span className="text-xs font-bold whitespace-nowrap">
                                {r.reads > 0 && <><span className="text-slate-500 dark:text-slate-300">📖 {r.reads} {t.repReads} · ⏱ {t.repRead} {mmss(r.sec)}</span>{r.early > 0 && <span className="text-rose-600 dark:text-rose-400"> · 🚩 {r.early}</span>} <span className="text-emerald-600 dark:text-emerald-400">✓ {r.passed}</span> <span className="text-rose-600 dark:text-rose-400">✗ {r.failed}</span> · </>}
                                <span className="text-slate-400">{t.repAllTime}: 📖 {r.readsAll} ✓ {r.passedAll} ✗ {r.failedAll}</span>
                            </span>
                        )}
                    </div>
                ))}
                {reads.length > 0 && <div className="mt-3 space-y-1" data-testid="theory-log">
                    {reads.slice(0, 40).map((x, i) => (
                        <div key={`${x.t}:${i}`} className={`border-t border-slate-100 dark:border-slate-700 pt-1 flex flex-wrap gap-x-2 text-xs font-bold ${x.early ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500 dark:text-slate-300'}`} data-testid="theory-read" data-early={x.early}>
                            <span className="text-slate-400">{period !== 'today' ? `${fmtDay(dayOf(new Date(x.t)))} ` : ''}{fmtTime(x.t)}</span>
                            <span>{tr(SKILL_NAME[x.skill], lang)}</span>
                            <span>⏱ {t.repRead} {mmss(x.sec)} · {t.repLeast} {mmss(x.min)} · {t.repFull} ~{mmss(x.need)}</span>
                            {x.early > 0 && <span>🚩 {t.repEarly}: {x.early}</span>}
                            <span>{x.quiz ? `📝 ${t.repQuiz} ${x.quiz.score}/${x.quiz.of} ${x.quiz.passed ? '✓' : '✗'}` : `📝 ${t.repQuiz} -`}</span>
                        </div>
                    ))}
                </div>}
            </div>

            <div className={card} data-testid="log">
                <div className="flex items-center justify-between gap-2 mb-2">
                    <h2 className="text-xl font-black text-indigo-600 dark:text-indigo-400">📋 {t.repLog}</h2>
                    <button data-testid="log-filter" onClick={() => { setOnlyWrong(x => !x); setShown(30); }} className={`${onlyWrong ? primary : secondary} min-h-11 px-3 py-1 text-xs`}>{onlyWrong ? t.repAll : `❌ ${t.repOnlyWrong}`}</button>
                </div>
                {log.length === 0 && <p className="text-slate-400 font-bold">{t.repNoTasks}</p>}
                {log.slice(0, shown).map((h, i) => {
                    const d = dayOf(new Date(h.t));
                    const header = d !== lastDay && period !== 'today';
                    lastDay = d;
                    return (
                        <React.Fragment key={`${h.t}:${i}`}>
                            {header && <div className="font-black text-sm text-slate-500 dark:text-slate-300 mt-3 mb-1">{fmtDay(d)}</div>}
                            <div className={`border-t border-slate-100 dark:border-slate-700 py-2 ${h.ok ? '' : 'bg-rose-50/60 dark:bg-rose-950/20 -mx-2 px-2 rounded-lg'}`} data-testid="log-item" data-ok={String(h.ok)}>
                                <div className="flex flex-wrap items-center gap-x-2 text-xs font-bold text-slate-400">
                                    <span className="text-base">{h.ok ? '✅' : '❌'}</span>
                                    <span>{fmtTime(h.t)}</span>
                                    <span className="text-slate-600 dark:text-slate-300">{TOPIC_ICON[TOPIC_OF[h.skill]]} {tr(SKILL_NAME[h.skill], lang)}{h.kind && h.kind !== 'all' ? ` · ${tr(kindName(h.skill, h.kind), lang)}` : ''}</span>
                                    {h.from && <span className="px-1.5 rounded-md bg-slate-100 dark:bg-slate-700 text-[10px] uppercase">{t.repFrom[h.from]}</span>}
                                    {h.hint && <span>💡</span>}
                                    {!h.firstTry && <span>🔁</span>}
                                    <span>{h.sec}{t.repSec}</span>
                                </div>
                                {h.prompt ? <div className="whitespace-pre-line text-sm md:text-base font-medium leading-snug mt-1">{tr(h.prompt, lang)}</div> : <div className="text-xs font-bold text-slate-400 mt-1">{t.repOld}</div>}
                                {!h.ok && h.given && <div className="text-sm font-black text-rose-600 dark:text-rose-400 mt-1">{t.yourAnswer}: {tr(h.given, lang)}</div>}
                                {!h.ok && h.why && <div className="text-sm font-bold text-amber-800 dark:text-amber-200 mt-0.5" data-testid="log-why">🔎 {tr(h.why, lang)}</div>}
                                {h.answer && <div className={`text-sm font-black mt-0.5 ${h.ok ? 'text-slate-500 dark:text-slate-400' : 'text-emerald-700 dark:text-emerald-300'}`}>{t.rightAnswer}: {tr(h.answer, lang)}</div>}
                            </div>
                        </React.Fragment>
                    );
                })}
                {log.length > shown && <button data-testid="log-more" onClick={() => setShown(n => n + 50)} className={`${secondary} w-full min-h-11 py-2 mt-2 text-sm`}>{t.repMore} ({log.length - shown})</button>}
            </div>

            {period !== 'today' && (
                <div className={`${card} overflow-x-auto`} data-testid="days">
                    <h2 className="text-xl font-black text-indigo-600 dark:text-indigo-400 mb-2">📆 {t.repByDay}</h2>
                    <table className="w-full text-sm">
                        <thead><tr className="text-left text-slate-400 text-xs uppercase"><th className="py-1">{t.repDays}</th><th className="px-1 text-right">⏱ {t.minutes}</th><th className="px-1 text-right">📝</th><th className="px-1 text-right">✅</th><th className="px-1 text-right">❌</th><th className="px-1 text-right">%</th><th className="px-1 text-right">📝 {t.repTest}</th></tr></thead>
                        <tbody>
                            {days.map(r => { const pct = pctOf(r.right, r.asked); return <tr key={r.day} className="border-t border-slate-100 dark:border-slate-700 font-bold" data-testid="day-row" data-day={r.day}><td className="py-1.5">{fmtDay(r.day)}</td><td className="px-1 text-right">{r.minutes}</td><td className="px-1 text-right">{r.asked}</td><td className="px-1 text-right text-emerald-600 dark:text-emerald-400">{r.right}</td><td className="px-1 text-right text-rose-600 dark:text-rose-400">{r.wrong}</td><td className={`px-1 text-right ${pctClass(pct)}`}>{pct === null ? '-' : pct}</td><td className="px-1 text-right">{r.tests.map(x => `${x.score}/${x.total}`).join(', ') || '-'}</td></tr>; })}
                        </tbody>
                    </table>
                </div>
            )}

            <div className={card} data-testid="tests">
                <h2 className="text-xl font-black mb-2">📝 {t.tests}</h2>
                {tests.length === 0 ? <p className="text-slate-400 font-bold">{t.noTests}</p> : tests.map((x, i) => (
                    <div key={i} className="border-t border-slate-100 dark:border-slate-700 py-1.5">
                        <div className="flex justify-between font-bold"><span>{fmtDay(dayOf(new Date(x.t)))} {fmtTime(x.t)} · {Math.round(x.sec / 60)} {t.minutes}</span><span className={pctClass(pctOf(x.score, x.total))}>{x.score}/{x.total} · {grade(x.score, x.total)}</span></div>
                        {x.wrong.length > 0 && <div className="text-xs font-bold text-rose-600 dark:text-rose-400">❌ {Array.from(new Set(x.wrong)).map(sk => tr(SKILL_NAME[sk], lang)).join(', ')}</div>}
                    </div>
                ))}
            </div>

            {period === 'all' && (
                <div className={card}>
                    <h2 className="text-xl font-black text-indigo-600 dark:text-indigo-400 mb-3">⏱ {t.balance}</h2>
                    {(['division', 'science', 'estimation'] as Topic[]).map(tp => {
                        const share = g.time[tp] / total;
                        return (
                            <div key={tp} className="mb-3">
                                <div className="flex justify-between font-bold text-sm"><span>{TOPIC_ICON[tp]} {tr(TOPIC_NAME[tp], lang)}</span><span>{Math.round(g.time[tp] / 60)} {t.minutes} · {Math.round(share * 100)}% ({t.target} {TOPIC_TARGET[tp] * 100}%)</span></div>
                                <div className="relative h-3 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden mt-1">
                                    <div className="h-full bg-indigo-500" style={{ width: `${share * 100}%` }} />
                                    <div className="absolute top-0 h-full w-0.5 bg-rose-500" style={{ left: `${TOPIC_TARGET[tp] * 100}%` }} />
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

const StoryView: React.FC<{ open: number; chapter: number | null; setChapter: (i: number | null) => void; lang: Lang; t: UIText; stars: number }> = ({ open, chapter, setChapter, lang, t }) => {
    if (chapter !== null) {
        const c = CHAPTERS[chapter];
        return (
            <div className={`${card} space-y-4 animate-slide-up`} data-testid="chapter">
                <div className="text-xs font-black uppercase tracking-wider text-amber-500">{t.chapter} {chapter + 1}</div>
                <h2 className="text-3xl font-black font-serif">{c.icon} {tr(c.title, lang)}</h2>
                {c.text.map((p, i) => <p key={i} className="text-lg md:text-xl leading-relaxed font-serif text-slate-700 dark:text-slate-200">{tr(p, lang)}</p>)}
                <button onClick={() => setChapter(null)} className={`${secondary} w-full py-3`}>{t.back}</button>
            </div>
        );
    }
    return (
        <div className="space-y-3" data-testid="story-list">
            {CHAPTERS.map((c, i) => i < open ? (
                <button key={i} onClick={() => setChapter(i)} className={`${card} !p-4 text-left flex items-center gap-3 active:scale-[0.98]`}><span className="text-3xl">{c.icon}</span><span><span className="block text-xs font-black text-amber-500">{t.chapter} {i + 1}</span><span className="block font-black text-lg font-serif">{tr(c.title, lang)}</span></span></button>
            ) : (
                <div key={i} className={`${card} !p-4 flex items-center gap-3 opacity-50`}><span className="text-3xl">🔒</span><span className="font-bold">{t.chapter} {i + 1} · {t.locked} {i * STARS_PER_CHAPTER} ⭐</span></div>
            ))}
        </div>
    );
};

const GalleryView: React.FC<{ g: GameState; t: UIText; lang: Lang }> = ({ g, t, lang }) => {
    const p = PAINTINGS[g.painting.index];
    return (
        <div className="space-y-4" data-testid="gallery-view">
            <div className={card}>
                <h2 className="text-xl font-black mb-2">🎨 {tr(p.name, lang)} · {Math.floor(g.painting.filled / STARS_PER_PART)}/{p.regions.length}</h2>
                <PaintingView painting={p} filled={Math.floor(g.painting.filled / STARS_PER_PART)} half={!g.painting.choosing && g.painting.filled % STARS_PER_PART > 0} />
                <p className="text-sm font-bold text-slate-400 mt-2">{t.paintingHelp}</p>
            </div>
            {g.painting.done.length > 0 && <h3 className="font-black text-lg">{t.finished}</h3>}
            <div className="grid grid-cols-2 gap-3">
                {g.painting.done.map((i, k) => <div key={k} className={`${card} !p-2`}><PaintingView painting={PAINTINGS[i]} filled={PAINTINGS[i].regions.length} /><p className="text-xs font-bold mt-1">{tr(PAINTINGS[i].name, lang)}</p></div>)}
            </div>
        </div>
    );
};

const PaintingChoice: React.FC<{ g: GameState; t: UIText; lang: Lang; justDone: number | null; onChoose: (i: number) => void }> = ({ g, t, lang, justDone, onChoose }) => {
    const [step, setStep] = useState<'congrats' | 'choose'>(justDone !== null ? 'congrats' : 'choose');
    const done = justDone ?? g.painting.done[g.painting.done.length - 1];
    return (
        <div className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm flex items-start justify-center overflow-y-auto p-4" data-testid="painting-choice">
            <div className={`${card} max-w-xl mt-6 space-y-4 animate-bounce-in`}>
                {step === 'congrats' && done !== undefined ? (<>
                    <div className="flex items-center gap-3"><Lina mood="cheer" size={80} /><Pip size={48} /></div>
                    <h2 className="text-2xl md:text-3xl font-black text-indigo-600 dark:text-indigo-400" data-testid="painting-congrats">🎉 {t.congrats(tr(PAINTINGS[done].name, lang))}</h2>
                    <PaintingView painting={PAINTINGS[done]} filled={PAINTINGS[done].regions.length} />
                    <p className="font-black text-rose-500 text-center">{tr(LOVE[g.painting.done.length % LOVE.length], lang)}</p>
                    <button data-testid="painting-next" onClick={() => setStep('choose')} className={`${primary} w-full py-4 text-xl`}>🎨 {t.chooseNext}</button>
                </>) : (<>
                    <Guide mood="happy" pip>{t.whichNext} {t.surprise}</Guide>
                    {/* only the outlines: the colors are a surprise she paints with her stars */}
                    <div className="grid grid-cols-2 gap-3">
                        {openPaintings(g.painting.done).map(i => {
                            const p = PAINTINGS[i];
                            const times = g.painting.done.filter(x => x === i).length;
                            return (
                                <button key={i} data-testid={`paint-choose-${i}`} onClick={() => onChoose(i)} className="text-left rounded-2xl border-2 border-slate-200 dark:border-slate-600 hover:border-indigo-500 p-2 active:scale-[0.98] transition-all bg-white dark:bg-slate-800">
                                    <PaintingView painting={p} filled={0} />
                                    <div className="text-xs font-black mt-1">{NEW_SET.includes(i) && <span data-testid={`paint-new-${i}`} className="inline-block mr-1 px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] uppercase">{t.newBadge}</span>}{MAGIC_SET.includes(i) ? '✨ ' : MATH_SET.includes(i) ? '🧮 ' : ''}{tr(p.name, lang)}</div>
                                    {times > 0 && <div className="text-[10px] font-bold text-emerald-600">✓ {t.paintedTimes} {times}×</div>}
                                </button>
                            );
                        })}
                    </div>
                    {!magicOpen(g.painting.done) && (
                        <div className="rounded-2xl border-2 border-dashed border-violet-300 dark:border-violet-700 bg-violet-50 dark:bg-violet-950/30 p-3 text-center font-bold text-violet-800 dark:text-violet-200" data-testid="paint-locked">
                            🔒 {t.magicLocked(new Set(g.painting.done.filter(i => i < FIRST_SET)).size, FIRST_SET, MAGIC_SET.length)}
                        </div>
                    )}
                </>)}
            </div>
        </div>
    );
};

const SettingsView: React.FC<{ g: GameState; setG: React.Dispatch<React.SetStateAction<GameState>>; t: UIText }> = ({ g, setG, t }) => {
    const opt = (active: boolean) => `p-3 rounded-2xl font-bold border text-sm transition-all ${active ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg' : 'bg-slate-100 dark:bg-slate-700 border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200'}`;
    return (
        <div className={`${card} space-y-5`} data-testid="settings">
            <div><div className="text-xs font-black uppercase text-slate-400 mb-1.5">{t.language}</div><div className="grid grid-cols-2 gap-2">{(['en', 'ru'] as Lang[]).map(l => <button key={l} onClick={() => setG(s => ({ ...s, lang: l }))} className={opt(g.lang === l)}>{l === 'en' ? '🇺🇸 English' : '🇷🇺 Русский'}</button>)}</div></div>
            <div><div className="text-xs font-black uppercase text-slate-400 mb-1.5">{t.theme}</div><div role="radiogroup" aria-label={t.theme} className="grid grid-cols-3 gap-2">{(['light', 'dark', 'system'] as const).map(m => <button key={m} role="radio" aria-checked={g.theme === m} onClick={() => setG(s => ({ ...s, theme: m }))} className={opt(g.theme === m)}>{m === 'light' ? `☀️ ${t.light}` : m === 'dark' ? `🌙 ${t.dark}` : `🌓 ${t.system}`}</button>)}</div><p className="text-xs font-bold text-slate-400 mt-1.5">{t.themeHelp}</p></div>
            <div><div className="text-xs font-black uppercase text-slate-400 mb-1.5">{t.sound}</div><button onClick={() => setG(s => ({ ...s, sound: !s.sound }))} className={`${opt(g.sound)} w-full`}>{g.sound ? `🔊 ${t.on}` : `🔇 ${t.off}`}</button></div>
            <button data-testid="replay-intro" onClick={() => { setG(s => ({ ...s, introSeen: false, playTourSeen: false, padTourSeen: false })); }} className={`${secondary} w-full py-3`}>👋 {t.howToPlay}</button>
            <div><div className="text-xs font-black uppercase text-slate-400 mb-1.5">📅 {t.testDate}</div><input type="date" value={g.testDate} onChange={e => setG(s => ({ ...s, testDate: e.target.value }))} className="w-full p-3 rounded-2xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 font-bold" /></div>
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 p-4"><div className="font-black mb-1">👨‍👩‍👧‍👦 {t.parents}</div><p className="text-sm font-medium text-slate-600 dark:text-slate-300 leading-relaxed">{t.parentsText}</p></div>
            <div className="rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 p-4 space-y-2">
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300 leading-relaxed">💾 {t.storageNote}</p>
                <ProgressFile exportLabel={t.exportBtn} importLabel={t.importBtn} className={secondary} onExport={() => exportFile(g)} onImport={async file => {
                    const r = await importProgress(file, ({ savedAt, state }) => confirm(t.importConfirm(savedAt ? dayOf(new Date(savedAt)) : '', state, g)));
                    if (r.status === 'loaded') { setG(r.state); alert(t.importOk); } else if (r.status === 'bad') alert(t.importFail);
                }} />
            </div>
            <button onClick={() => { if (confirm(t.resetConfirm)) setG({ ...newState(), lang: g.lang, theme: g.theme, sound: g.sound }); }} className="w-full p-3 rounded-2xl font-black bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">{t.reset}</button>
        </div>
    );
};

// A crash in one screen must not leave her with a white page: a friendly note and a way back home.
// Home starts the app again (a new key), and the app reads the latest saved progress
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean; round: number }> {
    state = { failed: false, round: 0 };
    static getDerivedStateFromError() { return { failed: true }; }
    componentDidCatch(error: unknown) { console.error('Math Quest crashed', error); }
    render() {
        if (!this.state.failed) return <React.Fragment key={this.state.round}>{this.props.children}</React.Fragment>;
        const ru = loadLocal()?.state.lang === 'ru';
        return (
            <div className="min-h-screen w-full p-4 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 flex items-center justify-center" data-testid="crash">
                <div className={`${card} max-w-md text-center space-y-4`}>
                    <div className="text-5xl">🙈</div>
                    <h2 className="text-2xl font-black text-indigo-600 dark:text-indigo-400">{ru ? 'Ой, что-то пошло не так' : 'Oops, something went wrong'}</h2>
                    <p className="font-bold text-slate-600 dark:text-slate-300">{ru ? 'Приложение споткнулось, ты тут ни при чём. Вернёмся домой и продолжим!' : 'The app stumbled, it is not your fault. Let\'s go back home and keep going!'}</p>
                    <button data-testid="crash-home" onClick={() => this.setState(s => ({ failed: false, round: s.round + 1 }))} className={`${primary} w-full py-4 text-xl`}>🏠 {ru ? 'Домой' : 'Home'}</button>
                </div>
            </div>
        );
    }
}

const rootEl = document.getElementById('root');
if (rootEl) createRoot(rootEl).render(<ErrorBoundary><App /></ErrorBoundary>);
