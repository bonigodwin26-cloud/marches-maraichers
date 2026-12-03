import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppHeader, AppIcon, ErrorBlock, Field, Notice, PageFrame, PageTitle, PrimaryButton, SectionTitle, type IconName } from '@/components/common';
import { colors } from '@/constants/palette';
import { api, ApiError, formBody, getApiBaseUrl } from '@/lib/api';
import { pickImage } from '@/lib/pick-image';
import type { SessionUser } from '@/lib/types';
import { EmailVerificationRequiredError, useSession } from '@/lib/session';
import { AppUpdateCard } from '@/components/app-update-card';
import { useAppUpdate } from '@/lib/app-updates';
import { PRIVACY_SUMMARY, PRIVACY_URL, PRIVACY_VERSION } from '@/lib/privacy';

export default function AccountScreen() {
  const router = useRouter();
  const { user, token, ready, pendingVerification, signIn, signUp, cancelVerification, signOut, updateUser } = useSession();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const appUpdate = useAppUpdate();

  const submit = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (creating) {
        if (!privacyAccepted) {
          setError('Acceptez la politique de confidentialité pour créer votre compte.');
          setPrivacyOpen(true);
          return;
        }
        const message = await signUp(name.trim(), email.trim(), password, confirmation, true);
        setNotice(message);
        setCreating(false);
        setPassword('');
        setConfirmation('');
        router.navigate('/verify-code');
      } else {
        await signIn(email.trim(), password);
        setPassword('');
      }
    } catch (cause) {
      if (cause instanceof EmailVerificationRequiredError) {
        setNotice(cause.message);
        router.navigate('/verify-code');
        return;
      }
      setError(cause instanceof ApiError ? cause.message : 'Une erreur est survenue. Réessayez.');
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await signOut();
    setPassword('');
    setNotice('Vous êtes déconnecté.');
  };

  const switchMode = () => {
    const next = !creating;
    setCreating(next);
    setError('');
    setNotice('');
    if (next) {
      setPrivacyAccepted(false);
      setPrivacyOpen(true);
    }
  };

  return (
    <>
      <PageFrame>
        <AppHeader />
        {ready && user ? (
          <ProfileView user={user} token={token} onUpdated={updateUser} onLogout={() => void logout()} />
        ) : null}
        {!user ? <View><Text style={styles.eyebrow}>ESPACE ACHETEUR · BÉNIN</Text><PageTitle title="Bienvenue" subtitle="Connectez-vous pour envoyer et suivre vos demandes." /></View> : null}
        {ready && user ? null : ready && pendingVerification ? (
          <View style={styles.formCard}>
            <View style={styles.formBadge}><AppIcon name="mail" size={17} color={colors.forest} /><Text style={styles.formBadgeText}>E-MAIL À CONFIRMER</Text></View>
            <Text style={styles.pendingText}>Un code à six chiffres a été envoyé à {pendingVerification.email}. Saisissez-le pour activer votre compte acheteur.</Text>
            {notice ? <Notice>{notice}</Notice> : null}
            <PrimaryButton label="Saisir le code de vérification" onPress={() => router.navigate('/verify-code')} />
            <PrimaryButton label="Annuler cette vérification" onPress={() => void cancelVerification()} secondary />
          </View>
        ) : ready ? (
          <View style={styles.formCard}>
            <View style={styles.formBadge}><AppIcon name="lock" size={17} color={colors.forest} /><Text style={styles.formBadgeText}>{creating ? 'CRÉER UN COMPTE ACHETEUR' : 'CONNEXION SÉCURISÉE'}</Text></View>
            {notice ? <Notice>{notice}</Notice> : null}
            {error ? <ErrorBlock message={error} /> : null}
            {creating ? <Field label="Nom complet" value={name} onChangeText={setName} placeholder="Votre nom" autoCapitalize="words" textContentType="name" /> : null}
            <Field label="Adresse e-mail" value={email} onChangeText={setEmail} placeholder="vous@exemple.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} textContentType="emailAddress" />
            <Field label="Mot de passe" value={password} onChangeText={setPassword} placeholder={creating ? '8 caractères minimum' : 'Votre mot de passe'} secureTextEntry textContentType={creating ? 'newPassword' : 'password'} />
            {creating ? <Field label="Confirmer le mot de passe" value={confirmation} onChangeText={setConfirmation} placeholder="Répétez le mot de passe" secureTextEntry textContentType="newPassword" /> : null}
            {creating ? (
              <View style={styles.consentBlock}>
                <Pressable onPress={() => setPrivacyAccepted(!privacyAccepted)} style={styles.consentRow} accessibilityRole="checkbox" accessibilityState={{ checked: privacyAccepted }}>
                  <View style={[styles.checkBox, privacyAccepted && styles.checkBoxOn]}>
                    {privacyAccepted ? <AppIcon name="check" size={13} color={colors.white} /> : null}
                  </View>
                  <Text style={styles.consentText}>J’ai lu et j’accepte la politique de confidentialité (version {PRIVACY_VERSION}).</Text>
                </Pressable>
                <Pressable onPress={() => setPrivacyOpen(true)}><Text style={styles.consentLink}>Lire le résumé de la politique</Text></Pressable>
              </View>
            ) : null}
            <PrimaryButton label={busy ? 'Veuillez patienter…' : creating ? 'Créer mon compte' : 'Se connecter'} onPress={() => void submit()} disabled={busy || !email.trim() || !password || (creating && (!name.trim() || !confirmation || !privacyAccepted))} />
            <Pressable onPress={switchMode} style={styles.switchMode}>
              <Text style={styles.switchText}>{creating ? 'Déjà inscrit ? ' : 'Vous n’avez pas de compte ? '}<Text style={styles.switchLink}>{creating ? 'Se connecter' : 'Créer un compte'}</Text></Text>
            </Pressable>
            <Text style={styles.verificationNote}>Un compte acheteur doit confirmer son adresse e-mail avec le code reçu avant de pouvoir envoyer une demande.</Text>
          </View>
        ) : null}
        {!ready ? <View style={styles.loadingCard}><Text style={styles.verificationNote}>Préparation de votre espace…</Text></View> : null}
        {!user?.is_admin ? <View style={styles.privacyRow}><AppIcon name="check" size={18} color={colors.leaf} /><Text style={styles.privacyText}>Vos demandes sont vérifiées par l’équipe avant le partage des coordonnées des producteurs.</Text></View> : null}
        <AppUpdateCard {...appUpdate} />
      </PageFrame>

      <Modal visible={privacyOpen} transparent animationType="fade" onRequestClose={() => setPrivacyOpen(false)}>
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPrivacyOpen(false)} accessibilityLabel="Fermer la politique de confidentialité" />
          <View style={styles.modalCard}>
            <Text style={styles.modalKicker}>CONFIDENTIALITÉ · BÉNIN</Text>
            <Text style={styles.modalTitle}>Vos données, vos droits</Text>
            <ScrollView style={styles.modalScroll}>
              {PRIVACY_SUMMARY.map((line) => <Text key={line} style={styles.modalItem}>• {line}</Text>)}
            </ScrollView>
            {PRIVACY_URL ? <Pressable onPress={() => void WebBrowser.openBrowserAsync(PRIVACY_URL)} accessibilityRole="link"><Text style={styles.modalPolicyLink}>Lire la politique complète en ligne</Text></Pressable> : null}
            <Text style={styles.modalVersion}>Politique version {PRIVACY_VERSION}</Text>
            <PrimaryButton label="J’ai lu et j’accepte" onPress={() => { setPrivacyAccepted(true); setPrivacyOpen(false); }} />
            <PrimaryButton label="Pas maintenant" onPress={() => setPrivacyOpen(false)} secondary />
          </View>
        </View>
      </Modal>
    </>
  );
}

