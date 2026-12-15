import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg';

/**
 * YapLive's own cartoon fighters. A pose is a set of joint positions on a
 * 100 × 140 grid, facing right; the body is drawn from tapered, shaded limb
 * shapes around those joints, so any new move is just new joint positions.
 * Motion (blending poses over time) lives in fighter-motion.ts.
 */

export type P = [number, number];
export type Joints = {
  head: P;
  shoulder: P;
  hip: P;
  fElbow: P;
  fHand: P;
  bElbow: P;
  bHand: P;
  fKnee: P;
  fFoot: P;
  bKnee: P;
  bFoot: P;
  /** Head tilt in degrees (body lean plus head angle). */
  tilt?: number;
};

export type Look = {
  name: string;
  skin: string;
  skinShade: string;
  top: string;
  topShade: string;
  shorts: string;
  trim: string;
  glove: string;
  gloveShade: string;
  shoe: string;
  hair: 'flattop' | 'locs';
  hairColor: string;
  beard?: boolean;
  band?: string;
};

export const looks: Record<'blaze' | 'storm', Look> = {
  blaze: {
    name: 'Blaze',
    skin: '#8A5636',
    skinShade: '#6A3F25',
    top: '#2F7FE0',
    topShade: '#1F5BAA',
    shorts: '#173E7A',
    trim: '#F08A24',
    glove: '#2F7FE0',
    gloveShade: '#1A4F9A',
    shoe: '#F4F4F4',
    hair: 'flattop',
    hairColor: '#17110D',
    beard: true,
  },
  storm: {
    name: 'Storm',
    skin: '#5E3A24',
    skinShade: '#462A19',
    top: '#E2483D',
    topShade: '#B3322A',
    shorts: '#6E1212',
    trim: '#2EC4B6',
    glove: '#E2483D',
    gloveShade: '#9E2620',
    shoe: '#1E1E1E',
    hair: 'locs',
    hairColor: '#1B120C',
    band: '#2EC4B6',
  },
};

export type Expression = 'focus' | 'attack' | 'hurt' | 'dazed' | 'win';

const INK = '#1A0F0A';
const OUTLINE = 1.4;

const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]];
const len = (v: P) => Math.hypot(v[0], v[1]) || 1;

/** A limb segment that tapers from r1 to r2, with rounded ends. */
function capsule(a: P, b: P, r1: number, r2: number) {
  const d = sub(b, a);
  const l = len(d);
  const nx = -d[1] / l;
  const ny = d[0] / l;
  const a1: P = [a[0] + nx * r1, a[1] + ny * r1];
  const b1: P = [b[0] + nx * r2, b[1] + ny * r2];
  const b2: P = [b[0] - nx * r2, b[1] - ny * r2];
  const a2: P = [a[0] - nx * r1, a[1] - ny * r1];
  return `M${a1[0]} ${a1[1]} L${b1[0]} ${b1[1]} A${r2} ${r2} 0 0 0 ${b2[0]} ${b2[1]} L${a2[0]} ${a2[1]} A${r1} ${r1} 0 0 0 ${a1[0]} ${a1[1]} Z`;
}

function Bone({ a, b, r1, r2, fill, shade }: { a: P; b: P; r1: number; r2: number; fill: string; shade?: string }) {
  const d = sub(b, a);
  const l = len(d);
  // A soft highlight on the side facing the light (top-left).
  const off: P = [(-d[1] / l) * (d[0] > 0 ? -1 : 1) * r1 * 0.35, (d[0] / l) * (d[0] > 0 ? -1 : 1) * r1 * 0.35];
  return (
    <>
      <Path d={capsule(a, b, r1, r2)} fill={fill} stroke={INK} strokeWidth={OUTLINE} strokeLinejoin="round" />
      {shade && <Path d={capsule([a[0] + off[0], a[1] + off[1]], [b[0] + off[0], b[1] + off[1]], r1 * 0.42, r2 * 0.42)} fill={shade} opacity={0.35} />}
    </>
  );
}

