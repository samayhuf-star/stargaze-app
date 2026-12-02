import Svg, { Circle, Defs, G, Line, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

const S = 280;

const Stars = ({ seed }: { seed: number }) => {
  const dots = [];
  let r = seed;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 46; i++) dots.push(<Circle key={i} cx={rnd() * S} cy={rnd() * S} r={0.6 + rnd() * 1.4} fill="#F6F1E4" opacity={0.35 + rnd() * 0.6} />);
  return <>{dots}</>;
};

const Frame = ({ children, seed, size = S }: { children: React.ReactNode; seed: number; size?: number }) => (
  <Svg width={size} height={size} viewBox={`0 0 ${S} ${S}`}>
    <Defs>
      <RadialGradient id={`bg-${seed}`} cx="50%" cy="40%" r="75%">
        <Stop offset="0" stopColor="#24180A" />
        <Stop offset="1" stopColor="#05070E" />
      </RadialGradient>
      <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
        <Stop offset="0" stopColor="#ffe9a8" stopOpacity="0.9" />
        <Stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
      </RadialGradient>
    </Defs>
    <Rect x="0" y="0" width={S} height={S} rx="44" fill={`url(#bg-${seed})`} />
    <Stars seed={seed} />
    {children}
  </Svg>
);

/** Orion-like constellation over a horizon. */
export const ArtSky = ({ size = S }: { size?: number }) => (
  <Frame seed={11} size={size}>
    <Path d="M70 110 L110 80 L150 95 L185 70 M110 80 L125 150 L150 95 M125 150 L100 205 M125 150 L160 200" stroke="#E7B15A" strokeOpacity="0.7" strokeWidth="2" fill="none" />
    {[[70, 110], [110, 80], [150, 95], [185, 70], [125, 150], [100, 205], [160, 200]].map(([x, y], i) => (
      <G key={i}>
        <Circle cx={x} cy={y} r={11} fill="url(#glow)" />
        <Circle cx={x} cy={y} r={i === 4 ? 5 : 3.4} fill="#fff7e0" />
      </G>
    ))}
    <Path d="M0 238 Q70 220 140 236 T280 230 V280 H0 Z" fill="#04060f" />
    <SvgText x="140" y="262" fill="#E7B15A" fontSize="14" fontWeight="700" textAnchor="middle">N</SvgText>
  </Frame>
);

/** Crosshair on the Moon: Sky Align. */
export const ArtAlign = ({ size = S }: { size?: number }) => (
  <Frame seed={23} size={size}>
    <Circle cx="140" cy="140" r="50" fill="url(#glow)" />
    <Circle cx="140" cy="140" r="30" fill="#f3efe0" />
    <Circle cx="152" cy="132" r="30" fill="#0d1535" />
    <Circle cx="140" cy="140" r="62" stroke="#E7B15A" strokeWidth="2.5" fill="none" strokeDasharray="6 6" />
    <Line x1="140" y1="52" x2="140" y2="78" stroke="#E7B15A" strokeWidth="2.5" />
    <Line x1="140" y1="202" x2="140" y2="228" stroke="#E7B15A" strokeWidth="2.5" />
    <Line x1="52" y1="140" x2="78" y2="140" stroke="#E7B15A" strokeWidth="2.5" />
    <Line x1="202" y1="140" x2="228" y2="140" stroke="#E7B15A" strokeWidth="2.5" />
    <SvgText x="140" y="258" fill="#e8efff" fontSize="14" fontWeight="700" textAnchor="middle">Tap once. Stars lock on.</SvgText>
  </Frame>
);

/** Arrow pointing to a far-off planet: Find. */
export const ArtFind = ({ size = S }: { size?: number }) => (
  <Frame seed={37} size={size}>
    <Path d="M120 190 L140 120 L160 190 L140 176 Z" fill="#E7B15A" transform="rotate(32 140 160)" />
    <G>
      <Circle cx="214" cy="62" r="20" fill="url(#glow)" />
      <Circle cx="214" cy="62" r="9" fill="#ffe3b3" />
    </G>
    <Rect x="60" y="226" width="160" height="28" rx="14" fill="#0c1226" stroke="#E7B15A" strokeOpacity="0.5" />
    <SvgText x="140" y="245" fill="#e8efff" fontSize="13" fontWeight="700" textAnchor="middle">Jupiter · 48° away</SvgText>
  </Frame>
);

/** Tonight, ISS and meteors. */
export const ArtPlan = ({ size = S }: { size?: number }) => (
  <Frame seed={53} size={size}>
    <Path d="M30 200 Q140 20 250 150" stroke="#9dffb0" strokeWidth="2" strokeDasharray="5 6" fill="none" />
    <Rect x="136" y="64" width="18" height="10" rx="2" fill="#9dffb0" transform="rotate(-14 145 69)" />
    <Rect x="122" y="66" width="12" height="6" fill="#E7B15A" transform="rotate(-14 128 69)" />
    <Rect x="156" y="62" width="12" height="6" fill="#E7B15A" transform="rotate(-14 162 65)" />
    {[0, 1, 2].map((i) => (
      <Line key={i} x1={70 + i * 50} y1={150 + i * 12} x2={100 + i * 50} y2={176 + i * 12} stroke="#fff7e0" strokeWidth="2.4" strokeLinecap="round" opacity={0.9 - i * 0.2} />
    ))}
    <SvgText x="140" y="252" fill="#e8efff" fontSize="14" fontWeight="700" textAnchor="middle">ISS passes · Meteor showers</SvgText>
  </Frame>
);

/** Dim red chart for the outdoor night-vision slide. */
export const ArtNight = ({ size = S }: { size?: number }) => (
  <Frame seed={71} size={size}>
    <Path d="M70 110 L110 80 L150 95 L185 70 M110 80 L125 150 L150 95 M125 150 L100 205 M125 150 L160 200" stroke="#ff6a5c" strokeOpacity="0.8" strokeWidth="2" fill="none" />
    {[[70, 110], [110, 80], [150, 95], [185, 70], [125, 150], [100, 205], [160, 200]].map(([x, y], i) => (
      <Circle key={i} cx={x} cy={y} r={i === 4 ? 4.5 : 3} fill="#ffb0a6" />
    ))}
    <Path d="M0 238 Q70 220 140 236 T280 230 V280 H0 Z" fill="#140404" />
    <SvgText x="140" y="262" fill="#ff8a7c" fontSize="14" fontWeight="700" textAnchor="middle">Night mode</SvgText>
  </Frame>
);
