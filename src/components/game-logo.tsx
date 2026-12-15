import type { ReactNode } from 'react';
import Svg, { Circle, G, Path, Polygon, Rect, Text } from 'react-native-svg';

import { fonts } from '@/theme';

/**
 * Original logos for YapLive's games: coloured app-icon tiles drawn on a 64×64 grid.
 * Not based on any existing game's artwork.
 */
const RED = '#E53935';
const GREEN = '#43A047';
const BLUE = '#1E88E5';
const YELLOW = '#FDD835';
const INK = '#121212';

const logos: Record<string, ReactNode> = {
  ludo: (
    <>
      <Rect width={64} height={64} rx={14} fill="#F5F1E8" />
      <Rect x={6} y={6} width={22} height={22} rx={5} fill={RED} />
      <Rect x={36} y={6} width={22} height={22} rx={5} fill={GREEN} />
      <Rect x={6} y={36} width={22} height={22} rx={5} fill={BLUE} />
      <Rect x={36} y={36} width={22} height={22} rx={5} fill={YELLOW} />
      <Circle cx={17} cy={17} r={5} fill="#fff" />
      <Circle cx={47} cy={17} r={5} fill="#fff" />
      <Circle cx={17} cy={47} r={5} fill="#fff" />
      <Circle cx={47} cy={47} r={5} fill="#fff" />
      <Circle cx={17} cy={17} r={2.5} fill={RED} />
      <Circle cx={47} cy={47} r={2.5} fill="#C9A400" />
      <Polygon points="28,28 36,28 32,32" fill={GREEN} />
      <Polygon points="36,28 36,36 32,32" fill={YELLOW} />
      <Polygon points="28,36 36,36 32,32" fill={BLUE} />
      <Polygon points="28,28 28,36 32,32" fill={RED} />
    </>
  ),
  race: (
    <>
      <Rect width={64} height={64} rx={14} fill="#2B1B4A" />
      <Rect x={0} y={44} width={64} height={20} fill="#3A3A40" />
      <Path d="M4 54 h10 M22 54 h10 M40 54 h10 M58 54 h6" stroke="#F4F4F4" strokeWidth={2} />
      <Path d="M8 46 L8 24 Q8 20 12 20 L46 20 Q50 20 52 24 L58 34 L58 46 Z" fill="#F4C20D" stroke="#141414" strokeWidth={1.6} strokeLinejoin="round" />
      <Path d="M8 36 h50 M8 40 h50" stroke="#141414" strokeWidth={2} />
      <Path d="M12 24 h9 v8 h-9 z M24 24 h9 v8 h-9 z M36 24 h8 v8 h-8 z" fill="#BFE3F5" stroke="#141414" strokeWidth={1} />
      <Circle cx={18} cy={47} r={5} fill="#1E1E1E" stroke="#141414" strokeWidth={1} />
      <Circle cx={48} cy={47} r={5} fill="#1E1E1E" stroke="#141414" strokeWidth={1} />
      <Path d="M8 30 L0 27 L2 32 L0 37 L8 34 Z" fill="#FF7A2E" />
    </>
  ),
  snakes: (
    <>
      <Rect width={64} height={64} rx={14} fill="#FFF3D6" />
      <Rect x={8} y={8} width={12} height={12} fill="#F6D7A7" />
      <Rect x={32} y={8} width={12} height={12} fill="#F6D7A7" />
      <Rect x={20} y={20} width={12} height={12} fill="#F6D7A7" />
      <Rect x={44} y={20} width={12} height={12} fill="#F6D7A7" />
      <Rect x={8} y={32} width={12} height={12} fill="#F6D7A7" />
      <Rect x={32} y={32} width={12} height={12} fill="#F6D7A7" />
      <Rect x={20} y={44} width={12} height={12} fill="#F6D7A7" />
      <Rect x={44} y={44} width={12} height={12} fill="#F6D7A7" />
      <Path d="M12 50 L34 14 M20 54 L42 18" stroke="#9A5F2A" strokeWidth={3} strokeLinecap="round" />
      <Path d="M15 45 L23 50 M19 38 L27 43 M23 31 L31 36 M27 24 L35 29 M31 18 L38 22" stroke="#C58A4E" strokeWidth={2.5} strokeLinecap="round" />
      <Path d="M50 14 C34 20 58 32 42 40 C30 46 44 54 28 56" stroke={GREEN} strokeWidth={6} fill="none" strokeLinecap="round" />
      <Circle cx={50} cy={14} r={5} fill={GREEN} />
      <Circle cx={48.5} cy={12.5} r={1.3} fill="#fff" />
      <Circle cx={52} cy={12.5} r={1.3} fill="#fff" />
    </>
  ),
  whot: (
    <>
      <Rect width={64} height={64} rx={14} fill="#B3122E" />
      <Rect x={12} y={12} width={28} height={40} rx={5} fill="#7A0C1F" transform="rotate(-12 26 32)" />
      <G transform="rotate(9 36 32)">
        <Rect x={22} y={12} width={28} height={40} rx={5} fill="#fff" />
        <Circle cx={30} cy={22} r={4.5} fill="#B3122E" />
        <Path d="M36 28v9M31.5 32.5h9" stroke="#B3122E" strokeWidth={3} strokeLinecap="round" />
        <Polygon points="42,37 47.5,46 36.5,46" fill="#B3122E" />
      </G>
    </>
  ),
  'guess-song': (
    <>
      <Rect width={64} height={64} rx={14} fill="#6D28D9" />
      <Path d="M28 46V22l18-5v23" stroke="#fff" strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={23.5} cy={46} r={6} fill="#fff" />
      <Circle cx={41.5} cy={40} r={6} fill="#fff" />
      <Circle cx={16} cy={18} r={9} fill="#FFD21F" />
      <Text x={16} y={23} fontSize={14} fontFamily={fonts.displayHeavy} fill={INK} textAnchor="middle">
        ?
      </Text>
    </>
  ),
  draw: (
    <>
      <Rect width={64} height={64} rx={14} fill="#F97316" />
      <Rect x={9} y={10} width={40} height={32} rx={4} fill="#fff" />
      <Path d="M15 33c4-10 7-10 9-3s6 7 8-2 6-8 9-1" stroke={BLUE} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Path d="M34 50 L50 34 L56 40 L40 56 Z" fill="#FFD21F" />
      <Path d="M50 34 L53 31 L59 37 L56 40 Z" fill="#EC4899" />
      <Path d="M34 50 L40 56 L30.5 59.5 Z" fill="#F5D0A9" />
      <Path d="M30.5 59.5 L33 55.8 L34.4 57.4 Z" fill={INK} />
    </>
  ),
  'truth-dare': (
    <>
      <Rect width={64} height={64} rx={14} fill="#DB2777" />
      <G transform="rotate(-11 22 34)">
        <Rect x={9} y={16} width={25} height={35} rx={4} fill="#fff" />
        <Text x={21.5} y={41} fontSize={20} fontFamily={fonts.displayHeavy} fill="#DB2777" textAnchor="middle">
          T
        </Text>
      </G>
      <G transform="rotate(11 42 30)">
        <Rect x={30} y={12} width={25} height={35} rx={4} fill={INK} />
        <Text x={42.5} y={37} fontSize={20} fontFamily={fonts.displayHeavy} fill="#FFD21F" textAnchor="middle">
          D
        </Text>
      </G>
    </>
  ),
  'table-tennis': (
    <>
      <Rect width={64} height={64} rx={14} fill="#15803D" />
      <Path d="M32 4v56" stroke="#fff" strokeOpacity={0.35} strokeWidth={2} />
      <Rect x={4} y={4} width={56} height={56} rx={11} stroke="#fff" strokeOpacity={0.35} strokeWidth={2} fill="none" />
      <Path d="M34 37l10 10" stroke="#8B5A2B" strokeWidth={6} strokeLinecap="round" />
      <Circle cx={26} cy={29} r={12} fill={RED} />
      <Circle cx={26} cy={29} r={12} fill="none" stroke="#fff" strokeOpacity={0.25} strokeWidth={2} />
      <Circle cx={47} cy={17} r={5} fill="#fff" />
      <Path d="M40 12.5l-4-2M39 18h-4.5" stroke="#fff" strokeOpacity={0.6} strokeWidth={2} strokeLinecap="round" />
    </>
  ),
  trivia: (
    <>
      <Rect width={64} height={64} rx={14} fill="#2563EB" />
      <Rect x={10} y={10} width={40} height={32} rx={10} fill="#fff" />
      <Path d="M20 41l-4 11 12-10z" fill="#fff" />
      <Text x={30} y={35} fontSize={24} fontFamily={fonts.displayHeavy} fill="#2563EB" textAnchor="middle">
        ?
      </Text>
      <Path d="M48 28 L39 44 H45 L42 57 L54 39 H47.5 L51 28 Z" fill="#FFD21F" stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />
    </>
  ),
  arena: (
    <>
      <Rect width={64} height={64} rx={14} fill="#991B1B" />
      <Path d="M16 48 L45 19" stroke="#E5E7EB" strokeWidth={5} strokeLinecap="round" />
      <Path d="M48 48 L19 19" stroke="#E5E7EB" strokeWidth={5} strokeLinecap="round" />
      <Path d="M12 41 L23 52" stroke="#FFD21F" strokeWidth={4} strokeLinecap="round" />
      <Path d="M52 41 L41 52" stroke="#FFD21F" strokeWidth={4} strokeLinecap="round" />
      <Path d="M15 49 L9 55" stroke="#5B2A0A" strokeWidth={5} strokeLinecap="round" />
      <Path d="M49 49 L55 55" stroke="#5B2A0A" strokeWidth={5} strokeLinecap="round" />
    </>
  ),
  garden: (
    <>
      <Rect width={64} height={64} rx={14} fill="#CDEBC4" />
      <Path d="M0 46 Q32 38 64 46 V50 A14 14 0 0 1 50 64 H14 A14 14 0 0 1 0 50 Z" fill="#7A4E2D" />
      <Path d="M32 46 V27" stroke="#2E7D32" strokeWidth={3} strokeLinecap="round" />
      <Path d="M32 40 C24 40 21 34 21 31 C27 31 31 34 32 40 Z" fill="#43A047" />
      <Path d="M32 37 C39 37 43 32 43 29 C37 29 33 31 32 37 Z" fill="#66BB6A" />
      <Circle cx={32} cy={15} r={6} fill="#F06292" />
      <Circle cx={41} cy={21} r={6} fill="#F06292" />
      <Circle cx={37} cy={31} r={6} fill="#EC407A" />
      <Circle cx={27} cy={31} r={6} fill="#EC407A" />
      <Circle cx={23} cy={21} r={6} fill="#F06292" />
      <Circle cx={32} cy={23} r={5} fill="#FDD835" />
      <Circle cx={13} cy={52} r={2} fill="#A1887F" />
      <Circle cx={50} cy={55} r={2} fill="#A1887F" />
    </>
  ),
  harvest: (
    <>
      <Rect width={64} height={64} rx={14} fill="#F59E0B" />
      <Circle cx={50} cy={14} r={7} fill="#FDE68A" />
      <Path d="M0 36 Q32 28 64 36 V50 A14 14 0 0 1 50 64 H14 A14 14 0 0 1 0 50 Z" fill="#6D4C41" />
      <Path d="M4 46 Q32 39 60 46M6 56 Q32 49 58 56" stroke="#4E342E" strokeWidth={2.5} fill="none" strokeLinecap="round" />
      <Circle cx={24} cy={38} r={10} fill="#E53935" />
      <Circle cx={21} cy={35} r={3} fill="#EF9A9A" />
      <Path d="M24 28 l-5 -4 M24 28 l5 -4 M24 28 v-6" stroke="#2E7D32" strokeWidth={3} strokeLinecap="round" />
      <Path d="M44 30 L40 50 L48 50 Z" fill="#FB8C00" stroke="#E65100" strokeWidth={1.2} strokeLinejoin="round" />
      <Path d="M44 30 l-4 -7 M44 30 l0 -8 M44 30 l4 -7" stroke="#43A047" strokeWidth={2.5} strokeLinecap="round" />
    </>
  ),
  glam: (
    <>
      <Rect width={64} height={64} rx={14} fill="#9D174D" />
      <Circle cx={23} cy={38} r={14} fill="#FBCFE8" />
      <Circle cx={23} cy={38} r={10} fill="#F9A8D4" />
      <Circle cx={19} cy={34} r={3} fill="#FDF2F8" />
      <G transform="rotate(18 45 34)">
        <Rect x={39} y={30} width={12} height={22} rx={2} fill="#111827" />
        <Rect x={39} y={27} width={12} height={5} rx={1} fill="#D4AF37" />
        <Path d="M41 27 V16 L49 12 V27 Z" fill="#E11D48" />
      </G>
      <Path d="M50 52 l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5z" fill="#FFD21F" />
      <Path d="M12 10 l1 2.5 2.5 1 -2.5 1 -1 2.5 -1 -2.5 -2.5 -1 2.5 -1z" fill="#FBCFE8" />
    </>
  ),
};

/** Decorative: always placed inside an element that carries the game's name. */
export function GameLogo({ id, size = 48 }: { id: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      {logos[id] ?? logos.trivia}
    </Svg>
  );
}
