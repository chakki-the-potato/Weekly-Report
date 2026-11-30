export type FruitTexture = 'bloom' | 'dots' | 'sheen' | 'fuzz' | 'cleft' | 'blush' | 'fibers' | 'spikes';
export type FruitTopper = 'crown' | 'nub' | 'stem' | 'leaf' | 'none';

export interface FruitSkin {
  readonly name: string;
  readonly body: string;
  readonly outline: string;
  readonly texture: FruitTexture;
  readonly topper: FruitTopper;
}

const FRUITS: readonly FruitSkin[] = [
  { name: '블루베리', body: '#5B6FD6', outline: '#36428F', texture: 'bloom', topper: 'crown' },
  { name: '라임', body: '#8CCF4D', outline: '#4A8420', texture: 'dots', topper: 'nub' },
  { name: '자두', body: '#B23A64', outline: '#6B1D3A', texture: 'sheen', topper: 'stem' },
  { name: '키위', body: '#9A7447', outline: '#5A4123', texture: 'fuzz', topper: 'none' },
  { name: '레몬', body: '#F2D13A', outline: '#A3850F', texture: 'dots', topper: 'nub' },
  { name: '오렌지', body: '#F39A2E', outline: '#A25A0B', texture: 'dots', topper: 'leaf' },
  { name: '복숭아', body: '#F6A38E', outline: '#B95A47', texture: 'cleft', topper: 'leaf' },
  { name: '청사과', body: '#A8D65A', outline: '#5A8A1F', texture: 'sheen', topper: 'leaf' },
  { name: '망고', body: '#F6B73C', outline: '#A96B0E', texture: 'blush', topper: 'stem' },
  { name: '석류', body: '#C9343F', outline: '#78161F', texture: 'sheen', topper: 'crown' },
  { name: '코코넛', body: '#7A5537', outline: '#432E1B', texture: 'fibers', topper: 'none' },
  { name: '두리안', body: '#B5A642', outline: '#6A5F1D', texture: 'spikes', topper: 'stem' },
];

export function fruitOf(level: number): FruitSkin {
  return FRUITS[(level - 1) % FRUITS.length];
}
