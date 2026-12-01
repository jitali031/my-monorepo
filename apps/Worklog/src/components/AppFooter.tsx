import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { BizWorklogLogo } from './Icons';

interface AppFooterProps {
  style?: object;
}

export const AppFooter: React.FC<AppFooterProps> = ({ style }) => {
  const openUrl = (url: string) => {
    Linking.openURL(url).catch(err => {
      console.warn('Cannot open URL:', url, err);
    });
  };

  return (
    <View style={[styles.container, style]}>
      {/* Left side: Logo & Tagline */}
      <View style={styles.leftSection}>
        <BizWorklogLogo height={16} width={90} />
        <View style={styles.verticalBar} />
        <Text style={styles.tagline}>PRECISION TIME & TASK TRACKING</Text>
      </View>

      {/* Right side: Meta text & Links */}
      <View style={styles.rightSection}>
        <Text style={styles.metaText}>BULU SOFTWARE • VALSAD • 2026</Text>
        <Text style={styles.bullet}>•</Text>

        <TouchableOpacity
          onPress={() => openUrl('https://worklog.bulu.in/')}
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
        >
          <Text style={styles.navLink}>HOME</Text>
        </TouchableOpacity>

        <Text style={styles.bullet}>•</Text>

        <TouchableOpacity
          onPress={() => openUrl('https://worklog.bulu.in/about')}
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
        >
          <Text style={styles.navLink}>ABOUT</Text>
        </TouchableOpacity>

        <Text style={styles.bullet}>•</Text>

        <TouchableOpacity
          onPress={() => openUrl('https://worklog.bulu.in/contact')}
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
        >
          <Text style={styles.navLink}>CONTACT</Text>
        </TouchableOpacity>

        <Text style={styles.bullet}>•</Text>

        <TouchableOpacity
          onPress={() => openUrl('https://worklog.bulu.in/terms')}
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
        >
          <Text style={[styles.navLink, styles.termsLink]}>TERMS</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#FDE68A',
    borderBottomWidth: 1,
    borderBottomColor: '#FDE68A',
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 12,
    marginHorizontal: 12,
    marginTop: 6,
    marginBottom: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: 10,
    rowGap: 4,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  verticalBar: {
    width: 1,
    height: 12,
    backgroundColor: '#CBD5E1',
    marginHorizontal: 6,
  },
  tagline: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  metaText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.3,
  },
  bullet: {
    fontSize: 9,
    color: '#F59E0B',
    marginHorizontal: 5,
    fontWeight: '900',
  },
  navLink: {
    fontSize: 10,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.4,
  },
  termsLink: {
    color: '#EA580C',
  },
});

export default AppFooter;