type Shortcut = { icon: IconName; label: string; hint: string; href: Href };

const ADMIN_SHORTCUTS: Shortcut[] = [
  { icon: 'check', label: 'Valider', hint: 'Demandes et fiches prix', href: '/admin' },
  { icon: 'prices', label: 'Fiche prix', hint: 'Saisir un prix du jour', href: { pathname: '/admin', params: { open: 'price' } } },
  { icon: 'markets', label: 'Marché', hint: 'Ajouter un marché', href: { pathname: '/admin', params: { open: 'markets' } } },
  { icon: 'person', label: 'Producteur', hint: 'Ajouter au répertoire', href: { pathname: '/admin', params: { open: 'producers' } } },
  { icon: 'box', label: 'Produit', hint: 'Ajouter au catalogue', href: { pathname: '/admin', params: { open: 'products' } } },
  { icon: 'shield', label: 'Équipe', hint: 'Collecteurs, masquer', href: '/admin' },
];

const COLLECTOR_SHORTCUTS: Shortcut[] = [
  { icon: 'edit', label: 'Collecter', hint: 'Saisir un prix', href: '/collect' },
  { icon: 'prices', label: 'Prix', hint: 'Prix publiés', href: '/prices' },
];

const BUYER_SHORTCUTS: Shortcut[] = [
  { icon: 'messages', label: 'Mes demandes', hint: 'Suivre mes mises en relation', href: '/requests' },
  { icon: 'prices', label: 'Prix du jour', hint: 'Comparer les marchés', href: '/prices' },
];

function siteUrl(path: string): string | null {
  const base = getApiBaseUrl().replace(/\/api\/mobile\/v1$/, '');
  return base ? base + path : null;
}

