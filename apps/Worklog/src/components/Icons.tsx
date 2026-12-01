import React from 'react';
import { View, StyleSheet, Text, Image, ImageSourcePropType } from 'react-native';
import { colors } from '../theme/colors';

interface IconProps {
  size?: number;
  color?: string;
}

/**
 * Top App Logo with BIZWORKLOG text as per web design
 */
export const AppLogo: React.FC<{ size?: number; style?: object }> = ({
  size = 68,
  style,
}) => {
  return (
    <View
      style={[
        styles.logoBadge,
        {
          width: size,
          height: size,
          borderRadius: size * 0.25,
        },
        style,
      ]}
    >
      <Image
        source={require('../assets/icons/icon.png')}
        style={{ width: size, height: size, borderRadius: size * 0.25 }}
        resizeMode="contain"
      />
    </View>
  );
};

export const BizWorklogLogo: React.FC<{
  size?: number;
  style?: object;
  fontSize?: number;
  height?: number;
  width?: number;
}> = ({
  size = 46,
  style,
  fontSize = 22,
  height,
  width,
}) => {
  const logoHeight = height || size || 46;
  const logoWidth = width || (logoHeight * 3.75);

  return (
    <View style={[styles.bizLogoRow, style]}>
      <Image
        source={require('../assets/icons/BizWorkLog-banner.png')}
        style={{ width: logoWidth, height: logoHeight }}
        resizeMode="contain"
      />
    </View>
  );
};

/**
 * Clean Outline Building Icon
 */
export const BuildingIcon: React.FC<IconProps> = ({ size = 18, color = '#64748B' }) => {
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={{
          width: size * 0.8,
          height: size * 0.9,
          borderWidth: 1.5,
          borderColor: color,
          borderRadius: 2,
          justifyContent: 'space-evenly',
          alignItems: 'center',
          paddingVertical: 1,
        }}
      >
        <View style={{ flexDirection: 'row', gap: 2 }}>
          <View style={{ width: 2, height: 2, backgroundColor: color }} />
          <View style={{ width: 2, height: 2, backgroundColor: color }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 2 }}>
          <View style={{ width: 2, height: 2, backgroundColor: color }} />
          <View style={{ width: 2, height: 2, backgroundColor: color }} />
        </View>
        <View
          style={{
            width: 3.5,
            height: 4,
            backgroundColor: color,
            borderTopLeftRadius: 1,
            borderTopRightRadius: 1,
          }}
        />
      </View>
    </View>
  );
};

/**
 * Clean Outline User / Person Icon
 */
export const UserIcon: React.FC<IconProps> = ({ size = 18, color = '#64748B' }) => {
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      {/* Head */}
      <View
        style={{
          width: size * 0.44,
          height: size * 0.44,
          borderRadius: (size * 0.44) / 2,
          borderWidth: 1.5,
          borderColor: color,
          marginBottom: 1,
        }}
      />
      {/* Body / Shoulders */}
      <View
        style={{
          width: size * 0.82,
          height: size * 0.38,
          borderTopLeftRadius: size * 0.4,
          borderTopRightRadius: size * 0.4,
          borderWidth: 1.5,
          borderColor: color,
          borderBottomWidth: 0,
        }}
      />
    </View>
  );
};

/**
 * Clean Outline Mail / Envelope Icon
 */
export const MailIcon: React.FC<IconProps> = ({ size = 18, color = '#64748B' }) => {
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={{
          width: size * 0.92,
          height: size * 0.68,
          borderWidth: 1.5,
          borderColor: color,
          borderRadius: 3,
          justifyContent: 'flex-start',
          alignItems: 'center',
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            width: size * 0.65,
            height: size * 0.65,
            borderBottomWidth: 1.5,
            borderRightWidth: 1.5,
            borderColor: color,
            transform: [{ rotate: '45deg' }],
            top: -size * 0.38,
          }}
        />
      </View>
    </View>
  );
};

/**
 * Clean Outline Location Pin Icon
 */