function Glove({ elbow, hand, look }: { elbow: P; hand: P; look: Look }) {
  const d = sub(hand, elbow);
  const l = len(d);
  const ux = d[0] / l;
  const uy = d[1] / l;
  const cuff: P = [hand[0] - ux * 5, hand[1] - uy * 5];
  return (
    <>
      <Path d={capsule(cuff, [hand[0] - ux * 2.5, hand[1] - uy * 2.5], 3.6, 3.6)} fill="#F4F4F4" stroke={INK} strokeWidth={1.1} />
      <Circle cx={hand[0] + ux * 1.5} cy={hand[1] + uy * 1.5} r={6} fill={look.glove} stroke={INK} strokeWidth={OUTLINE} />
      <Circle cx={hand[0] + ux * 1.5 - 2} cy={hand[1] + uy * 1.5 - 2.4} r={2.4} fill="#fff" opacity={0.35} />
      <Circle cx={hand[0] - uy * 4.5} cy={hand[1] + ux * 4.5} r={2.6} fill={look.gloveShade} stroke={INK} strokeWidth={1} />
    </>
  );
}

function Shoe({ knee, foot, look }: { knee: P; foot: P; look: Look }) {
  const d = sub(foot, knee);
  const angle = (Math.atan2(d[1], d[0]) * 180) / Math.PI - 90;
  return (
    <G transform={`rotate(${angle} ${foot[0]} ${foot[1]})`}>
      <Path d={`M${foot[0] - 5} ${foot[1] - 3} Q${foot[0] - 6} ${foot[1] + 4} ${foot[0]} ${foot[1] + 4} L${foot[0] + 8} ${foot[1] + 4} Q${foot[0] + 11} ${foot[1] + 3} ${foot[0] + 9} ${foot[1] - 1} L${foot[0] + 3} ${foot[1] - 4} Z`} fill={look.shoe} stroke={INK} strokeWidth={OUTLINE} strokeLinejoin="round" />
      <Path d={`M${foot[0] - 5} ${foot[1] + 2.6} L${foot[0] + 10} ${foot[1] + 2.6}`} stroke={look.trim} strokeWidth={1.4} />
    </G>
  );
}

function Leg({ hip, knee, foot, look, back }: { hip: P; knee: P; foot: P; look: Look; back?: boolean }) {
  const skin = back ? look.skinShade : look.skin;
  const thighEnd: P = [hip[0] + (knee[0] - hip[0]) * 0.55, hip[1] + (knee[1] - hip[1]) * 0.55];
  return (
    <>
      <Bone a={knee} b={foot} r1={4.6} r2={3.5} fill={skin} shade={back ? undefined : look.skinShade} />
      <Bone a={hip} b={knee} r1={6.6} r2={4.9} fill={skin} shade={back ? undefined : look.skinShade} />
      <Path d={capsule(hip, thighEnd, 7.6, 6.6)} fill={look.shorts} stroke={INK} strokeWidth={OUTLINE} />
      <Path d={band(hip, thighEnd, 6.4)} stroke={look.trim} strokeWidth={2.4} strokeLinecap="round" />
      <Shoe knee={knee} foot={foot} look={look} />
    </>
  );
}

/** A stripe across a limb at its end point (the hem of the shorts). */
function band(a: P, b: P, half: number) {
  const d = sub(b, a);
  const l = len(d);
  const nx = (-d[1] / l) * half;
  const ny = (d[0] / l) * half;
  const c: P = [b[0] - (d[0] / l) * 1.6, b[1] - (d[1] / l) * 1.6];
  return `M${c[0] + nx} ${c[1] + ny} L${c[0] - nx} ${c[1] - ny}`;
}

function Arm({ shoulder, elbow, hand, look, back }: { shoulder: P; elbow: P; hand: P; look: Look; back?: boolean }) {
  const skin = back ? look.skinShade : look.skin;
  return (
    <>
      <Bone a={shoulder} b={elbow} r1={4.9} r2={3.9} fill={skin} shade={back ? undefined : look.skinShade} />
      <Bone a={elbow} b={hand} r1={3.9} r2={3.3} fill={skin} shade={back ? undefined : look.skinShade} />
      <Glove elbow={elbow} hand={hand} look={look} />
    </>
  );
}