function ProfileView({ user, token, onUpdated, onLogout }: { user: SessionUser; token: string | null; onUpdated: (user: SessionUser) => Promise<void>; onLogout: () => void }) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const role = user.is_admin ? 'Administrateur' : user.is_collector ? 'Collecteur terrain' : 'Acheteur';
  const shortcuts = user.is_admin ? ADMIN_SHORTCUTS : user.is_collector ? COLLECTOR_SHORTCUTS : BUYER_SHORTCUTS;
  const since = user.created_at ? new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(user.created_at)) : null;
  const initials = user.name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || '?';

  const changePhoto = async () => {
    try {
      const file = await pickImage([1, 1]);
      if (!file) return;
      setUploading(true);
      const response = await api<{ data: { user: SessionUser } }>('/me/avatar', { method: 'POST', token, body: formBody({}, { avatar: file }) });
      await onUpdated(response.data.user);
    } catch (cause) {
      Alert.alert('Photo non enregistrée', cause instanceof ApiError ? cause.message : 'Réessayez dans un instant.');
    } finally {
      setUploading(false);
    }
  };

  const openSite = (path: string) => {
    const url = siteUrl(path);
    if (url) void WebBrowser.openBrowserAsync(url);
  };

  const confirmLogout = () => {
    Alert.alert('Se déconnecter ?', 'Vous pourrez vous reconnecter à tout moment.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Me déconnecter', style: 'destructive', onPress: onLogout },
    ]);
  };

  return (
    <>
      <View style={styles.hero}>
        <View style={styles.heroGlow} />
        <Text style={styles.heroKicker}>{user.is_admin ? 'ESPACE ADMINISTRATEUR' : user.is_collector ? 'ESPACE COLLECTEUR' : 'ESPACE ACHETEUR'} · BÉNIN</Text>
        <View style={styles.heroRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Changer la photo de profil" onPress={() => void changePhoto()} style={styles.avatarWrap}>
            {user.avatar_url ? <Image source={{ uri: user.avatar_url }} style={styles.avatar} contentFit="cover" transition={200} /> : (
              <View style={[styles.avatar, styles.avatarEmpty]}><Text style={styles.avatarInitials}>{initials}</Text></View>
            )}
            <View style={styles.avatarBadge}>{uploading ? <ActivityIndicator size="small" color={colors.forest} /> : <AppIcon name="camera" size={14} color={colors.forest} />}</View>
          </Pressable>
          <View style={styles.heroCopy}>
            <Text numberOfLines={2} style={styles.heroName}>{user.name}</Text>
            <Text numberOfLines={1} style={styles.heroEmail}>{user.email}</Text>
            <View style={styles.roleChip}><AppIcon name={user.is_admin ? 'shield' : user.is_collector ? 'edit' : 'account'} size={13} color={colors.forestDark} /><Text style={styles.roleText}>{role}</Text></View>
          </View>
        </View>
        {since ? <Text style={styles.heroSince}>Membre depuis {since}</Text> : null}
      </View>

      <SectionTitle>{user.is_admin ? 'Administration' : 'Raccourcis'}</SectionTitle>
      <View style={styles.shortcutGrid}>
        {shortcuts.map((item) => (
          <Pressable key={item.label} accessibilityRole="button" onPress={() => router.navigate(item.href)} style={({ pressed }) => [styles.shortcut, pressed && styles.pressed]}>
            <View style={styles.shortcutIcon}><AppIcon name={item.icon} size={20} color={colors.forest} /></View>
            <Text numberOfLines={1} style={styles.shortcutLabel}>{item.label}</Text>
            <Text numberOfLines={2} style={styles.shortcutHint}>{item.hint}</Text>
          </Pressable>
        ))}
      </View>

      <SectionTitle>Mon compte</SectionTitle>
      <View style={styles.menuCard}>
        <MenuRow icon="camera" label={user.avatar_url ? 'Changer ma photo' : 'Ajouter une photo'} onPress={() => void changePhoto()} />
        <MenuRow icon="edit" label="Modifier mon nom ou mon e-mail" hint="Sur le site" onPress={() => openSite('/settings/profile')} />
        <MenuRow icon="lock" label="Changer mon mot de passe" hint="Sur le site" onPress={() => openSite('/settings/security')} />
        <MenuRow icon="info" label="Politique de confidentialité" onPress={() => { if (PRIVACY_URL) void WebBrowser.openBrowserAsync(PRIVACY_URL); }} />
        <MenuRow icon="logout" label="Me déconnecter" danger onPress={confirmLogout} last />
      </View>
      {!user.is_admin ? <Notice>Vos coordonnées personnelles restent protégées. Les producteurs ne les voient qu’après validation d’une demande.</Notice> : null}
    </>
  );
}

