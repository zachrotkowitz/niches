import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/**
 * A soft dark fade from clear (top) to dark (bottom) laid over a photo, so
 * white words on it stay readable on any picture. `from` is where the fade
 * starts, as a share of the height (0.4 = the bottom 60% darkens).
 */
export function Scrim({ from = 0.4, strength = 0.65, id = 'scrim' }: { from?: number; strength?: number; id?: string }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset={String(from)} stopColor="#000000" stopOpacity="0" />
            <Stop offset="1" stopColor="#000000" stopOpacity={String(strength)} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
