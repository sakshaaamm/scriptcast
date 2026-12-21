import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

import { colors } from '@/lib/theme';

const useNativeDriver = Platform.OS !== 'web';

// A small animated equaliser, shown while the agent writes or a voice records
export function BusyBars({ color = colors.primary, count = 5, height = 26 }: { color?: string; count?: number; height?: number }) {
  const [values] = useState(() => Array.from({ length: count }, () => new Animated.Value(0.3)));

  useEffect(() => {
    const loops = values.map((value, index) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(index * 110),
          Animated.timing(value, { toValue: 1, duration: 380, easing: Easing.inOut(Easing.quad), useNativeDriver }),
          Animated.timing(value, { toValue: 0.3, duration: 380, easing: Easing.inOut(Easing.quad), useNativeDriver }),
        ]),
      ),
    );
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [values]);

  return (
    <View style={[styles.row, { height }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {values.map((value, index) => (
        <Animated.View key={index} style={[styles.bar, { height, backgroundColor: color, transform: [{ scaleY: value }] }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  bar: { width: 4, borderRadius: 2 },
});