import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { AppIcon, EmptyBlock, ErrorBlock, Field, LoadingBlock, PrimaryButton, SectionTitle } from '@/components/common';
import { OptionPicker, SelectField } from '@/components/option-picker';
import { SheetFrame, sheetStyles } from '@/components/sheet-frame';
import { colors } from '@/constants/palette';
import { api, ApiError, formBody, type UploadFile } from '@/lib/api';
import { pickImage } from '@/lib/pick-image';
import type { AdminCatalog, AdminCollector, CatalogItem, Market } from '@/lib/types';

export type CatalogKind = 'markets' | 'producers' | 'products';

const TABS: { key: CatalogKind | 'collectors'; label: string }[] = [
  { key: 'markets', label: 'Marchés' },
  { key: 'producers', label: 'Producteurs' },
  { key: 'products', label: 'Produits' },
  { key: 'collectors', label: 'Collecteurs' },
];

const ADD_LABEL: Record<CatalogKind, string> = { markets: 'Ajouter un marché', producers: 'Ajouter un producteur', products: 'Ajouter un produit' };

function errorMessage(cause: unknown, fallback: string): string {
  return cause instanceof ApiError ? cause.message : fallback;
}

/**
 * Catalogue management for admins on the phone: markets, producers, products (add, hide/show) and
 * the collector role. `openForm` lets the account screen jump straight to an "add" form.
 */
