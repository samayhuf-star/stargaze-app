import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { NV } from '../sky/theme';

type Mark = { name: string; alt: number; az: number; color: string };

/** Planets along the horizon at one moment. Left is north, right is north again. */
export function HorizonArc({ marks, width }: { marks: Mark[]; width: number }) {
  const height = 168;
  const pad = 16;
  const ground = height - 28;
  return (
    <Svg width={width} height={height}>
      <Path d={`M ${pad} ${ground} Q ${width / 2} 18 ${width - pad} ${ground}`} stroke={NV.glassBorder} strokeWidth={1.5} fill="rgba(231,177,90,0.05)" />
      <Line x1={pad} y1={ground} x2={width - pad} y2={ground} stroke={NV.accent} strokeWidth={1.5} />
      <SvgText x={pad} y={height - 8} fill={NV.muted} fontSize={11}>N</SvgText>
      <SvgText x={width / 2 - 4} y={height - 8} fill={NV.muted} fontSize={11}>S</SvgText>
      <SvgText x={width - pad - 8} y={height - 8} fill={NV.muted} fontSize={11}>N</SvgText>
      {marks.filter((m) => m.alt > -2).map((m) => {
        const x = pad + ((m.az % 360) / 360) * (width - pad * 2);
        const y = ground - Math.max(0, Math.min(80, m.alt)) * 1.5;
        return (
          <Circle key={m.name} cx={x} cy={y} r={6} fill={m.color} />
        );
      })}
      {marks.filter((m) => m.alt > -2).map((m) => {
        const x = pad + ((m.az % 360) / 360) * (width - pad * 2);
        const y = ground - Math.max(0, Math.min(80, m.alt)) * 1.5;
        return (
          <SvgText key={`${m.name}-l`} x={x - 16} y={y - 10} fill={NV.text} fontSize={10} fontWeight="700">
            {m.name.slice(0, 3)}
          </SvgText>
        );
      })}
    </Svg>
  );
}

/** Top-down schematic. Ring order is real; the angle is the heliocentric longitude. */
export function OrbitSketch({ orbits, size = 220 }: { orbits: { name: string; angle: number; color: string }[]; size?: number }) {
  const c = size / 2;
  return (
    <Svg width={size} height={size}>
      <Circle cx={c} cy={c} r={8} fill="#ffd84a" />
      {orbits.map((o, i) => {
        const ring = 22 + i * ((c - 28) / orbits.length);
        return <Circle key={o.name} cx={c} cy={c} r={ring} stroke={NV.glassBorder} strokeWidth={1} fill="none" />;
      })}
      {orbits.map((o, i) => {
        const ring = 22 + i * ((c - 28) / orbits.length);
        const x = c + Math.cos(o.angle) * ring;
        const y = c + Math.sin(o.angle) * ring;
        return <Circle key={`${o.name}-p`} cx={x} cy={y} r={5} fill={o.color} />;
      })}
      <SvgText x={c - 12} y={c + 22} fill={NV.muted} fontSize={10}>Sun</SvgText>
    </Svg>
  );
}