function Torso({ j, look }: { j: Joints; look: Look }) {
  const s = j.shoulder;
  const h = j.hip;
  const d = sub(h, s);
  const l = len(d);
  const u: P = [d[0] / l, d[1] / l];
  const n: P = [-u[1], u[0]];
  const at = (base: P, along: number, across: number): P => [base[0] + u[0] * along + n[0] * across, base[1] + u[1] * along + n[1] * across];
  const p1 = at(s, 0, -11.5);
  const p2 = at(s, 0, 12.5);
  const p3 = at(h, 0, 9.5);
  const p4 = at(h, 0, -10);
  const top1 = at(s, -8, -10.5);
  const top2 = at(s, -8, 11.5);
  const mid1 = at(s, l * 0.5, 13.5);
  const mid2 = at(s, l * 0.5, -12);
  const body = `M${p1[0]} ${p1[1]} C${top1[0]} ${top1[1]} ${top2[0]} ${top2[1]} ${p2[0]} ${p2[1]} Q${mid1[0]} ${mid1[1]} ${p3[0]} ${p3[1]} L${p4[0]} ${p4[1]} Q${mid2[0]} ${mid2[1]} ${p1[0]} ${p1[1]} Z`;
  const stripe1 = at(s, 4, -6);
  const stripe2 = at(h, -6, -5);
  const belt1 = at(h, -2, -12);
  const belt2 = at(h, -2, 11.5);
  return (
    <>
      <Path d={body} fill={look.top} stroke={INK} strokeWidth={OUTLINE} strokeLinejoin="round" />
      <Path d={`M${stripe1[0]} ${stripe1[1]} L${stripe2[0]} ${stripe2[1]}`} stroke={look.topShade} strokeWidth={6} strokeLinecap="round" opacity={0.55} />
      <Path d={`M${belt1[0]} ${belt1[1]} L${belt2[0]} ${belt2[1]}`} stroke={look.trim} strokeWidth={4.2} strokeLinecap="round" />
      <Path d={`M${belt1[0]} ${belt1[1]} L${belt2[0]} ${belt2[1]}`} stroke={INK} strokeWidth={0.8} strokeDasharray="2 2" opacity={0.6} />
    </>
  );
}

