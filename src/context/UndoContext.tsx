import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

type UndoCallback = () => Promise<void> | void;

interface UndoContextType {
  visible: boolean;
  message: string;
  showUndo: (message: string, onUndo: UndoCallback) => void;
  dismissUndo: () => void;
  triggerUndo: () => Promise<void>;
}

const UndoContext = createContext<UndoContextType>({
  visible: false,
  message: '',
  showUndo: () => {},
  dismissUndo: () => {},
  triggerUndo: async () => {},
});

const UNDO_TIMEOUT_MS = 5000;

export function UndoProvider({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState('');
  const actionRef = useRef<UndoCallback | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tokenRef = useRef(0);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const dismissUndo = useCallback(() => {
    clearTimer();
    actionRef.current = null;
    setVisible(false);
  }, [clearTimer]);

  const showUndo = useCallback(
    (msg: string, onUndo: UndoCallback) => {
      clearTimer();
      const myToken = ++tokenRef.current;
      actionRef.current = onUndo;
      setMessage(msg);
      setVisible(true);
      timerRef.current = setTimeout(() => {
        if (tokenRef.current === myToken) {
          actionRef.current = null;
          setVisible(false);
        }
      }, UNDO_TIMEOUT_MS);
    },
    [clearTimer]
  );

  const triggerUndo = useCallback(async () => {
    const fn = actionRef.current;
    dismissUndo();
    if (fn) {
      await fn();
    }
  }, [dismissUndo]);

  useEffect(() => clearTimer, [clearTimer]);

  const value = useMemo<UndoContextType>(
    () => ({ visible, message, showUndo, dismissUndo, triggerUndo }),
    [visible, message, showUndo, dismissUndo, triggerUndo]
  );

  return <UndoContext.Provider value={value}>{children}</UndoContext.Provider>;
}

export function useUndo(): UndoContextType {
  return useContext(UndoContext);
}
