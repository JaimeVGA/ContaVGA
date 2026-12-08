import React, { useEffect, useState } from 'react';
import { Animated, Image, Platform, StyleSheet } from 'react-native';

const LOGO_BG = '#0D1015';
const MIN_DISPLAY_MS = 1300;
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

interface LaunchSplashProps {
  ready: boolean;
}

export function LaunchSplash({ ready }: LaunchSplashProps) {
  const [minElapsed, setMinElapsed] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [opacity] = useState(() => new Animated.Value(1));
  const [scale] = useState(() => new Animated.Value(0.94));

  useEffect(() => {
    Animated.timing(scale, {
      toValue: 1,
      duration: 450,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();

    const timer = setTimeout(() => {
      setMinElapsed(true);
    }, MIN_DISPLAY_MS);

    return () => clearTimeout(timer);
  }, [scale]);

  useEffect(() => {
    if (!ready || !minElapsed || dismissed) return;

    Animated.timing(opacity, {
      toValue: 0,
      duration: 320,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start(({ finished }) => {
      if (finished) {
        setDismissed(true);
      }
    });
  }, [ready, minElapsed, dismissed, opacity]);

  if (dismissed) {
    return null;
  }

  return (
    <Animated.View
      pointerEvents={ready && minElapsed ? 'none' : 'auto'}
      style={[styles.overlay, { opacity }]}
    >
      <Animated.View style={[styles.logoWrap, { transform: [{ scale }] }]}>
        <Image
          source={require('../../assets/logo.png')}
          style={styles.logo}
          resizeMode="contain"
          accessibilityLabel="ContaVGA Control Financiero Semanal"
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: LOGO_BG,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
    elevation: 999,
  },
  logoWrap: {
    width: '74%',
    maxWidth: 320,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: '100%',
    height: '100%',
  },
});