function MenuRow({ icon, label, hint, onPress, danger, last }: { icon: IconName; label: string; hint?: string; onPress: () => void; danger?: boolean; last?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.menuRow, !last && styles.menuRowBorder, pressed && styles.menuPressed]}>
      <View style={[styles.menuIcon, danger && styles.menuIconDanger]}><AppIcon name={icon} size={17} color={danger ? colors.red : colors.forest} /></View>
      <Text style={[styles.menuLabel, danger && styles.menuLabelDanger]}>{label}</Text>
      {hint ? <Text style={styles.menuHint}>{hint}</Text> : null}
      {!danger ? <AppIcon name="arrow" size={16} color={colors.muted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  eyebrow: { color: colors.leaf, fontSize: 12, fontWeight: '900', letterSpacing: 1.1, marginBottom: 7 },
  hero: { overflow: 'hidden', gap: 14, padding: 18, borderRadius: 22, backgroundColor: colors.forestDark },
  heroGlow: { position: 'absolute', right: -60, top: -70, width: 200, height: 200, borderRadius: 100, backgroundColor: colors.forest },
  heroKicker: { color: colors.lime, fontSize: 11, fontWeight: '900', letterSpacing: 1.2 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  avatarWrap: { width: 84, height: 84 },
  avatar: { width: 84, height: 84, borderRadius: 42, borderWidth: 3, borderColor: 'rgba(255,255,255,0.9)' },
  avatarEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.leaf },
  avatarInitials: { color: colors.white, fontSize: 30, fontWeight: '900' },
  avatarBadge: { position: 'absolute', right: -2, bottom: -2, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white, borderWidth: 2, borderColor: colors.forestDark },
  heroCopy: { flex: 1, minWidth: 0, gap: 4 },
  heroName: { color: colors.white, fontSize: 22, fontWeight: '900', lineHeight: 26 },
  heroEmail: { color: 'rgba(255,255,255,0.75)', fontSize: 14 },
  roleChip: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, backgroundColor: colors.lime },
  roleText: { color: colors.forestDark, fontSize: 12, fontWeight: '900' },
  heroSince: { color: 'rgba(255,255,255,0.6)', fontSize: 12 },
  shortcutGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  shortcut: { width: '31%', flexGrow: 1, minHeight: 112, gap: 6, padding: 12, borderRadius: 16, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  shortcutIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.pale },
  shortcutLabel: { color: colors.ink, fontSize: 14, fontWeight: '900' },
  shortcutHint: { color: colors.muted, fontSize: 12, lineHeight: 16 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  menuCard: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 18, overflow: 'hidden' },
  menuRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14 },
  menuRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.line },
  menuPressed: { backgroundColor: colors.background },
  menuIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.pale },
  menuIconDanger: { backgroundColor: '#F8E4E1' },
  menuLabel: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: '700' },
  menuLabelDanger: { color: colors.red },
  menuHint: { color: colors.muted, fontSize: 12 },
  formCard: { gap: 14, padding: 16, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 18 },
  formBadge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 18, backgroundColor: colors.pale },
  formBadgeText: { color: colors.forest, fontSize: 12, fontWeight: '900', letterSpacing: 0.7 },
  pendingText: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  consentBlock: { gap: 6, paddingTop: 2 },
  consentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  checkBox: { width: 19, height: 19, marginTop: 1, borderRadius: 5, borderWidth: 1.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  checkBoxOn: { backgroundColor: colors.forest, borderColor: colors.forest },
  consentText: { flex: 1, color: colors.ink, fontSize: 12, lineHeight: 18 },
  consentLink: { color: colors.forest, fontSize: 12, fontWeight: '800', textDecorationLine: 'underline', paddingLeft: 28 },
  switchMode: { paddingVertical: 3, alignItems: 'center' },
  switchText: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  switchLink: { color: colors.forest, fontWeight: '900' },
  verificationNote: { color: colors.muted, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  loadingCard: { padding: 20, backgroundColor: colors.white, borderRadius: 16 },
  privacyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, paddingHorizontal: 2 },
  privacyText: { flex: 1, color: colors.muted, fontSize: 13, lineHeight: 18 },
  modalBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: 'rgba(3, 30, 22, 0.66)' },
  modalCard: { width: '100%', maxWidth: 440, maxHeight: '85%', gap: 12, padding: 22, borderRadius: 20, backgroundColor: colors.white },
  modalKicker: { color: colors.leaf, fontSize: 12, fontWeight: '900', letterSpacing: 1.2 },
  modalTitle: { color: colors.ink, fontSize: 22, fontWeight: '900' },
  modalScroll: { maxHeight: 260 },
  modalItem: { color: colors.muted, fontSize: 13, lineHeight: 19, marginBottom: 9 },
  modalPolicyLink: { color: colors.forest, fontSize: 12, fontWeight: '800', textDecorationLine: 'underline', textAlign: 'center' },
  modalVersion: { color: colors.muted, fontSize: 12, textAlign: 'center', marginBottom: 2 },
});
