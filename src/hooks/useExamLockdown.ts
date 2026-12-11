import { useEffect, useRef } from 'react';

interface UseExamLockdownOptions {
  isActive: boolean;
  onViolation: (reason: string) => void;
}

/**
 * Enforces strict exam lockdown during an active exam session:
 * - Monitors fullscreenchange, visibilitychange, and window blur
 * - Immediately triggers termination callback on violation (idempotent)
 * - Blocks right-click context menu, copy/paste/devtools shortcuts, and browser back-navigation
 */
export function useExamLockdown({ isActive, onViolation }: UseExamLockdownOptions) {
  const triggeredRef = useRef(false);
  const onViolationRef = useRef(onViolation);
  onViolationRef.current = onViolation;

  useEffect(() => {
    if (!isActive) {
      triggeredRef.current = false;
      return;
    }

    let isArmed = false;

    const triggerViolation = (reason: string) => {
      if (!isArmed || triggeredRef.current) return;
      triggeredRef.current = true;
      onViolationRef.current(reason);
    };

    // Push a guard state to trap browser Back navigation while exam is active
    window.history.pushState({ examLocked: true }, '', window.location.href);

    const handlePopState = () => {
      if (!triggeredRef.current) {
        window.history.pushState({ examLocked: true }, '', window.location.href);
      }
    };

    const isClipboardAllowedTarget = (target: EventTarget | null) =>
      target instanceof Element &&
      Boolean(target.closest('[data-allow-clipboard="true"]'));

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handleClipboard = (e: ClipboardEvent) => {
      if (isClipboardAllowedTarget(e.target)) return;
      e.preventDefault();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;

      // Allow copy/cut/paste/select-all inside Data Science Colab notebook & dataset loader
      if (
        ctrlOrMeta &&
        ['c', 'v', 'x', 'a'].includes(key) &&
        isClipboardAllowedTarget(e.target)
      ) {
        return;
      }

      // Block copy, cut, paste, view-source, save, print, select-all
      if (ctrlOrMeta && ['c', 'v', 'x', 'u', 's', 'p', 'a'].includes(key)) {
        e.preventDefault();
        return;
      }

      // Block DevTools shortcuts (F12, Ctrl+Shift+I/J/C)
      if (
        e.key === 'F12' ||
        (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c'].includes(key))
      ) {
        e.preventDefault();
      }
    };

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        triggerViolation('Terminated: Exited Fullscreen');
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden || document.visibilityState !== 'visible') {
        triggerViolation('Terminated: Tab Switch Detected');
      }
    };

    const handleWindowBlur = () => {
      triggerViolation('Terminated: Window Focus Lost');
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!triggeredRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    // Attach anti-cheat listeners immediately
    window.addEventListener('popstate', handlePopState);
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('copy', handleClipboard);
    document.addEventListener('cut', handleClipboard);
    document.addEventListener('paste', handleClipboard);
    document.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('beforeunload', handleBeforeUnload);

    // Arm violation termination after a brief 400ms settle window
    // so the browser's initial fullscreen transition doesn't false-trigger blur.
    const armTimer = window.setTimeout(() => {
      isArmed = true;
      // Verify fullscreen wasn't already exited during settle window
      if (!document.fullscreenElement) {
        triggerViolation('Terminated: Exited Fullscreen');
        return;
      }
      if (document.hidden || document.visibilityState !== 'visible') {
        triggerViolation('Terminated: Tab Switch Detected');
        return;
      }
      document.addEventListener('fullscreenchange', handleFullscreenChange);
      document.addEventListener('visibilitychange', handleVisibilityChange);
      window.addEventListener('blur', handleWindowBlur);
    }, 400);

    return () => {
      window.clearTimeout(armTimer);
      window.removeEventListener('popstate', handlePopState);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('copy', handleClipboard);
      document.removeEventListener('cut', handleClipboard);
      document.removeEventListener('paste', handleClipboard);
      document.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [isActive]);
}
