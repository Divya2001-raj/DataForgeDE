import { useCallback, useEffect, useState } from 'react';
import {
  AVATAR_CHANGED_EVENT,
  AVATAR_MASCOT_BADGE_KEY,
  AVATAR_STORAGE_KEY,
  DEFAULT_AVATAR_URL,
  loadAvatarUrl,
  loadMascotEnabled,
  processAvatarImageFile,
  resetAvatarUrl,
  saveAvatarUrl,
  saveMascotEnabled,
} from '../utils/storage';

export function useAvatarAsset() {
  const [avatarUrl, setAvatarUrl] = useState<string>(() => loadAvatarUrl());
  const [mascotEnabled, setMascotEnabled] = useState<boolean>(() => loadMascotEnabled());
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  useEffect(() => {
    const syncAll = () => {
      setAvatarUrl(loadAvatarUrl());
      setMascotEnabled(loadMascotEnabled());
    };
    const onStorage = (e: StorageEvent) => {
      if (
        e.key === null ||
        e.key === AVATAR_STORAGE_KEY ||
        e.key === AVATAR_MASCOT_BADGE_KEY
      ) {
        syncAll();
      }
    };
    window.addEventListener(AVATAR_CHANGED_EVENT, syncAll);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(AVATAR_CHANGED_EVENT, syncAll);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const uploadAvatarFile = useCallback(async (file: File) => {
    const processed = await processAvatarImageFile(file);
    const saved = saveAvatarUrl(processed);
    setAvatarUrl(saved);
    return saved;
  }, []);

  const resetToDefaultAvatar = useCallback(() => {
    const next = resetAvatarUrl();
    setAvatarUrl(next);
    return next;
  }, []);

  const toggleMascotBadge = useCallback((nextValue?: boolean) => {
    setMascotEnabled((prev) => {
      const target = typeof nextValue === 'boolean' ? nextValue : !prev;
      saveMascotEnabled(target);
      return target;
    });
  }, []);

  return {
    avatarUrl,
    defaultAvatarUrl: DEFAULT_AVATAR_URL,
    isCustomAvatar: avatarUrl !== DEFAULT_AVATAR_URL,
    mascotEnabled,
    imgFailed,
    setImgFailed,
    uploadAvatarFile,
    resetToDefaultAvatar,
    toggleMascotBadge,
  };
}
