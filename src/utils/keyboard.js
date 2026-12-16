import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

export function useKeyboardHeight() {
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates?.height || 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  return keyboardHeight;
}

export function scrollInputIntoView(scrollRef, targetEvent, offset = 90) {
  const node = targetEvent?.target;
  const scrollView = scrollRef?.current;
  if (!scrollView || !node) {
    return;
  }

  setTimeout(() => {
    if (typeof scrollView.scrollResponderScrollNativeHandleToKeyboard === 'function') {
      scrollView.scrollResponderScrollNativeHandleToKeyboard(node, offset, true);
    } else if (typeof node.measureLayout === 'function' && typeof scrollView.getInnerViewNode === 'function') {
      try {
        node.measureLayout(
          scrollView.getInnerViewNode(),
          (_x, y) => {
            scrollView.scrollTo({ y: Math.max(0, y - offset), animated: true });
          },
          () => {}
        );
      } catch {
        // Fallback no-op
      }
    }
  }, 120);
}