function Head({ j, look, expression, t, sway }: { j: Joints; look: Look; expression: Expression; t: number; sway: number }) {
  const [hx, hy] = j.head;
  const eyeY = hy - 1;
  const eyes = () => {
    if (expression === 'hurt') {
      return <Path d={`M${hx + 3.5} ${eyeY - 2} l3 2 l-3 2 M${hx + 9.5} ${eyeY - 2} l-2 2 l2 2`} stroke={INK} strokeWidth={1.3} fill="none" strokeLinecap="round" />;
    }
    if (expression === 'dazed') {
      return <Path d={`M${hx + 3.5} ${eyeY - 2} l3.4 3.4 M${hx + 6.9} ${eyeY - 2} l-3.4 3.4 M${hx + 9} ${eyeY - 1.6} l2.4 2.6 M${hx + 11.4} ${eyeY - 1.6} l-2.4 2.6`} stroke={INK} strokeWidth={1.2} strokeLinecap="round" />;
    }
    const look2 = expression === 'win' ? -0.6 : 0.4;
    return (
      <>
        <Ellipse cx={hx + 5.2} cy={eyeY} rx={2.7} ry={expression === 'attack' ? 1.6 : 2.3} fill="#fff" stroke={INK} strokeWidth={0.8} />
        <Circle cx={hx + 6.2} cy={eyeY + look2} r={1.25} fill={INK} />
        <Ellipse cx={hx + 10.4} cy={eyeY} rx={1.5} ry={expression === 'attack' ? 1.3 : 2} fill="#fff" stroke={INK} strokeWidth={0.7} />
        <Circle cx={hx + 10.9} cy={eyeY + look2} r={0.9} fill={INK} />
      </>
    );
  };
  const brows = expression === 'attack' ? `M${hx + 2.4} ${hy - 5.6} L${hx + 7.6} ${hy - 3.6} M${hx + 9.2} ${hy - 3.8} L${hx + 11.8} ${hy - 5}` : expression === 'hurt' || expression === 'dazed' ? `M${hx + 2.6} ${hy - 4.4} L${hx + 7.4} ${hy - 5.6} M${hx + 9.2} ${hy - 5.4} L${hx + 11.6} ${hy - 4.4}` : `M${hx + 2.6} ${hy - 5} L${hx + 7.6} ${hy - 5.2} M${hx + 9.2} ${hy - 5} L${hx + 11.8} ${hy - 4.8}`;
  const mouth = () => {
    switch (expression) {
      case 'attack':
        return (
          <>
            <Path d={`M${hx + 4.5} ${hy + 6} h6 v2.4 h-6 z`} fill="#fff" stroke={INK} strokeWidth={0.9} />
            <Path d={`M${hx + 4.5} ${hy + 7.2} h6`} stroke={INK} strokeWidth={0.6} />
          </>
        );
      case 'hurt':
        return <Ellipse cx={hx + 7.5} cy={hy + 7.2} rx={2} ry={2.6} fill="#5A1A14" stroke={INK} strokeWidth={0.9} />;
      case 'dazed':
        return <Path d={`M${hx + 4.5} ${hy + 7} q1.5 -1.5 3 0 t3 0`} stroke={INK} strokeWidth={1} fill="none" />;
      case 'win':
        return <Path d={`M${hx + 4} ${hy + 5.4} q3.6 4.4 7.6 0 z`} fill="#fff" stroke={INK} strokeWidth={0.9} />;
      default:
        return <Path d={`M${hx + 5} ${hy + 6.8} l4.6 -0.4`} stroke={INK} strokeWidth={1.1} strokeLinecap="round" />;
    }
  };

  // Drawn at a smaller scale than the body for more human proportions, and tilted with the body.
  return (
    <G transform={`rotate(${j.tilt ?? 0} ${hx} ${hy}) translate(${hx} ${hy}) scale(0.8) translate(${-hx} ${-hy})`}>
      {look.hair === 'locs' &&
        [0, 1, 2, 3].map((i) => (
          <Path
            key={i}
            d={`M${hx - 6 + i * 1.2} ${hy - 8 + i * 2} q${-6 + sway * 0.6} ${7 + i} ${-9 + sway} ${16 + i * 2}`}
            stroke={look.hairColor}
            strokeWidth={3.4}
            fill="none"
            strokeLinecap="round"
          />
        ))}
      <Ellipse cx={hx} cy={hy} rx={10.6} ry={12} fill={look.skin} stroke={INK} strokeWidth={OUTLINE} />
      <Path d={`M${hx + 9} ${hy + 1} q3.4 1.4 1.2 3.6`} fill={look.skin} stroke={INK} strokeWidth={1.1} strokeLinejoin="round" />
      <Ellipse cx={hx - 3.6} cy={hy + 1} rx={2.2} ry={3} fill={look.skinShade} stroke={INK} strokeWidth={0.9} />
      {look.hair === 'flattop' && (
        <>
          <Path d={`M${hx - 10.4} ${hy - 3} L${hx - 9.6} ${hy - 17} L${hx + 8.6} ${hy - 18} L${hx + 10.2} ${hy - 6} Q${hx} ${hy - 9} ${hx - 10.4} ${hy - 3} Z`} fill={look.hairColor} stroke={INK} strokeWidth={OUTLINE} strokeLinejoin="round" />
          <Path d={`M${hx - 10.2} ${hy - 3} Q${hx - 9} ${hy + 4} ${hx - 5.6} ${hy + 4}`} stroke={look.hairColor} strokeWidth={2.4} fill="none" opacity={0.6} />
        </>
      )}
      {look.hair === 'locs' && (
        <>
          <Path d={`M${hx - 10.6} ${hy - 1} Q${hx - 11} ${hy - 14} ${hx} ${hy - 13.6} Q${hx + 10} ${hy - 13} ${hx + 10.4} ${hy - 4} Q${hx} ${hy - 8} ${hx - 10.6} ${hy - 1} Z`} fill={look.hairColor} stroke={INK} strokeWidth={OUTLINE} />
          {look.band && <Path d={`M${hx - 10.4} ${hy - 4.4} Q${hx} ${hy - 9.6} ${hx + 10.4} ${hy - 5.6}`} stroke={look.band} strokeWidth={3.2} fill="none" strokeLinecap="round" />}
        </>
      )}
      {look.beard && <Path d={`M${hx - 2} ${hy + 3} Q${hx - 1} ${hy + 12.6} ${hx + 6} ${hy + 11.6} Q${hx + 10.6} ${hy + 10} ${hx + 10.4} ${hy + 5.4} Q${hx + 7} ${hy + 9} ${hx + 2} ${hy + 6.4} Z`} fill={look.hairColor} opacity={0.9} />}
      {eyes()}
      <Path d={brows} stroke={INK} strokeWidth={1.6} strokeLinecap="round" />
      {mouth()}
      {expression === 'dazed' &&
        [0, 1, 2].map((i) => {
          const a = t / 220 + (i * Math.PI * 2) / 3;
          return <Path key={i} d={star(hx + Math.cos(a) * 12, hy - 16 + Math.sin(a) * 3.5, 2.6)} fill="#FFD54A" stroke={INK} strokeWidth={0.6} />;
        })}
    </G>
  );
}

