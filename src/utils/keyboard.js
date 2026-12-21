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

export function scrollInputIntoView(scrollRef, targetEvent, offset = 24) {
  const node = targetEvent?.target;
  const scrollView = scrollRef?.current;
  if (!scrollView || !node) {
    return;
  }

  const doScroll = () => {
    try {
      const innerRef =
        typeof scrollView.getInnerViewRef === 'function'
          ? scrollView.getInnerViewRef()
          : typeof scrollView.getNativeScrollRef === 'function'
            ? scrollView.getNativeScrollRef()
            : null;

      if (
        innerRef &&
        typeof innerRef === 'object' &&
        typeof node === 'object' &&
        typeof node.measureLayout === 'function'
      ) {
        node.measureLayout(
          innerRef,
          (_x, y) => {
            scrollView.scrollTo({ y: Math.max(0, y - offset), animated: true });
          },
          () => {}
        );
      }
    } catch {
      // Fallback no-op
    }
  };

  setTimeout(doScroll, 150);
  setTimeout(doScroll, 320);
}
