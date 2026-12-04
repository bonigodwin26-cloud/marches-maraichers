import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Linking from 'expo-linking';
import { AppState, Platform } from 'react-native';
import { useCallback, useEffect, useRef, useState } from 'react';

import { api } from '@/lib/api';

export type AppRelease = {
  version_code: number;
  version_name: string;
  release_notes: string;
  sha256: string;
  mandatory: boolean;
};

export type UpdateState = 'checking' | 'up_to_date' | 'available' | 'unavailable';

/** In-app install: idle → downloading (progress 0..1) → ready (installer opened, can be reopened). */
export type InstallStep = 'idle' | 'downloading' | 'ready';

// Android: FLAG_GRANT_READ_URI_PERMISSION, so the system installer may read our file.
const GRANT_READ_URI = 1;
const APK_MIME = 'application/vnd.android.package-archive';

function getInstalledVersionCode(): number {
  const configuredCode = Constants.expoConfig?.android?.versionCode;
  const manifestCode = Constants.androidManifest?.versionCode;
  const code = Number(configuredCode ?? manifestCode ?? 1);

  return Number.isInteger(code) && code > 0 ? code : 1;
}

export function getInstalledVersionName(): string {
  return Constants.expoConfig?.version ?? '1.0.0';
}

export function useAppUpdate() {
  const [release, setRelease] = useState<AppRelease | null>(null);
  const [state, setState] = useState<UpdateState>('checking');
  const [downloadError, setDownloadError] = useState('');
  const [installStep, setInstallStep] = useState<InstallStep>('idle');
  const [progress, setProgress] = useState(0);
  const apkPath = useRef<string | null>(null);
  const downloadTask = useRef<FileSystem.DownloadResumable | null>(null);

  const checkForUpdates = useCallback(async () => {
    setState('checking');
    setDownloadError('');

    try {
      const latest = await api<AppRelease>('/app-update');
      const isValidRelease = Number.isInteger(latest.version_code)
        && latest.version_code > 0
        && typeof latest.version_name === 'string';

      if (!isValidRelease) {
        throw new Error('Invalid update manifest.');
      }

      if (latest.version_code > getInstalledVersionCode()) {
        setRelease(latest);
        setState('available');
      } else {
        setRelease(null);
        setState('up_to_date');
      }
    } catch {
      setRelease(null);
      setState('unavailable');
    }
  }, []);

  useEffect(() => {
    const initialCheck = setTimeout(() => void checkForUpdates(), 0);
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState === 'active') void checkForUpdates();
    });

    return () => {
      clearTimeout(initialCheck);
      subscription.remove();
    };
  }, [checkForUpdates]);

  /** Opens the Android package installer on the downloaded APK, without leaving for the browser. */
  const openInstaller = useCallback(async () => {
    if (!apkPath.current) return;
    const contentUri = await FileSystem.getContentUriAsync(apkPath.current);
    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', { data: contentUri, type: APK_MIME, flags: GRANT_READ_URI });
  }, []);

  const downloadUpdate = useCallback(async () => {
    setDownloadError('');

    const versionCode = release?.version_code ?? 'latest';
    try {
      const response = await api<{ url: string }>('/app-update/download-url');

      // Outside Android (web preview), there is no package installer to open.
      if (Platform.OS !== 'android' || !FileSystem.cacheDirectory) {
        await Linking.openURL(response.url);
        return;
      }

      const target = `${FileSystem.cacheDirectory}marches-maraichers-${versionCode}.apk`;
      await FileSystem.deleteAsync(target, { idempotent: true });
      setProgress(0);
      setInstallStep('downloading');
      const task = FileSystem.createDownloadResumable(response.url, target, {}, ({ totalBytesWritten, totalBytesExpectedToWrite }) => {
        if (totalBytesExpectedToWrite > 0) setProgress(Math.min(1, totalBytesWritten / totalBytesExpectedToWrite));
      });
      downloadTask.current = task;
      const result = await task.downloadAsync();
      downloadTask.current = null;
      if (!result || result.status !== 200) throw new Error('Download failed.');

      apkPath.current = result.uri;
      setProgress(1);
      setInstallStep('ready');
      await openInstaller();
    } catch {
      downloadTask.current = null;
      setInstallStep(apkPath.current ? 'ready' : 'idle');
      setDownloadError('Le téléchargement de la mise à jour a échoué. Vérifiez votre connexion Internet puis réessayez.');
    }
  }, [openInstaller, release]);

  const cancelDownload = async () => {
    const task = downloadTask.current;
    downloadTask.current = null;
    if (task) {
      try { await task.cancelAsync(); } catch { /* already finished */ }
    }
    setInstallStep('idle');
    setProgress(0);
  };

  const installAgain = useCallback(async () => {
    setDownloadError('');
    try {
      await openInstaller();
    } catch {
      setDownloadError('L’installateur ne s’est pas ouvert. Relancez le téléchargement.');
    }
  }, [openInstaller]);

  return { release, state, downloadError, checkForUpdates, downloadUpdate, installStep, progress, cancelDownload, installAgain };
}