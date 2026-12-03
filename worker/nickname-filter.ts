const BANNED_WORDS: readonly string[] = [
  '씨발',
  '시발',
  'ㅅㅂ',
  '병신',
  '개새끼',
  '좆',
  '지랄',
  '염병',
  '니미',
  'fuck',
  'shit',
  'bitch',
  'cunt',
  'asshole',
  'nigger',
  'faggot',
];

const WHITESPACE = /\s+/g;

export function containsBannedWord(nickname: string): boolean {
  const compact = nickname.toLowerCase().replace(WHITESPACE, '');
  return BANNED_WORDS.some((word: string) => compact.includes(word));
}
