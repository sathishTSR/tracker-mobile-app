import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { useKeyboardHeight } from '../utils/keyboard';
import { FULL_SCREEN_TOP_PADDING } from '../constants/theme';

export function SmoothBottomSheetModal({
  visible,
  onClose,
  sheetStyle,
  fullScreen = false,
  children,
}) {
  const [rendered, setRendered] = useState(visible);
  const [prevVisible, setPrevVisible] = useState(visible);
  const [anim] = useState(() => new Animated.Value(visible ? 1 : 0));
  const openStartedRef = useRef(visible);
  const keyboardHeight = useKeyboardHeight();
  const { height: windowHeight } = useWindowDimensions();
  const availableHeight = Math.max(
    240,
    windowHeight - keyboardHeight - FULL_SCREEN_TOP_PADDING
  );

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
      duration: 240,
      easing: Easing.bezier(0.16, 1, 0.3, 1),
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
      const fallbackTimer = setTimeout(startOpenAnimation, 40);
      return () => clearTimeout(fallbackTimer);
    }

    openStartedRef.current = false;
    if (!rendered) {
      return;
    }

    anim.stopAnimation();
    Animated.timing(anim, {
      toValue: 0,
      duration: 180,
      easing: Easing.bezier(0.4, 0, 1, 1),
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
        style={[
          styles.root,
          fullScreen && styles.rootFullScreen,
          { paddingBottom: keyboardHeight },
        ]}
        collapsable={false}
      >
        {!fullScreen ? (
          <>
            <Animated.View
              pointerEvents="none"
              style={[styles.backdropFill, { opacity: anim }]}
            />
            <Pressable
              style={styles.backdropTap}
              collapsable={false}
              onPress={handleBackdropPress}
              accessibilityRole="button"
              accessibilityLabel="Close popup"
            />
          </>
        ) : null}

        <Animated.View
          collapsable={false}
          renderToHardwareTextureAndroid
          style={[
            styles.sheetBase,
            fullScreen && styles.sheetFullScreen,
            sheetStyle,
            !fullScreen && { maxHeight: availableHeight },
            {
              opacity: anim.interpolate({
                inputRange: [0, 0.25, 1],
                outputRange: [0, 1, 1],
              }),
              transform: [
                {
                  translateY: anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [fullScreen ? 28 : 72, 0],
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
  rootFullScreen: {
    justifyContent: 'flex-start',
  },
  backdropFill: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  backdropTap: {
    flex: 1,
    width: '100%',
  },
  sheetBase: {
    width: '100%',
  },
  sheetFullScreen: {
    flex: 1,
  },
});
