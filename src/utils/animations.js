import { LayoutAnimation, Platform, UIManager } from 'react-native';

// Fabric (New Architecture) enables Android LayoutAnimation by default and
// turns setLayoutAnimationEnabledExperimental into a warning no-op.
const isNewArchitecture = Boolean(
  globalThis.nativeFabricUIManager || globalThis.RN$Bridgeless
);

if (
  !isNewArchitecture &&
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export function triggerLayoutEase() {
  LayoutAnimation.configureNext(
    LayoutAnimation.create(
      260,
      LayoutAnimation.Types.easeInEaseOut,
      LayoutAnimation.Properties.opacity
    )
  );
}