function Neck({ j, look }: { j: Joints; look: Look }) {
  const d = sub(j.head, j.shoulder);
  const l = len(d);
  const top: P = [j.head[0] - (d[0] / l) * 5, j.head[1] - (d[1] / l) * 5];
  return <Path d={capsule(top, j.shoulder, 3.6, 4.4)} fill={look.skin} stroke={INK} strokeWidth={OUTLINE} />;
}

function star(x: number, y: number, r: number) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    return `${x + Math.cos(a) * rr} ${y + Math.sin(a) * rr}`;
  });
  return `M${pts.join(' L')} Z`;
}

/** The fighter's SVG box, wider than the body so kicks and jumps don't clip. */
export const VIEW = { x: -45, y: -42, w: 200, h: 184 };
/** Where the feet are inside VIEW, as fractions, for placing the fighter on the floor. */
export const FEET = { x: (50 - VIEW.x) / VIEW.w, y: (126 - VIEW.y) / VIEW.h };

export function Fighter({
  joints,
  look,
  size = 120,
  flip,
  rot = 0,
  expression = 'focus',
  glow,
  trail,
  t = 0,
  sway = 0,
}: {
  joints: Joints;
  look: Look;
  /** Width of the fighter's box in pixels. */
  size?: number;
  flip?: boolean;
  /** Whole-body tilt in degrees, around the hips (knockdowns, spins). */
  rot?: number;
  expression?: Expression;
  glow?: string;
  /** Earlier joint positions of the striking limbs, drawn faded behind. */
  trail?: Joints[];
  t?: number;
  /** Sideways swing for hair, from how fast the head is moving. */
  sway?: number;
}) {
  const j = joints;
  return (
    <Svg width={size} height={(size * VIEW.h) / VIEW.w} viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}>
      <Defs>
        <RadialGradient id="aura" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={glow ?? '#fff'} stopOpacity={0.65} />
          <Stop offset="1" stopColor={glow ?? '#fff'} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <G transform={flip ? 'translate(100 0) scale(-1 1)' : undefined}>
        {/* Tilts pivot at the hips; a full fall also sinks the body down to the floor. */}
        <G transform={rot ? `translate(0 ${(Math.abs(rot) / 84) * 36}) rotate(${rot} 49 80)` : undefined}>
          {glow && <Ellipse cx={j.hip[0]} cy={(j.head[1] + j.hip[1]) / 2 + 10} rx={44} ry={62} fill="url(#aura)" />}
          {trail?.map((tj, i) => (
            <G key={i} opacity={0.16 - i * 0.07}>
              <Path d={capsule(tj.fElbow, tj.fHand, 3, 4.5)} fill="#fff" />
              <Path d={capsule(tj.bElbow, tj.bHand, 3, 4.5)} fill="#fff" />
              <Path d={capsule(tj.fKnee, tj.fFoot, 3.5, 3)} fill="#fff" />
            </G>
          ))}
          <Leg hip={j.hip} knee={j.bKnee} foot={j.bFoot} look={look} back />
          <Arm shoulder={j.shoulder} elbow={j.bElbow} hand={j.bHand} look={look} back />
          <Torso j={j} look={look} />
          <Leg hip={j.hip} knee={j.fKnee} foot={j.fFoot} look={look} />
          <Neck j={j} look={look} />
          <Head j={j} look={look} expression={expression} t={t} sway={sway} />
          <Arm shoulder={j.shoulder} elbow={j.fElbow} hand={j.fHand} look={look} />
        </G>
      </G>
    </Svg>
  );
}

/** A comic hit spark. */
export function Spark({ size, color = '#FFD54A' }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Path d="M20 2 L24 14 L37 10 L27 20 L38 30 L24 26 L20 38 L16 26 L2 30 L13 20 L3 10 L16 14 Z" fill={color} stroke="#fff" strokeWidth={1.5} />
    </Svg>
  );
}
