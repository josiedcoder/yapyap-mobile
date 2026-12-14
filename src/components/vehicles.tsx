import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

/**
 * Street Race vehicles, side-on, facing right, drawn on a 160 × 84 grid with
 * the road at y = 78. Our own drawings of Lagos street vehicles. Purely
 * cosmetic: every vehicle races exactly the same.
 */
export type VehicleKind = 'danfo' | 'keke' | 'okada' | 'car';

export const vehicleNames: Record<VehicleKind, string> = { danfo: 'Danfo', keke: 'Keke', okada: 'Okada', car: 'Sports car' };

const INK = '#141414';

function Wheel({ x, y, r, angle }: { x: number; y: number; r: number; angle: number }) {
  return (
    <G transform={`rotate(${angle} ${x} ${y})`}>
      <Circle cx={x} cy={y} r={r} fill="#1E1E1E" stroke={INK} strokeWidth={1.4} />
      <Circle cx={x} cy={y} r={r * 0.58} fill="#B8BCC4" stroke={INK} strokeWidth={1} />
      {[0, 72, 144, 216, 288].map((a) => (
        <Path key={a} d={`M${x} ${y} L${x + Math.cos((a * Math.PI) / 180) * r * 0.55} ${y + Math.sin((a * Math.PI) / 180) * r * 0.55}`} stroke="#5E636B" strokeWidth={1.6} strokeLinecap="round" />
      ))}
      <Circle cx={x} cy={y} r={r * 0.16} fill="#5E636B" />
    </G>
  );
}

function Danfo({ angle, plate }: { angle: number; plate: string }) {
  return (
    <>
      <Path d="M14 22 h22 M24 22 v-6 M60 16 h66 M70 16 v6 M90 16 v6 M110 16 v6" stroke="#2A2A2A" strokeWidth={2} />
      <Path d="M8 66 L8 26 Q8 20 14 20 L132 20 Q140 20 144 28 L152 46 Q154 50 154 56 L154 66 Z" fill="#F4C20D" stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
      <Rect x={8} y={47} width={146} height={4} fill="#1A1A1A" />
      <Rect x={8} y={55} width={146} height={3} fill="#1A1A1A" />
      {[16, 40, 64, 88].map((x) => (
        <Rect key={x} x={x} y={25} width={19} height={15} rx={2} fill="#BFE3F5" stroke={INK} strokeWidth={1.2} />
      ))}
      {/* the open door and the conductor leaning out */}
      <Rect x={110} y={24} width={14} height={38} fill="#3A3020" stroke={INK} strokeWidth={1.2} />
      <Circle cx={121} cy={30} r={4.2} fill="#6A3F25" stroke={INK} strokeWidth={1} />
      <Path d="M121 34 L126 46 M122 37 L131 31" stroke="#E2483D" strokeWidth={3.4} strokeLinecap="round" />
      <Path d="M130 24 L141 24 L149 42 L130 42 Z" fill="#BFE3F5" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
      <Circle cx={151} cy={54} r={3} fill="#FFF6C9" stroke={INK} strokeWidth={1} />
      <Rect x={6} y={52} width={4} height={6} fill="#D7263D" />
      <Rect x={60} y={60} width={22} height={6} rx={1} fill="#fff" stroke={INK} strokeWidth={0.8} />
      <Rect x={60} y={60} width={6} height={6} fill={plate} />
      <Wheel x={34} y={68} r={10} angle={angle} />
      <Wheel x={128} y={68} r={10} angle={angle} />
    </>
  );
}

function Keke({ angle, plate }: { angle: number; plate: string }) {
  return (
    <>
      <Path d="M34 24 Q36 12 58 12 L112 12 Q124 12 126 24 Z" fill="#2FA35B" stroke={INK} strokeWidth={1.5} />
      <Path d="M40 24 L40 50 M116 24 L122 46" stroke="#2A2A2A" strokeWidth={2.4} />
      <Path d="M30 66 L30 48 Q30 44 36 44 L118 44 Q130 44 134 52 L140 62 L140 66 Z" fill="#F4C20D" stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />
      <Path d="M30 52 L140 52" stroke="#2FA35B" strokeWidth={4} />
      <Circle cx={100} cy={30} r={4.6} fill="#5E3A24" stroke={INK} strokeWidth={1} />
      <Path d="M100 35 L98 46 M100 38 L112 40" stroke="#1F5BAA" strokeWidth={4} strokeLinecap="round" />
      <Path d="M116 26 L124 24 L128 44 L118 44 Z" fill="#BFE3F5" stroke={INK} strokeWidth={1.1} />
      <Circle cx={138} cy={58} r={2.6} fill="#FFF6C9" stroke={INK} strokeWidth={0.8} />
      <Rect x={44} y={58} width={18} height={6} rx={1} fill="#fff" stroke={INK} strokeWidth={0.8} />
      <Rect x={44} y={58} width={5} height={6} fill={plate} />
      <Wheel x={52} y={70} r={8} angle={angle} />
      <Wheel x={130} y={70} r={8} angle={angle} />
    </>
  );
}

