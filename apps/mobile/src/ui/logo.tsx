import Svg, { Circle, G, Path, Rect } from 'react-native-svg'
import { c } from './theme'

/** The coin tag: a price tag whose end is a coin. Drawn on a 100x100 grid. */
export function LogoMark({ size = 36, tile = true }: { size?: number; tile?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="Worth It">
      {tile ? <Rect width={100} height={100} rx={24} fill={c.orange} /> : null}
      <G transform={tile ? 'translate(50 50) scale(0.8) translate(-50 -50)' : undefined}>
        <G transform="translate(3.5 0) rotate(-18 50 50)">
          <Path d="M8 50 L31 25 H60 A25 25 0 0 1 60 75 H31 Z" fill={c.ink} />
          <Circle cx={29} cy={50} r={5.5} fill={tile ? c.orange : c.paper} />
          <Circle cx={60} cy={50} r={12.5} fill="none" stroke={tile ? c.orange : c.paper} strokeWidth={4.5} />
        </G>
      </G>
    </Svg>
  )
}
