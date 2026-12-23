import type { ReactNode } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useColors } from '@/lib/theme';

/** Stroke icons drawn on a 24×24 grid, the same set as the mockups. */
const icons = {
  mail: (
    <>
      <Rect x={3} y={5} width={18} height={14} rx={2} />
      <Path d="m3.5 6.5 8.5 6 8.5-6" />
    </>
  ),
  trash: <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />,
  /** A soft, rounded house with an arched door (Home tab). */
  home: (
    <>
      <Path d="M3.5 10.4c0-.7.3-1.3.9-1.8l6.2-5a2.3 2.3 0 0 1 2.8 0l6.2 5c.6.5.9 1.1.9 1.8v8.3a2.8 2.8 0 0 1-2.8 2.8H6.3a2.8 2.8 0 0 1-2.8-2.8z" />
      <Path d="M9.6 21.5v-4.1a2.4 2.4 0 0 1 4.8 0v4.1" />
    </>
  ),
  games: (
    <>
      <Path d="M6 10h4M8 8v4M15 10.5h.01M18 12.5h.01" />
      <Path d="M7.5 5h9a5 5 0 0 1 4.9 6l-1 5a3 3 0 0 1-5.2 1.4L13.5 16h-3l-1.7 1.4A3 3 0 0 1 3.6 16l-1-5a5 5 0 0 1 4.9-6z" />
    </>
  ),
  calendar: (
    <>
      <Rect x={3} y={5} width={18} height={16} rx={2} />
      <Path d="M8 3v4M16 3v4M3 10h18" />
    </>
  ),
  compass: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="m15.5 8.5-2 5-5 2 2-5z" />
    </>
  ),
  user: (
    <>
      <Circle cx={12} cy={8} r={4} />
      <Path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  search: (
    <>
      <Circle cx={11} cy={11} r={7} />
      <Path d="m20 20-3.5-3.5" />
    </>
  ),
  chat: <Path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z" />,
  /** A soft, squarish speech bubble with its tail at the bottom left: the inbox. */
  inbox: <Path d="M8.5 4h7A5 5 0 0 1 20.5 9v4.5A5 5 0 0 1 15.5 18.5H10l-4.5 2.8.6-3.6A5 5 0 0 1 3.5 13.5V9A5 5 0 0 1 8.5 4z" />,
  eye: (
    <>
      <Path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <Circle cx={12} cy={12} r={3} />
    </>
  ),
  female: (
    <>
      <Circle cx={12} cy={9} r={5.5} />
      <Path d="M12 14.5V22M8.5 18.5h7" />
    </>
  ),
  male: (
    <>
      <Circle cx={10} cy={14} r={5.5} />
      <Path d="M14 10l6-6M15 4h5v5" />
    </>
  ),
  smile: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M8 14s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01" />
    </>
  ),
  utensils: <Path d="M7 2v20M4 2v6a3 3 0 0 0 6 0V2M17 22V2c-2 0-3.5 3-3.5 6.5S15 13 17 13" />,
  shirt: <Path d="M8 3 3.5 6l2 4.5L8 9.5V21h8V9.5l2.5 1L20.5 6 16 3c0 2-1.8 3.2-4 3.2S8 5 8 3z" />,
  ball: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="m12 8 3.6 2.6-1.4 4.2H9.8l-1.4-4.2zM12 3v5M20.6 9.3l-5 1.3M17.3 19.3l-3.1-4.5M6.7 19.3l3.1-4.5M3.4 9.3l5 1.3" />
    </>
  ),
  plane: <Path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2a1 1 0 0 0-1.1.5l-.3.5a1 1 0 0 0 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3a1 1 0 0 0 1.3.3l.5-.3a1 1 0 0 0 .5-1.1z" />,
  laptop: <Path d="M4 5h16v10H4zM2 19h20" />,
  palette: (
    <>
      <Path d="M12 3a9 9 0 0 0 0 18c.9 0 1.5-.7 1.5-1.5 0-.4-.2-.8-.4-1.1-.3-.3-.4-.6-.4-1 0-.8.7-1.4 1.5-1.4H16a5 5 0 0 0 5-5c0-4.4-4-8-9-8z" />
      <Circle cx={7.5} cy={11} r={1} />
      <Circle cx={10.5} cy={7} r={1} />
      <Circle cx={15} cy={7.5} r={1} />
    </>
  ),
  book: <Path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />,
  dumbbell: <Path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11" />,
  film: <Path d="M3 4h18v16H3zM7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4" />,
  paw: (
    <>
      <Circle cx={8.5} cy={6.5} r={1.8} />
      <Circle cx={15.5} cy={6.5} r={1.8} />
      <Circle cx={5} cy={11} r={1.6} />
      <Circle cx={19} cy={11} r={1.6} />
      <Path d="M12 11.5c-3 0-5 3.5-5 5.7C7 19.4 9 20 12 20s5-.6 5-2.8c0-2.2-2-5.7-5-5.7z" />
    </>
  ),
  car: (
    <>
      <Path d="M3 16v-3l2-5a2 2 0 0 1 1.9-1.3h10.2A2 2 0 0 1 19 8l2 5v3zM3 13h18" />
      <Circle cx={7.5} cy={17.5} r={1.5} />
      <Circle cx={16.5} cy={17.5} r={1.5} />
    </>
  ),
  briefcase: <Path d="M3 7h18v13H3zM8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18" />,
  cap: <Path d="M22 9 12 4 2 9l10 5zM6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5M22 9v5" />,
  leaf: <Path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10zM2 21c0-3 1.9-5.4 5.1-6" />,
  news: <Path d="M4 4h13v16H6a2 2 0 0 1-2-2zM17 8h3v10a2 2 0 0 1-2 2M8 8h5M8 12h5M8 16h3" />,
  eyeOff: (
    <>
      <Path d="M3 3l18 18" />
      <Path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.8 9.8 0 0 0 5.4-1.6" />
      <Path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </>
  ),
  video: (
    <>
      <Rect x={2} y={6} width={14} height={12} rx={2} />
      <Path d="m16 10 6-3v10l-6-3" />
    </>
  ),
  users: (
    <>
      <Circle cx={9} cy={8} r={3.5} />
      <Path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6" />
    </>
  ),
  pin: (
    <>
      <Path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z" />
      <Circle cx={12} cy={9} r={2.5} />
    </>
  ),
  gift: (
    <>
      <Rect x={3} y={8} width={18} height={5} rx={1} />
      <Path d="M5 13v8h14v-8M12 8v13M12 8S10.5 3 8 4s0 4 4 4zM12 8s1.5-5 4-4 0 4-4 4z" />
    </>
  ),
  x: <Path d="M6 6l12 12M18 6 6 18" />,
  mic: (
    <>
      <Rect x={9} y={3} width={6} height={11} rx={3} />
      <Path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </>
  ),
  share: <Path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v13M7 8l5-5 5 5" />,
  plus: <Path d="M12 5v14M5 12h14" />,
  globe: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </>
  ),
  trophy: <Path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 21h6M10 17h4v4h-4z" />,
  clock: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 7v5l3 2" />
    </>
  ),
  verified: (
    <>
      <Path d="M12 2.5l2.3 1.7 2.9-.1 1 2.7 2.4 1.6-.8 2.8.8 2.8-2.4 1.6-1 2.7-2.9-.1L12 21.5l-2.3-1.7-2.9.1-1-2.7-2.4-1.6.8-2.8-.8-2.8 2.4-1.6 1-2.7 2.9.1z" />
      <Path d="m8.7 12 2.2 2.2 4.4-4.6" />
    </>
  ),
  flip: (
    <>
      <Path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z" />
      <Path d="M9 13.5a3 3 0 0 1 5.4-1.8M15 13.5a3 3 0 0 1-5.4 1.8M14.6 10v1.8h-1.8M9.4 17v-1.8h1.8" />
    </>
  ),
  sparkle: (
    <>
      <Path d="M11 3l1.8 4.7 4.7 1.8-4.7 1.8L11 16l-1.8-4.7L4.5 9.5l4.7-1.8z" />
      <Path d="M18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
    </>
  ),
  wand: <Path d="m4 20 11-11M14 5l1-2 1 2 2 1-2 1-1 2-1-2-2-1zM19 11l.6 1.4L21 13l-1.4.6L19 15l-.6-1.4L17 13l1.4-.6z" />,
  music: (
    <>
      <Path d="M9 18V5l12-2v13" />
      <Circle cx={6} cy={18} r={3} />
      <Circle cx={18} cy={16} r={3} />
    </>
  ),
  question: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M9.5 9.5a2.5 2.5 0 0 1 4.9.7c0 1.7-2.4 2.3-2.4 3.8M12 17h.01" />
    </>
  ),
  dice: (
    <>
      <Rect x={4} y={4} width={16} height={16} rx={3} />
      <Path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" strokeWidth={2.6} />
    </>
  ),
  cards: (
    <>
      <Rect x={3} y={7} width={11} height={14} rx={2} />
      <Path d="M8 4h11a2 2 0 0 1 2 2v12" />
      <Circle cx={8.5} cy={14} r={2} />
    </>
  ),
  pencil: <Path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  flame: <Path d="M12 22a7 7 0 0 0 7-7c0-4-3-6-4-9-1 2-2 3-3.5 3.5C11 7 11 5 10 3 7 6 5 9.5 5 15a7 7 0 0 0 7 7z" />,
  paddle: (
    <>
      <Circle cx={9.5} cy={9.5} r={6} />
      <Path d="m13.8 13.8 5.7 5.7a1.5 1.5 0 0 1-2.1 2.1l-5.7-5.7" />
      <Circle cx={19} cy={5} r={2} />
    </>
  ),
  swords: <Path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M9.5 6.5 14 2h3v3l-4.5 4.5M5 14l-2 2 3 3 2-2" />,
  chevron: <Path d="m9 6 6 6-6 6" />,
  chevronDown: <Path d="m6 9 6 6 6-6" />,
  back: <Path d="m15 6-6 6 6 6" />,
  lock: (
    <>
      <Rect x={4} y={11} width={16} height={10} rx={2} />
      <Path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </>
  ),
  settings: (
    <>
      <Circle cx={12} cy={12} r={3} />
      <Path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>
  ),
  wallet: (
    <>
      <Path d="M3 7a2 2 0 0 1 2-2h13v4" />
      <Rect x={3} y={7} width={18} height={13} rx={2} />
      <Path d="M16 13.5h.01" strokeWidth={3} />
    </>
  ),
  shield: <Path d="M12 3 4.5 6v6c0 4.5 3.2 8 7.5 9 4.3-1 7.5-4.5 7.5-9V6zM9 12l2 2 4-4" />,
  phone: <Rect x={7} y={2.5} width={10} height={19} rx={2.5} />,
  send: <Path d="M21 3 10 14M21 3l-7 18-4-7-7-4z" />,
  heart: <Path d="M12 20s-8-4.8-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6.2-8 11-8 11z" />,
  /** Reply: an arrow curving back. */
  reply: <Path d="M9 15 4 10l5-5M4 10h10a6 6 0 0 1 6 6v3" />,
  play: <Path d="M7 4.5v15l12-7.5z" />,
  pause: <Path d="M7 5h3v14H7zM14 5h3v14h-3z" />,
  /** A live signal: a dot with waves on both sides. */
  live: (
    <>
      <Circle cx={12} cy={12} r={2} />
      <Path d="M7.8 16.2a6 6 0 0 1 0-8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 19.1a10 10 0 0 1 0-14.2M19.1 4.9a10 10 0 0 1 0 14.2" />
    </>
  ),
  image: (
    <>
      <Rect x={3} y={4} width={18} height={16} rx={2} />
      <Circle cx={9} cy={10} r={2} />
      <Path d="m21 16-5-5-9 9" />
    </>
  ),
  bell: <Path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0" />,
  'bell-off': <Path d="M8.7 3A6 6 0 0 1 18 8c0 2.6.4 4.6 1 6M17 17H3s3-2 3-9c0-.8.1-1.5.4-2.2M10.3 21a1.9 1.9 0 0 0 3.4 0M3 3l18 18" />,
  more: (
    <>
      <Circle cx={5} cy={12} r={1} />
      <Circle cx={12} cy={12} r={1} />
      <Circle cx={19} cy={12} r={1} />
    </>
  ),
  check: <Path d="m5 12.5 4.5 4.5L19 7.5" />,
  camera: (
    <>
      <Path d="M3 8a2 2 0 0 1 2-2h2.5l1.5-2h6l1.5 2H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <Circle cx={12} cy={13} r={3.5} />
    </>
  ),
  ticket: <Path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4zM14 6v2M14 11v2M14 16v2" />,
  /** Houses are communities: a group of three, one in front. */
  house: (
    <>
      <Circle cx={12} cy={8} r={3} />
      <Path d="M6 20v-1a6 6 0 0 1 12 0v1" />
      <Circle cx={5} cy={10} r={2} />
      <Path d="M1.5 19v-.5A3.5 3.5 0 0 1 5 15" />
      <Circle cx={19} cy={10} r={2} />
      <Path d="M22.5 19v-.5A3.5 3.5 0 0 0 19 15" />
    </>
  ),
  poll: <Path d="M5 20V10M12 20V4M19 20v-7" />,
  flag: <Path d="M5 21V4M5 4h11l-2 4 2 4H5" />,
  block: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="m5.6 5.6 12.8 12.8" />
    </>
  ),
  link: <Path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
  logout: <Path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10" />,
  help: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.5v.7M12 17h.01" />
    </>
  ),
  crown: <Path d="m3 8 4.5 4L12 5l4.5 7L21 8l-2 11H5z" />,
  sliders: <Path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4" />,
  map: <Path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5zM9 4v13.5M15 6.5V20" />,
  bolt: <Path d="M13 2 4 14h7l-1 8 9-12h-7z" />,
  trend: <Path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
  info: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 11v6M12 7.5h.01" />
    </>
  ),
  edit: <Path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4" />,
  bank: <Path d="M3 10h18L12 4zM5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18" />,
  copy: (
    <>
      <Rect x={8} y={8} width={12} height={12} rx={2} />
      <Path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </>
  ),
  'arrow-up': <Path d="M12 19V5M5 12l7-7 7 7" />,
  'arrow-down': <Path d="M12 5v14M5 12l7 7 7-7" />,
  'mic-off': <Path d="M9 9v2a3 3 0 0 0 5.1 2.1M15 9.3V5a3 3 0 0 0-5.9-.7M19 11a7 7 0 0 1-1.2 3.9M5 11a7 7 0 0 0 11.2 5.6M12 18v3M3 3l18 18" />,
  star: <Path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z" />,
  moon: <Path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />,
  volume: <Path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />,
  'volume-off': <Path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9.5l5 5M21 9.5l-5 5" />,
  sun: (
    <>
      <Circle cx={12} cy={12} r={4} />
      <Path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof icons;

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  /** Paints the shape in the same colour, for solid icons like a lightning bolt. */
  filled?: boolean;
};

export function Icon({ name, size = 22, color, strokeWidth = 1.8, filled }: Props) {
  const colors = useColors();
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? (color ?? colors.text) : 'none'}
      stroke={color ?? colors.text}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round">
      {icons[name]}
    </Svg>
  );
}
