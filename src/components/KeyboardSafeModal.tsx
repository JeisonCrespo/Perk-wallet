import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  ScrollView,
  StyleSheet,
  Keyboard,
  Platform,
  TextInput,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useUI } from '../ui/theme';

interface KeyboardSafeModalProps {
  visible: boolean;
  onClose: () => void;
  animationType?: 'none' | 'slide' | 'fade';
  children: React.ReactNode;
}

export const KeyboardSafeModal: React.FC<KeyboardSafeModalProps> = ({
  visible,
  onClose,
  animationType = 'slide',
  children,
}) => {
  const { isDark } = useTheme();
  const { c } = useUI();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const contentRef = useRef<React.ComponentRef<typeof View>>(null);
  const scrollYRef = useRef(0);
  const viewportHRef = useRef(0);

  const scrollFocusedIntoView = () => {
    const focused = (TextInput.State as any)?.currentlyFocusedInput?.();
    if (!focused || !contentRef.current || !scrollRef.current) return;
    if (typeof focused.measureLayout !== 'function') return;
    focused.measureLayout(
      contentRef.current,
      (_x: number, y: number, _w: number, h: number) => {
        const visibleH = viewportHRef.current;
        if (visibleH <= 0) {
          scrollRef.current?.scrollTo({ y: Math.max(0, y - 24), animated: true });
          return;
        }
        const top = scrollYRef.current;
        const bottom = top + visibleH;
        if (y + h + 16 > bottom) {
          scrollRef.current?.scrollTo({ y: Math.max(0, y + h - visibleH + 24), animated: true });
        } else if (y < top) {
          scrollRef.current?.scrollTo({ y: Math.max(0, y - 16), animated: true });
        }
      },
      () => {}
    );
  };

  useEffect(() => {
    if (!visible) {
      setKeyboardHeight(0);
      return;
    }
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates?.height || 0);
      setTimeout(scrollFocusedIntoView, 60);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [visible]);

  const maxCardHeight =
    keyboardHeight > 0
      ? Math.max(220, screenHeight - keyboardHeight - Math.max(insets.top, 24))
      : Math.round(screenHeight * 0.9);

  return (
    <Modal
      visible={visible}
      animationType={animationType}
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.modalOverlay,
          {
            backgroundColor: isDark ? 'rgba(7, 19, 15, 0.82)' : 'rgba(11, 31, 24, 0.45)',
            paddingBottom: keyboardHeight,
          },
        ]}
      >
        <View
          style={[
            styles.modalCard,
            {
              backgroundColor: c.surface,
              borderColor: c.border,
              maxHeight: maxCardHeight,
              paddingBottom: keyboardHeight > 0 ? 12 : Math.max(insets.bottom, 16),
            },
          ]}
        >
          <ScrollView
            ref={scrollRef}
            onLayout={(e) => {
              viewportHRef.current = e.nativeEvent.layout.height;
            }}
            onScroll={(e) => {
              scrollYRef.current = e.nativeEvent.contentOffset.y;
            }}
            scrollEventThrottle={16}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollInner}
          >
            <View
              ref={contentRef}
              collapsable={false}
              onFocusCapture={() => {
                setTimeout(scrollFocusedIntoView, 80);
              }}
            >
              {children}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderTopWidth: 1,
  },
  scrollInner: {
    paddingBottom: 12,
  },
});