export const LocationIcon: React.FC<IconProps> = ({ size = 18, color = '#64748B' }) => {
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={{
          width: size * 0.72,
          height: size * 0.72,
          borderRadius: (size * 0.72) / 2,
          borderWidth: 1.5,
          borderColor: color,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <View
          style={{
            width: 3,
            height: 3,
            borderRadius: 1.5,
            backgroundColor: color,
          }}
        />
      </View>
      <View
        style={{
          width: 0,
          height: 0,
          borderLeftWidth: 3,
          borderRightWidth: 3,
          borderTopWidth: 4,
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
          borderTopColor: color,
          top: -1,
        }}
      />
    </View>
  );
};

/**
 * Clean Outline Padlock Icon
 */
export const LockIcon: React.FC<IconProps> = ({ size = 18, color = '#64748B' }) => {
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      {/* Shackle */}
      <View
        style={{
          width: size * 0.52,
          height: size * 0.44,
          borderTopLeftRadius: size * 0.3,
          borderTopRightRadius: size * 0.3,
          borderWidth: 1.5,
          borderColor: color,
          borderBottomWidth: 0,
          top: 1,
        }}
      />
      {/* Lock Body */}
      <View
        style={{
          width: size * 0.76,
          height: size * 0.54,
          borderWidth: 1.5,
          borderColor: color,
          borderRadius: 3,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <View
          style={{
            width: 2.5,
            height: 3.5,
            borderRadius: 1,
            backgroundColor: color,
          }}
        />
      </View>
    </View>
  );
};

/**
 * Clean Outline Eye Icon (Show / Hide Password)
 * - When password is encrypted/hidden (visible=false): shows open eye (click to decrypt/reveal)
 * - When password is decrypted/shown (visible=true): shows slashed eye (click to encrypt/hide)
 */
export const EyeIcon: React.FC<IconProps & { visible?: boolean }> = ({
  size = 18,
  color = '#64748B',
  visible = false,
}) => {
  return (
    <View style={[styles.iconBox, { width: size + 4, height: size }]}>
      {/* Eye Outer Contour */}
      <View
        style={{
          width: size * 0.95,
          height: size * 0.56,
          borderTopLeftRadius: size * 0.6,
          borderTopRightRadius: size * 0.6,
          borderBottomLeftRadius: size * 0.6,
          borderBottomRightRadius: size * 0.6,
          borderWidth: 1.5,
          borderColor: color,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        {/* Pupil */}
        <View
          style={{
            width: size * 0.28,
            height: size * 0.28,
            borderRadius: (size * 0.28) / 2,
            backgroundColor: color,
          }}
        />
      </View>

      {/* Slashed line when password is shown / decrypted (click to hide/encrypt) */}
      {visible && (
        <View
          style={{
            position: 'absolute',
            width: size * 1.1,
            height: 1.5,
            backgroundColor: color,
            transform: [{ rotate: '-45deg' }],
          }}
        />
      )}
    </View>
  );
};

/**
 * Clean Arrow Right Icon
 */
export const ArrowRightIcon: React.FC<IconProps> = ({ size = 16, color = '#FFFFFF' }) => {
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <Text style={{ fontSize: size, fontWeight: '900', color, top: -1 }}>→</Text>
    </View>
  );
};

/**
 * Clean Back Arrow Icon
 */
export const BackArrowIcon: React.FC<IconProps> = ({ size = 20, color = '#0F172A' }) => {
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <Text style={{ fontSize: size, fontWeight: '900', color, top: -1 }}>←</Text>
    </View>
  );
};

/**
 * Generic Image Icon
 */
export const ImageIcon: React.FC<{
  source: ImageSourcePropType;
  size?: number;
  tintColor?: string;
}> = ({ source, size = 20, tintColor }) => (
  <Image
    source={source}
    style={[
      { width: size, height: size, resizeMode: 'contain' },
      tintColor ? { tintColor } : null,
    ]}
  />
);

/**
 * Filter Bar Outline Calendar Icon (matches Image 3)
 */
export const FilterCalendarIcon: React.FC<IconProps> = ({ size = 14, color = '#EA580C' }) => {
  return (
    <View style={{ width: size, height: size + 2, alignItems: 'center', justifyContent: 'flex-end' }}>
      {/* Top hanger tabs */}
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          width: size * 0.65,
          position: 'absolute',
          top: 0,
        }}
      >
        <View style={{ width: 1.5, height: 3, backgroundColor: color, borderRadius: 0.5 }} />
        <View style={{ width: 1.5, height: 3, backgroundColor: color, borderRadius: 0.5 }} />
      </View>
      {/* Calendar body */}
      <View
        style={{
          width: size,
          height: size,
          borderWidth: 1.5,
          borderColor: color,
          borderRadius: 2.5,
          paddingTop: 2.5,
        }}
      >
        <View style={{ width: '100%', height: 1.2, backgroundColor: color }} />
      </View>
    </View>
  );
};

/**
 * Filter Bar Circular Reset/Refresh Icon (matches Image 3)
 */
export const FilterResetIcon: React.FC<IconProps> = ({ size = 15, color = '#EA580C' }) => {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size + 1, color, fontWeight: '800', lineHeight: size + 3, textAlign: 'center' }}>
        ↺
      </Text>
    </View>
  );
};

/**
 * Clean Outline Shield Check Icon (Emerald Green as per Web Design)
 */
export const ShieldCheckIcon: React.FC<IconProps> = ({ size = 16, color = '#10B981' }) => {
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={{
          width: size * 0.88,
          height: size * 0.94,
          borderWidth: 1.5,
          borderColor: color,
          borderTopLeftRadius: size * 0.38,
          borderTopRightRadius: size * 0.38,
          borderBottomLeftRadius: size * 0.48,
          borderBottomRightRadius: size * 0.48,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text
          style={{
            fontSize: size * 0.55,
            fontWeight: '900',
            color,
            lineHeight: size * 0.7,
            textAlign: 'center',
          }}
        >
          ✓
        </Text>
      </View>
    </View>
  );
};

/**
 * Universal Modern Logout / Sign Out Icon (Exit door with arrow pointing out)
 */
export const LogoutIcon: React.FC<IconProps> = ({ size = 18, color = '#EF4444' }) => {
  const stroke = Math.max(1.6, size * 0.09);
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      {/* Door frame / bracket open to the right */}
      <View
        style={{
          position: 'absolute',
          left: size * 0.08,
          width: size * 0.52,
          height: size * 0.82,
          borderLeftWidth: stroke,
          borderTopWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          borderTopLeftRadius: 3,
          borderBottomLeftRadius: 3,
        }}
      />
      {/* Arrow shaft pointing right */}
      <View
        style={{
          position: 'absolute',
          left: size * 0.38,
          width: size * 0.44,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
        }}
      />
      {/* Arrow tip (45-degree angled chevron) */}
      <View
        style={{
          position: 'absolute',
          right: size * 0.1,
          width: size * 0.3,
          height: size * 0.3,
          borderTopWidth: stroke,
          borderRightWidth: stroke,
          borderColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  iconBox: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoBadge: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoInner: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
  },
  logoLetter: {
    color: '#FFFFFF',
    fontWeight: '900',
    letterSpacing: -1,
  },
  logoDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    marginLeft: 2,
  },
  bizLogoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bizClockCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFBEB',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
  },
  bizClockText: {
    fontSize: 15,
  },
  bizTextBlack: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 0.5,
  },
  bizTextOrange: {
    color: '#F59E0B',
  },
});
