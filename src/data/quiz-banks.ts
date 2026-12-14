import type { QuizQuestion } from '@/lib/games/quiz';

/** Trivia Clash questions. First option is the right answer. */
export const triviaBank: QuizQuestion[] = [
  { id: 't1', prompt: 'What is the capital of Ghana?', options: ['Accra', 'Kumasi', 'Tamale', 'Takoradi'] },
  { id: 't2', prompt: 'Mount Kilimanjaro is in which country?', options: ['Tanzania', 'Kenya', 'Uganda', 'Ethiopia'] },
  { id: 't3', prompt: 'Which is the longest river in Africa?', options: ['Nile', 'Congo', 'Niger', 'Zambezi'] },
  { id: 't4', prompt: 'What is Kenya’s currency called?', options: ['Shilling', 'Naira', 'Cedi', 'Rand'] },
  { id: 't5', prompt: 'Which is the largest country in Africa by area?', options: ['Algeria', 'Nigeria', 'DR Congo', 'Sudan'] },
  { id: 't6', prompt: 'Amapiano started in which country?', options: ['South Africa', 'Nigeria', 'Ghana', 'Kenya'] },
  { id: 't7', prompt: 'What is the capital of Senegal?', options: ['Dakar', 'Saint-Louis', 'Thiès', 'Bamako'] },
  { id: 't8', prompt: 'Who won the 2023 Africa Cup of Nations, played in early 2024?', options: ['Côte d’Ivoire', 'Nigeria', 'Senegal', 'Egypt'] },
  { id: 't9', prompt: 'Who wrote “Things Fall Apart”?', options: ['Chinua Achebe', 'Wole Soyinka', 'Ngũgĩ wa Thiong’o', 'Chimamanda Ngozi Adichie'] },
  { id: 't10', prompt: 'Fela Kuti pioneered which genre?', options: ['Afrobeat', 'Highlife', 'Jùjú', 'Fuji'] },
  { id: 't11', prompt: 'Which ocean lies to the east of Africa?', options: ['Indian Ocean', 'Atlantic Ocean', 'Pacific Ocean', 'Arctic Ocean'] },
  { id: 't12', prompt: 'What is the capital of Rwanda?', options: ['Kigali', 'Butare', 'Kampala', 'Gisenyi'] },
  { id: 't13', prompt: 'What is the capital of Ethiopia?', options: ['Addis Ababa', 'Gondar', 'Asmara', 'Dire Dawa'] },
  { id: 't14', prompt: 'How many players does each football team have on the pitch?', options: ['11', '10', '9', '12'] },
  { id: 't15', prompt: 'Which planet is called the Red Planet?', options: ['Mars', 'Venus', 'Jupiter', 'Mercury'] },
  { id: 't16', prompt: 'Who sang “Sweet Mother”?', options: ['Prince Nico Mbarga', 'Fela Kuti', 'King Sunny Adé', 'Oliver De Coque'] },
  { id: 't17', prompt: 'How many countries are in Africa?', options: ['54', '48', '52', '56'] },
  { id: 't18', prompt: 'Nollywood is the film industry of which country?', options: ['Nigeria', 'Ghana', 'Kenya', 'South Africa'] },
  { id: 't19', prompt: 'Which Burna Boy album won a Grammy in 2021?', options: ['Twice as Tall', 'African Giant', 'Love, Damini', 'Outside'] },
  { id: 't20', prompt: 'Lake Victoria is shared by Uganda, Kenya and which other country?', options: ['Tanzania', 'Rwanda', 'Burundi', 'Ethiopia'] },
];

/** Guess the Song. The demo shows clues; the real game plays a licensed 10-second clip. */
const songs: { title: string; artist: string; year: number; clue: string }[] = [
  { title: 'Essence', artist: 'Wizkid ft. Tems', year: 2020, clue: '🌸✨' },
  { title: 'Last Last', artist: 'Burna Boy', year: 2022, clue: '🍷💔' },
  { title: 'Calm Down', artist: 'Rema', year: 2022, clue: '😮‍💨🧘' },
  { title: 'Jerusalema', artist: 'Master KG ft. Nomcebo Zikode', year: 2019, clue: '💃🕊️' },
  { title: 'Love Nwantiti', artist: 'CKay', year: 2019, clue: '💘🌍' },
  { title: 'Fall', artist: 'Davido', year: 2017, clue: '🍂⬇️' },
  { title: 'Water', artist: 'Tyla', year: 2023, clue: '💧🌊' },
  { title: 'Rush', artist: 'Ayra Starr', year: 2022, clue: '🏃‍♀️💨' },
  { title: 'Buga', artist: 'Kizz Daniel ft. Tekno', year: 2022, clue: '🕺💪' },
  { title: 'Peru', artist: 'Fireboy DML', year: 2021, clue: '✈️🌎' },
  { title: 'Terminator', artist: 'Asake', year: 2022, clue: '🤖🔥' },
  { title: 'Ku Lo Sa', artist: 'Oxlade', year: 2022, clue: '🏃‍♂️❌' },
];

export const songBank: QuizQuestion[] = songs.map((s, i) => ({
  id: `s${i}`,
  prompt: 'Name this song',
  options: [s.title, songs[(i + 3) % songs.length].title, songs[(i + 5) % songs.length].title, songs[(i + 8) % songs.length].title],
  clue: s.clue,
  meta: String(s.year),
  hint: s.artist,
}));