export function AdminCatalogSection({ token, markets, openForm, onFormOpened, onChanged }: {
  token: string | null;
  markets: Market[];
  openForm: CatalogKind | null;
  onFormOpened: () => void;
  onChanged: () => void;
}) {
  const [tab, setTab] = useState<CatalogKind | 'collectors'>('markets');
  const [catalog, setCatalog] = useState<AdminCatalog | null>(null);
  const [collectors, setCollectors] = useState<AdminCollector[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState<CatalogKind | null>(null);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setBusy(true);
    setError('');
    try {
      const [catalogResponse, collectorResponse] = await Promise.all([
        api<{ data: AdminCatalog }>('/admin/catalog', { token }),
        api<{ data: AdminCollector[] }>('/admin/collectors', { token }),
      ]);
      setCatalog(catalogResponse.data);
      setCollectors(collectorResponse.data);
    } catch (cause) {
      setError(errorMessage(cause, 'Le catalogue est momentanément indisponible.'));
    } finally {
      setBusy(false);
    }
  }, [token]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  // A shortcut asked for a form: open it once (state adjusted during render), then clear the request.
  const [handled, setHandled] = useState<CatalogKind | null>(null);
  if (openForm !== handled) {
    setHandled(openForm);
    if (openForm) { setTab(openForm); setForm(openForm); }
  }
  useEffect(() => { if (openForm) onFormOpened(); }, [openForm, onFormOpened]);

  const toggleItem = (kind: CatalogKind, item: CatalogItem) => {
    const hide = item.is_active;
    Alert.alert(
      hide ? `Masquer « ${item.name} » ?` : `Réactiver « ${item.name} » ?`,
      hide ? 'Il n’apparaîtra plus dans l’application ni sur le site. Rien n’est supprimé.' : 'Il sera de nouveau visible.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: hide ? 'Masquer' : 'Réactiver',
          style: hide ? 'destructive' : 'default',
          onPress: () => {
            void api(`/admin/${kind}/${item.id}/toggle`, { method: 'PATCH', token })
              .then(() => { void load(); onChanged(); })
              .catch((cause) => setError(errorMessage(cause, 'Le changement n’a pas été enregistré.')));
          },
        },
      ],
    );
  };

  const toggleCollector = (item: AdminCollector) => {
    void api<{ message: string }>('/admin/collectors/' + item.id, { method: 'PATCH', token })
      .then((response) => { Alert.alert('Rôle mis à jour', response.message); void load(); })
      .catch((cause) => setError(errorMessage(cause, 'Le rôle n’a pas été modifié.')));
  };

  const items = tab === 'collectors' ? [] : catalog?.[tab] ?? [];
  const visibleItems = showAll ? items : items.slice(0, 8);
  const collectorItems = collectors ?? [];
  const visibleCollectors = showAll ? collectorItems : collectorItems.slice(0, 8);
  const total = tab === 'collectors' ? collectorItems.length : items.length;

  return (
    <View style={styles.section}>
      <SectionTitle>Catalogue et équipe</SectionTitle>
      <View style={styles.tabs}>
        {TABS.map((entry) => {
          const active = entry.key === tab;
          return (
            <Pressable key={entry.key} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => { setTab(entry.key); setShowAll(false); }} style={[styles.tab, active && styles.tabActive]}>
              <Text numberOfLines={1} style={[styles.tabText, active && styles.tabTextActive]}>{entry.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {tab !== 'collectors' ? (
        <Pressable accessibilityRole="button" onPress={() => setForm(tab)} style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}>
          <AppIcon name="plus" size={18} color={colors.white} />
          <Text style={styles.addText}>{ADD_LABEL[tab]}</Text>
        </Pressable>
      ) : (
        <Text style={styles.hint}>Un collecteur peut saisir des prix depuis l’application. Ses fiches restent à valider par l’équipe.</Text>
      )}

      {error ? <ErrorBlock message={error} onRetry={load} /> : null}
      {busy && !catalog ? <LoadingBlock label="Chargement du catalogue…" /> : null}

      {catalog && tab !== 'collectors' ? (
        items.length === 0 ? <EmptyBlock title="Rien pour l’instant" text="Ajoutez le premier élément avec le bouton ci-dessus." /> : (
          <View style={styles.list}>
            {visibleItems.map((item, index) => (
              <View key={item.id} style={[styles.row, index > 0 && styles.rowBorder, !item.is_active && styles.rowOff]}>
                {item.image_url ? <Image source={{ uri: item.image_url }} style={styles.thumb} contentFit="cover" /> : (
                  <View style={[styles.thumb, styles.thumbEmpty]}><AppIcon name={tab === 'markets' ? 'markets' : tab === 'producers' ? 'person' : 'box'} size={18} color={colors.forest} /></View>
                )}
                <View style={styles.rowCopy}>
                  <Text numberOfLines={1} style={styles.rowTitle}>{item.name}</Text>
                  <Text numberOfLines={1} style={styles.rowMeta}>{[item.subtitle, item.detail].filter(Boolean).join(' · ') || '—'}{item.is_active ? '' : ' · masqué'}</Text>
                </View>
                <Switch value={item.is_active} onValueChange={() => toggleItem(tab, item)} trackColor={{ true: colors.leaf, false: colors.line }} thumbColor={colors.white} accessibilityLabel={`${item.name} visible`} />
              </View>
            ))}
          </View>
        )
      ) : null}

      {collectors && tab === 'collectors' ? (
        collectorItems.length === 0 ? <EmptyBlock title="Aucun compte confirmé" text="Les utilisateurs apparaissent ici après avoir confirmé leur e-mail." /> : (
          <View style={styles.list}>
            {visibleCollectors.map((item, index) => (
              <View key={item.id} style={[styles.row, index > 0 && styles.rowBorder]}>
                <View style={[styles.thumb, styles.thumbEmpty, styles.thumbRound]}><Text style={styles.initial}>{item.name.slice(0, 1).toUpperCase()}</Text></View>
                <View style={styles.rowCopy}>
                  <Text numberOfLines={1} style={styles.rowTitle}>{item.name}</Text>
                  <Text numberOfLines={1} style={styles.rowMeta}>{item.is_collector ? 'Collecteur · ' : ''}{item.email}</Text>
                </View>
                <Switch value={item.is_collector} onValueChange={() => toggleCollector(item)} trackColor={{ true: colors.leaf, false: colors.line }} thumbColor={colors.white} accessibilityLabel={`${item.name} collecteur`} />
              </View>
            ))}
          </View>
        )
      ) : null}

      {total > 8 ? (
        <Pressable onPress={() => setShowAll(!showAll)} style={styles.more}><Text style={styles.moreText}>{showAll ? 'Afficher moins' : `Tout afficher (${total})`}</Text></Pressable>
      ) : null}

      <MarketForm visible={form === 'markets'} token={token} onClose={() => setForm(null)} onSaved={() => { setForm(null); void load(); onChanged(); }} />
      <ProducerForm visible={form === 'producers'} token={token} markets={markets} onClose={() => setForm(null)} onSaved={() => { setForm(null); void load(); onChanged(); }} />
      <ProductForm visible={form === 'products'} token={token} onClose={() => setForm(null)} onSaved={() => { setForm(null); void load(); onChanged(); }} />
    </View>
  );
}

function ImageField({ label, image, onChange }: { label: string; image: UploadFile | null; onChange: (file: UploadFile | null) => void }) {
  const choose = async () => {
    try {
      const file = await pickImage([4, 3]);
      if (file) onChange(file);
    } catch {
      Alert.alert('Photo indisponible', 'La galerie n’a pas pu être ouverte.');
    }
  };
  return (
    <View style={styles.imageField}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Pressable accessibilityRole="button" onPress={() => void choose()} style={({ pressed }) => [styles.imagePick, pressed && styles.pressed]}>
        {image ? <Image source={{ uri: image.uri }} style={styles.imagePreview} contentFit="cover" /> : (
          <View style={styles.imagePlaceholder}><AppIcon name="camera" size={22} color={colors.forest} /><Text style={styles.imagePlaceholderText}>Choisir une photo</Text></View>
        )}
      </Pressable>
      {image ? <Pressable onPress={() => onChange(null)}><Text style={styles.removeImage}>Retirer la photo</Text></Pressable> : null}
    </View>
  );
}

function useSubmit(token: string | null, path: string, success: string, onSaved: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (body: FormData, reset: () => void) => {
    setBusy(true);
    setError('');
    try {
      await api(path, { method: 'POST', token, body });
      reset();
      Alert.alert('Enregistré', success);
      onSaved();
    } catch (cause) {
      setError(errorMessage(cause, 'L’enregistrement a échoué. Réessayez.'));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, submit };
}

function MarketForm({ visible, token, onClose, onSaved }: { visible: boolean; token: string | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState('');
  const [commune, setCommune] = useState('');
  const [department, setDepartment] = useState('');
  const [hours, setHours] = useState('');
  const [phone, setPhone] = useState('');
  const [image, setImage] = useState<UploadFile | null>(null);
  const { busy, error, submit } = useSubmit(token, '/admin/markets', 'Le marché est ajouté.', onSaved);
  const reset = () => { setName(''); setCommune(''); setDepartment(''); setHours(''); setPhone(''); setImage(null); };

  return (
    <SheetFrame visible={visible} title="Nouveau marché" onClose={onClose}>
      <View style={sheetStyles.form}>
        <Field label="Nom du marché" value={name} onChangeText={setName} placeholder="Ex. Marché de Glazoué" />
        <Field label="Commune (facultatif)" value={commune} onChangeText={setCommune} placeholder="Ex. Glazoué" />
        <Field label="Département (facultatif)" value={department} onChangeText={setDepartment} placeholder="Ex. Collines" />
        <Field label="Jours et horaires (facultatif)" value={hours} onChangeText={setHours} placeholder="Ex. Tous les 5 jours, 6 h – 18 h" />
        <Field label="Téléphone du marché (facultatif)" value={phone} onChangeText={setPhone} placeholder="+229 01 97 00 00 00" keyboardType="phone-pad" />
        <ImageField label="Photo (facultatif)" image={image} onChange={setImage} />
        {error ? <Text style={sheetStyles.error}>{error}</Text> : null}
        <PrimaryButton label={busy ? 'Enregistrement…' : 'Ajouter le marché'} disabled={busy || !name.trim()} onPress={() => void submit(formBody({
          name: name.trim(), commune: commune.trim(), department: department.trim(), opening_hours: hours.trim(), contact_phone: normalizePhone(phone),
        }, { image }), reset)} />
      </View>
    </SheetFrame>
  );
}

function ProducerForm({ visible, token, markets, onClose, onSaved }: { visible: boolean; token: string | null; markets: Market[]; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState('');
  const [organization, setOrganization] = useState('');
  const [phone, setPhone] = useState('');
  const [marketId, setMarketId] = useState('');
  const [commune, setCommune] = useState('');
  const [consent, setConsent] = useState(true);
  const [picking, setPicking] = useState(false);
  const { busy, error, submit } = useSubmit(token, '/admin/producers', 'Le producteur est ajouté au répertoire.', onSaved);
  const market = markets.find((item) => String(item.id) === marketId);
  const reset = () => { setName(''); setOrganization(''); setPhone(''); setMarketId(''); setCommune(''); setConsent(true); };

  return (
    <SheetFrame visible={visible} title="Nouveau producteur" onClose={onClose}>
      <View style={sheetStyles.form}>
        <Field label="Nom du producteur" value={name} onChangeText={setName} placeholder="Ex. Koffi Agbo" autoCapitalize="words" />
        <Field label="Coopérative ou groupement (facultatif)" value={organization} onChangeText={setOrganization} placeholder="Ex. Coop maraîchère de Houéyiho" />
        <Field label="Téléphone" value={phone} onChangeText={setPhone} placeholder="+229 01 97 00 00 00" keyboardType="phone-pad" />
        <SelectField label="Marché" value={market?.name} placeholder="Choisir un marché" onPress={() => setPicking(true)} />
        <Field label="Commune (facultatif)" value={commune} onChangeText={setCommune} placeholder="Ex. Cotonou" />
        <View style={styles.consentRow}>
          <Text style={styles.consentText}>Le producteur accepte d’être prévenu par SMS ou WhatsApp lors d’une mise en relation.</Text>
          <Switch value={consent} onValueChange={setConsent} trackColor={{ true: colors.leaf, false: colors.line }} thumbColor={colors.white} />
        </View>
        <Text style={sheetStyles.hint}>Numéro au format international : +229 suivi du numéro. Un 0 ou un espace en trop est corrigé automatiquement.</Text>
        {error ? <Text style={sheetStyles.error}>{error}</Text> : null}
        <PrimaryButton label={busy ? 'Enregistrement…' : 'Ajouter le producteur'} disabled={busy || !name.trim() || !phone.trim() || !marketId} onPress={() => void submit(formBody({
          name: name.trim(), organization: organization.trim(), phone: normalizePhone(phone), market_id: marketId, commune: commune.trim(), notification_consent: consent,
        }), reset)} />
      </View>
      <OptionPicker visible={picking} title="Choisir un marché" selectedValue={marketId} options={markets.map((item) => ({ value: String(item.id), label: item.name, description: [item.commune, item.department].filter(Boolean).join(' · ') }))} onSelect={(value) => { setMarketId(value); setPicking(false); }} onClose={() => setPicking(false)} />
    </SheetFrame>
  );
}

function ProductForm({ visible, token, onClose, onSaved }: { visible: boolean; token: string | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [unit, setUnit] = useState('kg');
  const [image, setImage] = useState<UploadFile | null>(null);
  const { busy, error, submit } = useSubmit(token, '/admin/products', 'Le produit est ajouté au catalogue.', onSaved);
  const reset = () => { setName(''); setCategory(''); setUnit('kg'); setImage(null); };

  return (
    <SheetFrame visible={visible} title="Nouveau produit" onClose={onClose}>
      <View style={sheetStyles.form}>
        <Field label="Nom du produit" value={name} onChangeText={setName} placeholder="Ex. Carotte" />
        <Field label="Catégorie (facultatif)" value={category} onChangeText={setCategory} placeholder="Ex. Légume racine" />
        <Field label="Unité de vente" value={unit} onChangeText={setUnit} placeholder="Ex. kg, panier, tas" />
        <ImageField label="Photo (facultatif)" image={image} onChange={setImage} />
        {error ? <Text style={sheetStyles.error}>{error}</Text> : null}
        <PrimaryButton label={busy ? 'Enregistrement…' : 'Ajouter le produit'} disabled={busy || !name.trim() || !unit.trim()} onPress={() => void submit(formBody({
          name: name.trim(), category: category.trim(), unit: unit.trim(),
        }, { image }), reset)} />
      </View>
    </SheetFrame>
  );
}

/** "01 97 00 00 00" or "22901970000" → "+2290197000000"; the server checks the final format. */
function normalizePhone(value: string): string {
  const digits = value.replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+')) return digits;
  if (digits.startsWith('00')) return '+' + digits.slice(2);
  if (digits.startsWith('229')) return '+' + digits;
  return '+229' + digits;
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  tabs: { flexDirection: 'row', gap: 6, padding: 4, borderRadius: 14, backgroundColor: colors.pale },
  tab: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 10, paddingHorizontal: 4 },
  tabActive: { backgroundColor: colors.white, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  tabText: { color: colors.muted, fontSize: 12, fontWeight: '800' },
  tabTextActive: { color: colors.forest },
  addButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, backgroundColor: colors.forest },
  addText: { color: colors.white, fontSize: 15, fontWeight: '800' },
  hint: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  list: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, minHeight: 64 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  rowOff: { opacity: 0.55 },
  thumb: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.pale },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  thumbRound: { borderRadius: 22 },
  initial: { color: colors.forest, fontSize: 17, fontWeight: '900' },
  rowCopy: { flex: 1, minWidth: 0, gap: 3 },
  rowTitle: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  rowMeta: { color: colors.muted, fontSize: 12 },
  more: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 12 },
  moreText: { color: colors.forest, fontSize: 14, fontWeight: '800' },
  pressed: { opacity: 0.82 },
  fieldLabel: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  imageField: { gap: 6 },
  imagePick: { height: 150, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: '#C9D9BE', backgroundColor: colors.background, overflow: 'hidden' },
  imagePreview: { width: '100%', height: '100%' },
  imagePlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  imagePlaceholderText: { color: colors.forest, fontSize: 14, fontWeight: '700' },
  removeImage: { color: colors.red, fontSize: 13, fontWeight: '700' },
  consentRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  consentText: { flex: 1, color: colors.ink, fontSize: 13, lineHeight: 19 },
});