function Okada({ angle, plate }: { angle: number; plate: string }) {
  return (
    <>
      <Path d="M44 66 L74 46 L108 46 L124 66 M74 46 L80 62 L104 62 L108 46 M112 30 L124 66" stroke="#2A2A2A" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M76 40 Q90 34 104 40 L104 46 L76 46 Z" fill="#D7263D" stroke={INK} strokeWidth={1.3} />
      <Path d="M60 42 L82 42 L82 46 L58 46 Z" fill="#1A1A1A" />
      <Path d="M108 28 L118 26" stroke="#2A2A2A" strokeWidth={3} strokeLinecap="round" />
      {/* rider */}
      <Path d="M72 40 L84 22 M84 22 L104 28 M72 40 L92 46 L98 62" stroke={plate} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M86 24 L110 28" stroke="#7A4A2E" strokeWidth={4} strokeLinecap="round" />
      <Circle cx={86} cy={12} r={8} fill="#F4F4F4" stroke={INK} strokeWidth={1.3} />
      <Path d="M86 10 L94 12 Q94 16 88 16 Z" fill="#2A3C52" />
      <Rect x={98} y={60} width={8} height={4} rx={1} fill="#1E1E1E" />
      <Wheel x={44} y={66} r={12} angle={angle} />
      <Wheel x={124} y={66} r={12} angle={angle} />
    </>
  );
}

function Car({ angle, plate }: { angle: number; plate: string }) {
  return (
    <>
      <Path d="M10 64 L10 50 Q12 42 24 40 L50 38 L70 24 Q76 20 90 20 L110 20 Q122 20 130 30 L140 38 Q154 40 156 50 L156 64 Z" fill={plate} stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
      <Path d="M58 38 L74 26 Q78 24 88 24 L92 24 L92 38 Z M98 24 L110 24 Q118 24 124 32 L128 38 L98 38 Z" fill="#BFE3F5" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
      <Path d="M12 52 L156 52" stroke="#fff" strokeWidth={2} opacity={0.6} />
      <Path d="M140 46 L154 46" stroke="#FFF6C9" strokeWidth={3} strokeLinecap="round" />
      <Rect x={8} y={44} width={4} height={6} fill="#D7263D" />
      <Wheel x={40} y={66} r={11} angle={angle} />
      <Wheel x={124} y={66} r={11} angle={angle} />
    </>
  );
}

const body = { danfo: Danfo, keke: Keke, okada: Okada, car: Car } as const;

export function Vehicle({
  kind,
  width,
  plate,
  wheel = 0,
  flame = 0,
  flameColor = '#FF7A2E',
  shield,
  skid,
  tilt = 0,
  t = 0,
}: {
  kind: VehicleKind;
  width: number;
  /** The side's colour, on the plate (and the car's paint / rider's jacket). */
  plate: string;
  /** Wheel rotation in degrees. */
  wheel?: number;
  /** Exhaust flame, 0 to 1. */
  flame?: number;
  flameColor?: string;
  shield?: boolean;
  skid?: boolean;
  tilt?: number;
  t?: number;
}) {
  const Body = body[kind];
  const flick = 0.85 + Math.sin(t / 40) * 0.15;
  const len = (18 + flame * 46) * flick;
  return (
    <Svg width={(width * 220) / 160} height={(width * 100) / 160} viewBox="-60 -8 220 100" style={{ marginLeft: -(width * 60) / 160 }}>
      <Defs>
        <LinearGradient id="flame" x1="1" y1="0" x2="0" y2="0">
          <Stop offset="0" stopColor="#FFF4C2" />
          <Stop offset="0.35" stopColor={flameColor} />
          <Stop offset="1" stopColor={flameColor} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      {skid &&
        [0, 1, 2].map((i) => (
          <Circle key={i} cx={-6 - i * 14 - ((t / 6) % 14)} cy={70 - i * 4} r={6 + i * 3} fill="#9A9A9A" opacity={0.45 - i * 0.12} />
        ))}
      <G transform={`rotate(${tilt} 80 70)`}>
        {flame > 0.02 && <Path d={`M8 56 L${8 - len} ${60 - 4 * flick} L${8 - len * 0.8} 60 L${8 - len} ${60 + 4 * flick} L8 64 Z`} fill="url(#flame)" />}
        <Body angle={wheel} plate={plate} />
      </G>
      {shield && <Ellipse cx={82} cy={44} rx={84} ry={44} fill="rgba(124,200,255,0.12)" stroke="#9FD3FF" strokeWidth={2.2} />}
    </Svg>
  );
}
