export type Test15Phrase = {
  id: 1 | 2 | 3 | 4;
  phrase: string;
  audio: string; // filename
  image: string; // filename
};

export type Test15Task = {
  id: number;
  phrases: [Test15Phrase, Test15Phrase, Test15Phrase, Test15Phrase];
};

/**
 * Источник: "data 6 test15.json"
 * Логика уровней:
 * - level 1: фразы 1 и 2
 * - level 2: фразы 1 и 3
 * - level 3: фразы 1 и 4
 */
export const TASKS: Test15Task[] = [
  { id: 1, phrases: [
    { id: 1, phrase: "яркое солнце", audio: "1_1.mp3", image: "1_1.png" },
    { id: 2, phrase: "зелёный огурец", audio: "1_2.mp3", image: "1_2.png" },
    { id: 3, phrase: "грозовая туча", audio: "1_3.mp3", image: "1_3.png" },
    { id: 4, phrase: "яркая лампочка", audio: "1_4.mp3", image: "1_4.png" },
  ]},
  { id: 2, phrases: [
    { id: 1, phrase: "весёлый клоун", audio: "2_1.mp3", image: "2_1.png" },
    { id: 2, phrase: "серый волк", audio: "2_2.mp3", image: "2_2.png" },
    { id: 3, phrase: "грустный скрипач", audio: "2_3.mp3", image: "2_3.png" },
    { id: 4, phrase: "весёлый дедушка", audio: "2_4.mp3", image: "2_4.png" },
  ]},
  { id: 3, phrases: [
    { id: 1, phrase: "фарфоровая чашка", audio: "3_1.mp3", image: "3_1.png" },
    { id: 2, phrase: "кирпичный дом", audio: "3_2.mp3", image: "3_2.png" },
    { id: 3, phrase: "железная миска", audio: "3_3.mp3", image: "3_3.png" },
    { id: 4, phrase: "фарфоровая ваза", audio: "3_4.mp3", image: "3_4.png" },
  ]},
  { id: 4, phrases: [
    { id: 1, phrase: "стеклянная бутылка", audio: "4_1.mp3", image: "4_1.png" },
    { id: 2, phrase: "бумажная салфетка", audio: "4_2.mp3", image: "4_2.png" },
    { id: 3, phrase: "глиняный кувшин", audio: "4_3.mp3", image: "4_3.png" },
    { id: 4, phrase: "стеклянное окно", audio: "4_4.mp3", image: "4_4.png" },
  ]},
  { id: 5, phrases: [
    { id: 1, phrase: "грязная кофта", audio: "5_1.mp3", image: "5_1.png" },
    { id: 2, phrase: "плетеная корзина", audio: "5_2.mp3", image: "5_2.png" },
    { id: 3, phrase: "чистая рубашка", audio: "5_3.mp3", image: "5_3.png" },
    { id: 4, phrase: "грязные ботинки", audio: "5_4.mp3", image: "5_4.png" },
  ]},
  { id: 6, phrases: [
    { id: 1, phrase: "белый лебедь", audio: "6_1.mp3", image: "6_1.png" },
    { id: 2, phrase: "наручные часы", audio: "6_2.mp3", image: "6_2.png" },
    { id: 3, phrase: "чёрный грач", audio: "6_3.mp3", image: "6_3.png" },
    { id: 4, phrase: "белая берёза", audio: "6_4.mp3", image: "6_4.png" },
  ]},
  { id: 7, phrases: [
    { id: 1, phrase: "спелое яблоко", audio: "7_1.mp3", image: "7_1.png" },
    { id: 2, phrase: "синяя книга", audio: "7_2.mp3", image: "7_2.png" },
    { id: 3, phrase: "зелёная клубника", audio: "7_3.mp3", image: "7_3.png" },
    { id: 4, phrase: "спелый перец", audio: "7_4.mp3", image: "7_4.png" },
  ]},
  { id: 8, phrases: [
    { id: 1, phrase: "новогодняя ёлка", audio: "8_1.mp3", image: "8_1.png" },
    { id: 2, phrase: "кожаная сумка", audio: "8_2.mp3", image: "8_2.png" },
    { id: 3, phrase: "финиковая пальма", audio: "8_3.mp3", image: "8_3.png" },
    { id: 4, phrase: "новогодний салют", audio: "8_4.mp3", image: "8_4.png" },
  ]},
  { id: 9, phrases: [
    { id: 1, phrase: "сладкая малина", audio: "9_1.mp3", image: "9_1.png" },
    { id: 2, phrase: "воздушный шар", audio: "9_2.mp3", image: "9_2.png" },
    { id: 3, phrase: "кислый лимон", audio: "9_3.mp3", image: "9_3.png" },
    { id: 4, phrase: "сладкое варенье", audio: "9_4.mp3", image: "9_4.png" },
  ]},
  { id: 10, phrases: [
    { id: 1, phrase: "складной стул", audio: "10_1.mp3", image: "10_1.png" },
    { id: 2, phrase: "золотое кольцо", audio: "10_2.mp3", image: "10_2.png" },
    { id: 3, phrase: "раскладной диван", audio: "10_3.mp3", image: "10_3.png" },
    { id: 4, phrase: "складной нож", audio: "10_4.mp3", image: "10_4.png" },
  ]},
  { id: 11, phrases: [
    { id: 1, phrase: "колючий ёж", audio: "11_1.mp3", image: "11_1.png" },
    { id: 2, phrase: "соломенная шляпа", audio: "11_2.mp3", image: "11_2.png" },
    { id: 3, phrase: "пушистый кот", audio: "11_3.mp3", image: "11_3.png" },
    { id: 4, phrase: "колючий кактус", audio: "11_4.mp3", image: "11_4.png" },
  ]},
  { id: 12, phrases: [
    { id: 1, phrase: "высокая сосна", audio: "12_1.mp3", image: "12_1.png" },
    { id: 2, phrase: "широкая дорога", audio: "12_2.mp3", image: "12_2.png" },
    { id: 3, phrase: "низкая трава", audio: "12_3.mp3", image: "12_3.png" },
    { id: 4, phrase: "высокая башня", audio: "12_4.mp3", image: "12_4.png" },
  ]},
  { id: 13, phrases: [
    { id: 1, phrase: "спортивный костюм", audio: "13_1.mp3", image: "13_1.png" },
    { id: 2, phrase: "речная рыба", audio: "13_2.mp3", image: "13_2.png" },
    { id: 3, phrase: "бальное платье", audio: "13_3.mp3", image: "13_3.png" },
    { id: 4, phrase: "спортивный велосипед", audio: "13_4.mp3", image: "13_4.png" },
  ]},
  { id: 14, phrases: [
    { id: 1, phrase: "чайная ложка", audio: "14_1.mp3", image: "14_1.png" },
    { id: 2, phrase: "красный мак", audio: "14_2.mp3", image: "14_2.png" },
    { id: 3, phrase: "столовая вилка", audio: "14_3.mp3", image: "14_3.png" },
    { id: 4, phrase: "чайный пакетик", audio: "14_4.mp3", image: "14_4.png" },
  ]},
  { id: 15, phrases: [
    { id: 1, phrase: "шариковая ручка", audio: "15_1.mp3", image: "15_1.png" },
    { id: 2, phrase: "книжная полка", audio: "15_2.mp3", image: "15_2.png" },
    { id: 3, phrase: "простой карандаш", audio: "15_3.mp3", image: "15_3.png" },
    { id: 4, phrase: "шариковый дезодорант", audio: "15_4.mp3", image: "15_4.png" },
  ]},
];

