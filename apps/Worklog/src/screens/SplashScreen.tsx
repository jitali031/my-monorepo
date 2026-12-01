import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { BizWorklogLogo } from '../components/Icons';
import { DotGridBackground } from '../components/DotGridBackground';
import { useNavigation } from '../navigation/NavigationContext';

export const SplashScreen: React.FC = () => {
  const { navigate } = useNavigation();
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 5,
      tension: 40,
      useNativeDriver: true,
    }).start();

    const timer = setTimeout(() => {
      navigate('Login');
    }, 2000);

    return () => clearTimeout(timer);
  }, [scaleAnim, navigate]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <DotGridBackground dotColor="#84CC16" spacing={24} />
      <Animated.View
        style={[
          styles.contentCard,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        <BizWorklogLogo height={64} />
        <Text style={styles.tagline}>Welcome back to your workspace.</Text>
        <View style={styles.loadingBox}>
          <ActivityIndicator size="small" color="#F59E0B" />
        </View>
      </Animated.View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>BIZWORKLOG ENTERPRISE SUITE</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FEF9C3',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  contentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 36,
    paddingHorizontal: 28,
    alignItems: 'center',
    width: '100%',
    maxWidth: 380,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 8,
    borderWidth: 1,
    borderColor: '#FEF08A',
  },
  tagline: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  loadingBox: {
    marginTop: 24,
  },
  footer: {
    position: 'absolute',
    bottom: 30,
  },
  footerText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 1,
  },
});
