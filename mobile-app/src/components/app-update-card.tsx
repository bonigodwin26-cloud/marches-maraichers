import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon, PrimaryButton } from '@/components/common';
import { colors } from '@/constants/palette';
import { getInstalledVersionName, type AppRelease, type InstallStep, type UpdateState } from '@/lib/app-updates';

type AppUpdateCardProps = {
  release: AppRelease | null;
  state: UpdateState;
  downloadError: string;
  checkForUpdates: () => Promise<void>;
  downloadUpdate: () => Promise<void>;
  installStep: InstallStep;
  progress: number;
  cancelDownload: () => Promise<void>;
  installAgain: () => Promise<void>;
  compact?: boolean;
};

export function AppUpdateCard({ release, state, downloadError, checkForUpdates, downloadUpdate, installStep, progress, cancelDownload, installAgain, compact = false }: AppUpdateCardProps) {
  const versionName = getInstalledVersionName();

  if (compact && !release) return null;

  return (
    <View style={[styles.card, compact && styles.compactCard, release && styles.updateCard]}>
      <View style={styles.heading}>
        <View style={styles.icon}>
          <AppIcon name={release ? 'arrow' : 'refresh'} size={18} color={colors.forest} />
        </View>
        <View style={styles.headingCopy}>
          <Text style={styles.title}>{release ? `Version ${release.version_name} disponible` : 'Mise à jour de l’application'}</Text>
          <Text style={styles.subtitle}>
            {state === 'checking' ? 'Vérification en cours…' : state === 'up_to_date' ? `Version ${versionName} · Vous avez la dernière version.` : state === 'unavailable' ? 'Vérification impossible pour le moment.' : 'Une nouvelle version est prête.'}
          </Text>
        </View>
      </View>
      {release?.release_notes ? <Text style={styles.notes}>{release.release_notes}</Text> : null}
      {release ? (
        <>
          {installStep === 'downloading' ? (
            <View style={styles.progressBlock}>
              <View style={styles.progressRow}>
                <Text style={styles.progressLabel}>Téléchargement dans l’application…</Text>
                <Text style={styles.progressValue}>{Math.round(progress * 100)} %</Text>
              </View>
              <View style={styles.track}><View style={[styles.fill, { width: `${Math.max(3, Math.round(progress * 100))}%` }]} /></View>
              <Pressable accessibilityRole="button" onPress={() => void cancelDownload()} style={({ pressed }) => [styles.checkButton, pressed && styles.pressed]}>
                <Text style={styles.cancelText}>Annuler</Text>
              </Pressable>
            </View>
          ) : installStep === 'ready' ? (
            <>
              <PrimaryButton label="Installer la mise à jour" onPress={() => void installAgain()} />
              <Text style={styles.note}>Confirmez l’installation dans la fenêtre d’Android. La première fois, Android peut demander d’autoriser cette application à installer des mises à jour : activez l’option, puis revenez ici.</Text>
            </>
          ) : (
            <>
              <PrimaryButton label="Mettre à jour maintenant" onPress={() => void downloadUpdate()} />
              <Text style={styles.note}>La mise à jour se télécharge et s’installe directement dans l’application.</Text>
            </>
          )}
        </>
      ) : compact ? null : (
        <>
          {state === 'unavailable' ? <Text style={styles.note}>Vérifiez votre connexion Internet. Le serveur peut mettre jusqu’à une minute à se réveiller.</Text> : null}
          <Pressable accessibilityRole="button" disabled={state === 'checking'} onPress={() => void checkForUpdates()} style={({ pressed }) => [styles.checkButton, state === 'checking' && styles.disabled, pressed && styles.pressed]}>
            <Text style={styles.checkButtonText}>{state === 'checking' ? 'Vérification…' : 'Vérifier maintenant'}</Text>
          </Pressable>
        </>
      )}
      {downloadError ? <Text style={styles.error}>{downloadError}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, padding: 15, borderRadius: 17, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  compactCard: { borderColor: '#BBD7B7', backgroundColor: colors.pale },
  updateCard: { borderColor: colors.forest, backgroundColor: colors.pale },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.white },
  headingCopy: { flex: 1, gap: 3 },
  title: { color: colors.ink, fontSize: 15, fontWeight: '900' },
  subtitle: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  notes: { color: colors.ink, fontSize: 14, lineHeight: 20 },
  note: { color: colors.muted, fontSize: 12, lineHeight: 17, textAlign: 'center' },
  checkButton: { alignSelf: 'flex-start', paddingVertical: 3 },
  checkButtonText: { color: colors.forest, fontSize: 14, fontWeight: '900' },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.75 },
  error: { color: colors.red, fontSize: 13, lineHeight: 18 },
  progressBlock: { gap: 8 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressLabel: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  progressValue: { color: colors.forest, fontSize: 13, fontWeight: '900' },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.white, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.forest },
  cancelText: { color: colors.muted, fontSize: 13, fontWeight: '800' },
});