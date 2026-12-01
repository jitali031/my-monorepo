import React from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';

interface DotGridProps {
  dotColor?: string;
  dotSize?: number;
  spacing?: number;
}

/**
 * Renders a subtle dotted grid background matching the web app styling
 */
export const DotGridBackground: React.FC<DotGridProps> = ({
  dotColor = '#A3E635', // citrus lime / light green dot
  dotSize = 2.5,
  spacing = 24,
}) => {
  const { width, height } = Dimensions.get('window');
  const cols = Math.ceil(width / spacing) + 1;
  const rows = Math.ceil(height / spacing) + 1;

  const dots = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      dots.push(
        <View
          key={`${r}-${c}`}
          style={[
            styles.dot,
            {
              left: c * spacing,
              top: r * spacing,
              width: dotSize,
              height: dotSize,
              borderRadius: dotSize / 2,
              backgroundColor: dotColor,
            },
          ]}
        />
      );
    }
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {dots}
    </View>
  );
};

const styles = StyleSheet.create({
  dot: {
    position: 'absolute',
    opacity: 0.35,
  },
});
