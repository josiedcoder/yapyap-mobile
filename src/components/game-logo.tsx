import type { ReactNode } from 'react';
import Svg, { Circle, Ellipse, G, Path, Polygon, Rect, Text } from 'react-native-svg';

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
  chess: (
    <>
      <Rect width={64} height={64} rx={14} fill="#6B4A32" />
      <Rect x={8} y={8} width={48} height={48} rx={6} fill="#EEDCBC" />
      <Path d="M8 14 A6 6 0 0 1 14 8 H20 V20 H8 Z M32 8 H44 V20 H32 Z M20 20 H32 V32 H20 Z M44 20 H56 V32 H44 Z M8 32 H20 V44 H8 Z M32 32 H44 V44 H32 Z M20 44 H32 V56 H20 Z M44 44 H56 V50 A6 6 0 0 1 50 56 H44 Z" fill="#B07D55" />
      <G transform="translate(9 6) scale(1.15)">
        <Path
          d="M12 33 C12 27 15 24 17 21 C14 21 11 22 9.5 20.5 C8 19 8.5 16.5 10.5 15 L16.5 9.5 C17.5 7.5 18.5 6 20 4 L22 8 C27 9 30.5 14 30.5 20 C30.5 26 28.5 29.5 28 33 Z"
          fill="#2B2622"
          stroke="#FBF7EE"
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
        <Rect x={9} y={32.5} width={22} height={4} rx={1.6} fill="#2B2622" stroke="#FBF7EE" strokeWidth={1.6} />
        <Circle cx={18.5} cy={12} r={1.3} fill="#FBF7EE" />
      </G>
    </>
  ),
  checkers: (
    <>
      <Rect width={64} height={64} rx={14} fill="#3F6B4A" />
      <Path d="M0 14 A14 14 0 0 1 14 0 H16 V16 H0 Z M32 0 H48 V16 H32 Z M16 16 H32 V32 H16 Z M48 16 H64 V32 H48 Z M0 32 H16 V48 H0 Z M32 32 H48 V48 H32 Z M16 48 H32 V64 H16 Z M48 48 H64 V50 A14 14 0 0 1 50 64 H48 Z" fill="#F1E3C6" />
      <Circle cx={26} cy={42} r={13} fill="#1E1B19" stroke="#5A524C" strokeWidth={2} />
      <Circle cx={26} cy={42} r={8} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth={1.5} />
      <Circle cx={39} cy={27} r={13} fill="#B71C2E" />
      <Circle cx={39} cy={23} r={13} fill="#E5243F" stroke="#FF8A9A" strokeWidth={2} />
      <Path d="M31.5 26 L33.5 17.5 L36.5 21 L39 15.5 L41.5 21 L44.5 17.5 L46.5 26 Z" fill="#F6D446" />
    </>
  ),
  penalty: (
    <>
      <Rect width={64} height={64} rx={14} fill="#2E7D3F" />
      <Rect x={0} y={40} width={64} height={24} fill="#348A46" />
      <Path d="M9 40 V12 H55 V40" stroke="#fff" strokeWidth={4} fill="none" strokeLinejoin="round" />
      <Path d="M15 14 V40 M21 14 V40 M27 14 V40 M33 14 V40 M39 14 V40 M45 14 V40 M51 14 V40 M11 20 H53 M11 26 H53 M11 32 H53" stroke="rgba(255,255,255,0.3)" strokeWidth={1} />
      <Circle cx={44} cy={22} r={7.5} fill="#fff" stroke={INK} strokeWidth={1.2} />
      <Polygon points="44,18.5 47.3,20.9 46,24.8 42,24.8 40.7,20.9" fill={INK} />
      <Path d="M30 56 Q36 36 40 27" stroke="#FFD21F" strokeWidth={2} strokeDasharray="3 3" fill="none" strokeLinecap="round" />
      <Circle cx={30} cy={57} r={2.5} fill="#fff" />
    </>
  ),
  basketball: (
    <>
      <Rect width={64} height={64} rx={14} fill="#1B2A52" />
      <Rect x={30} y={8} width={26} height={18} rx={2} fill="rgba(255,255,255,0.85)" />
      <Rect x={38} y={14} width={10} height={8} fill="none" stroke="#E5243F" strokeWidth={1.6} />
      <Path d="M34 26 H52" stroke="#F05A1A" strokeWidth={3} strokeLinecap="round" />
      <Path d="M35 27 L38 38 M41 27 L42 38 M47 27 L46 38 M51 27 L48 38 M37 33 H49" stroke="#fff" strokeWidth={1.2} />
      <Circle cx={20} cy={40} r={12} fill="#E8742A" />
      <Path d="M8 40 H32 M20 28 V52 M11.5 31.5 Q18 40 11.5 48.5 M28.5 31.5 Q22 40 28.5 48.5" stroke="#3A1A08" strokeWidth={1.4} fill="none" />
      <Circle cx={16} cy={35} r={3.5} fill="#fff" opacity={0.25} />
      <Path d="M26 22 Q30 10 40 18" stroke="#F6D446" strokeWidth={2} strokeDasharray="3 3" fill="none" strokeLinecap="round" />
    </>
  ),
  pool: (
    <>
      <Rect width={64} height={64} rx={14} fill="#0E6B4A" />
      <Rect x={4} y={4} width={56} height={56} rx={11} fill="none" stroke="#5A3416" strokeWidth={4} />
      <Circle cx={8} cy={8} r={4} fill="#050505" />
      <Circle cx={56} cy={56} r={4} fill="#050505" />
      <Circle cx={27} cy={30} r={8} fill="#F6D446" />
      <Circle cx={41} cy={30} r={8} fill="#E5243F" />
      <Circle cx={34} cy={42} r={9} fill="#121212" />
      <Circle cx={34} cy={42} r={4.2} fill="#fff" />
      <Text x={34} y={44.6} fontSize={6.5} fontFamily={fonts.displayHeavy} fill={INK} textAnchor="middle">8</Text>
      <Circle cx={31} cy={39} r={2} fill="#fff" opacity={0.35} />
      <Path d="M8 58 L24 47" stroke="#E8C79A" strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  golf: (
    <>
      <Rect width={64} height={64} rx={14} fill="#7CC4F0" />
      <Path d="M0 38 Q32 28 64 38 V50 A14 14 0 0 1 50 64 H14 A14 14 0 0 1 0 50 Z" fill="#3FA55B" />
      <Path d="M0 46 Q32 37 64 46" stroke="#58BE72" strokeWidth={3} fill="none" />
      <Ellipse cx={40} cy={42} rx={6} ry={2.4} fill="#0C2614" />
      <Path d="M40 42 V12" stroke="#fff" strokeWidth={2} />
      <Path d="M40 12 L54 17 L40 22 Z" fill="#E5243F" />
      <Circle cx={22} cy={50} r={4.5} fill="#fff" />
      <Circle cx={21} cy={49} r={1.4} fill="#E0E0E0" />
    </>
  ),
  bowling: (
    <>
      <Rect width={64} height={64} rx={14} fill="#3A1E5C" />
      <Path d="M18 56 C14 46 20 40 18 32 C16 26 16 20 20 16 C24 20 24 26 22 32 C20 40 26 46 22 56 Z" fill="#fff" />
      <Path d="M17 26 H23 M16.8 29 H23.2" stroke="#E5243F" strokeWidth={1.6} />
      <Path d="M34 56 C30 46 36 40 34 32 C32 26 32 20 36 16 C40 20 40 26 38 32 C36 40 42 46 38 56 Z" fill="#fff" transform="rotate(16 36 56)" />
      <Circle cx={45} cy={46} r={11} fill="#2F7FE0" />
      <Circle cx={41} cy={42} r={1.8} fill="#0B2A52" />
      <Circle cx={46} cy={40} r={1.8} fill="#0B2A52" />
      <Circle cx={44} cy={46} r={2} fill="#0B2A52" />
      <Circle cx={41} cy={40} r={3} fill="#fff" opacity={0.2} />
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
