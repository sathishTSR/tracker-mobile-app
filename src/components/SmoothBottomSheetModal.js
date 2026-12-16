import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  Modal,
  Pressable,
  StyleSheet,
} from 'react-native';

export function SmoothBottomSheetModal({
  visible,
  onClose,
  sheetStyle,
  children,
}) {
  const [rendered, setRendered] = useState(visible);
  const [prevVisible, setPrevVisible] = useState(visible);
  const [anim] = useState(() => new Animated.Value(visible ? 1 : 0));
  const openStartedRef = useRef(visible);

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setRendered(true);
    }
  }

  const startOpenAnimation = useCallback(() => {
    if (openStartedRef.current) {
      return;
    }
    openStartedRef.current = true;
    anim.stopAnimation();
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: 1,
      duration: 340,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      // Avoid Fabric DialogRootViewGroup native-driver attach race on Modal mount.
      useNativeDriver: false,
    }).start();
  }, [anim]);

  useEffect(() => {
    if (visible) {
      openStartedRef.current = false;
      anim.stopAnimation();
      anim.setValue(0);
      // Wait briefly for Android Modal onShow so the full glide plays after Dialog attaches.
      const fallbackTimer = setTimeout(startOpenAnimation, 60);
      return () => clearTimeout(fallbackTimer);
    }

    openStartedRef.current = false;
    if (!rendered) {
      return;
    }

    anim.stopAnimation();
    Animated.timing(anim, {
      toValue: 0,
      duration: 240,
      easing: Easing.bezier(0.4, 0, 0.2, 1),
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) {
        setRendered(false);
      }
    });
  }, [visible, rendered, anim, startOpenAnimation]);

  const handleBackdropPress = () => {
    Keyboard.dismiss();
    if (onClose) {
      onClose();
    }
  };

  const backdropColor = anim.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.55)'],
  });

  return (
    <Modal
      visible={rendered}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onShow={startOpenAnimation}
      onRequestClose={handleBackdropPress}
    >
      <Animated.View
        style={[styles.root, { backgroundColor: backdropColor }]}
        collapsable={false}
      >
        <Pressable
          style={styles.backdropTap}
          collapsable={false}
          onPress={handleBackdropPress}
          accessibilityRole="button"
          accessibilityLabel="Close popup"
        />

        <Animated.View
          collapsable={false}
          style={[
            styles.sheetBase,
            sheetStyle,
            {
              opacity: anim.interpolate({
                inputRange: [0, 0.2, 1],
                outputRange: [0, 1, 1],
              }),
              transform: [
                {
                  translateY: anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [180, 0],
                  }),
                },
              ],
            },
          ]}
        >
          {children}
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdropTap: {
    flex: 1,
    width: '100%',
  },
  sheetBase: {
    width: '100%',
  },
});
