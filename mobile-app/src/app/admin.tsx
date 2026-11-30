import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader, AppIcon, EmptyBlock, ErrorBlock, Eyebrow, Field, LoadingBlock, Notice, PageFrame, PageTitle, PrimaryButton, SectionTitle } from '@/components/common';
import { OptionPicker, SelectField, type PickerOption } from '@/components/option-picker';
import { colors } from '@/constants/palette';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/session';
import { formatDate, formatPrice, formatQuantity, type AdminDashboard, type AdminOptions, type AdminPendingPrice, type AdminPendingRequest } from '@/lib/types';

const EMPTY_OPTIONS: AdminOptions = { products: [], markets: [], producers: [] };

function errorMessage(cause: unknown, fallback: string): string {
  return cause instanceof ApiError ? cause.message : fallback;
}

export default function AdminScreen() {
  const { token, user } = useSession();
  const [data, setData] = useState<AdminDashboard | null>(null);
  const [options, setOptions] = useState<AdminOptions>(EMPTY_OPTIONS);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [reviewing, setReviewing] = useState<AdminPendingRequest | null>(null);

  const load = useCallback(async () => {
    if (!token || !user?.is_admin) { setBusy(false); return; }
    setBusy(true);
    setError('');
    try {
      const [dashboard, formOptions] = await Promise.all([
        api<{ data: AdminDashboard }>('/admin/dashboard', { token }),
        api<{ data: AdminOptions }>('/admin/options', { token }),
      ]);
      setData(dashboard.data);
      setOptions(formOptions.data);
    } catch (cause) {
      setError(errorMessage(cause, 'Le tableau de bord admin est momentanément indisponible.'));
    } finally {
      setBusy(false);
    }
  }, [token, user?.is_admin]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const reviewPrice = (item: AdminPendingPrice, decision: 'published' | 'rejected') => {
    const publish = decision === 'published';
    Alert.alert(
      publish ? 'Publier ce prix ?' : 'Refuser cette fiche ?',
      `${item.product || 'Produit'} · ${item.market || 'Marché'} · ${formatPrice(item.price_xof)} par ${item.unit_snapshot}`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: publish ? 'Publier' : 'Refuser',
          style: publish ? 'default' : 'destructive',
          onPress: () => {
            void api('/admin/prices/' + item.id, { method: 'PATCH', token, body: { decision } })
              .then(() => load())
              .catch((cause) => setError(errorMessage(cause, 'La décision n’a pas pu être enregistrée.')));
          },
        },
      ],
    );
  };

  if (!user?.is_admin) {
    return (
      <PageFrame>
        <AppHeader />
        <EmptyBlock title="Espace réservé à l’équipe" text="Connectez-vous avec un compte administrateur pour saisir et valider les informations de marché." />
      </PageFrame>
    );
  }

  return (
    <>
      <PageFrame refreshing={busy && !!data} onRefresh={load}>
        <AppHeader subtitle="Panel d’administration" />
        <View>
          <Eyebrow>ÉQUIPE TERRAIN · BÉNIN</Eyebrow>
          <PageTitle title="Accueil admin" subtitle="Saisissez les prix du marché et traitez les demandes en attente." />
        </View>
        <View style={styles.statsRow}>
          <Stat value={data?.pending_request_count} label="demandes à valider" />
          <Stat value={data?.pending_price_count} label="fiches à valider" />
          <Stat value={data?.transaction_count} label="transactions déclarées" />
        </View>
        <PrimaryButton label="+ Nouvelle fiche prix" onPress={() => setSheetOpen(true)} />
        {error ? <ErrorBlock message={error} onRetry={load} /> : null}
        {busy && !data ? <LoadingBlock label="Chargement du tableau de bord…" /> : null}

        {data ? (
          <>
            <SectionTitle>Demandes à valider</SectionTitle>
            {data.pending_requests.length === 0 ? <EmptyBlock title="Aucune demande en attente" text="Les nouvelles demandes de mise en relation apparaîtront ici." /> : null}
            {data.pending_requests.map((item) => (
              <Pressable key={item.id} accessibilityRole="button" onPress={() => setReviewing(item)} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
                <View style={styles.cardCopy}>
                  <Text style={styles.cardTitle}>{item.organization || item.buyer || 'Acheteur'} — {item.product || 'Produit'}</Text>
                  <Text style={styles.cardMeta}>{[item.market, item.requested_volume, formatDate(item.created_at)].filter(Boolean).join(' · ')}</Text>
                </View>
                <AppIcon name="arrow" size={18} color={colors.forest} />
              </Pressable>
            ))}

            <SectionTitle>Fiches prix à valider</SectionTitle>
            {data.pending_prices.length === 0 ? <EmptyBlock title="Aucune fiche en attente" text="Les fiches saisies sont publiées après validation." /> : null}
            {data.pending_prices.map((item) => {
              const quantity = formatQuantity(item.available_quantity, item.unit_snapshot);
              return (
                <View key={item.id} style={styles.priceCard}>
                  <Text style={styles.cardTitle}>{item.product || 'Produit'} — {item.market || 'Marché'}</Text>
                  <Text style={styles.priceValue}>{formatPrice(item.price_xof)} <Text style={styles.cardMeta}>par {item.unit_snapshot}</Text></Text>
                  <Text style={styles.cardMeta}>{[quantity ? 'Offre : ' + quantity : null, item.quality, item.producer].filter(Boolean).join(' · ') || 'Sans précision'}</Text>
                  <Text style={styles.cardMeta}>Saisie par {item.collector || 'l’équipe'} · {formatDate(item.observed_at)}</Text>
                  <View style={styles.decisionRow}>
                    <Pressable accessibilityRole="button" onPress={() => reviewPrice(item, 'published')} style={({ pressed }) => [styles.decisionPrimary, pressed && styles.pressed]}><Text style={styles.decisionPrimaryText}>Publier</Text></Pressable>
                    <Pressable accessibilityRole="button" onPress={() => reviewPrice(item, 'rejected')} style={({ pressed }) => [styles.decisionSecondary, pressed && styles.pressed]}><Text style={styles.decisionSecondaryText}>Refuser</Text></Pressable>
                  </View>
                </View>
              );
            })}
            <Notice>Les exports CSV et la gestion du catalogue restent disponibles sur la version web de l’administration.</Notice>
          </>
        ) : null}
      </PageFrame>

      <PriceSheetModal visible={sheetOpen} options={options} token={token} onClose={() => setSheetOpen(false)} onSaved={() => { setSheetOpen(false); void load(); }} />
      <RequestReviewModal key={reviewing?.id ?? 'closed'} item={reviewing} options={options} token={token} onClose={() => setReviewing(null)} onDone={() => { setReviewing(null); void load(); }} />
    </>
  );
}

function Stat({ value, label }: { value?: number; label: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statValue}>{value ?? '—'}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function SheetFrame({ visible, title, onClose, children }: React.PropsWithChildren<{ visible: boolean; title: string; onClose: () => void }>) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.modalRoot}>
        <KeyboardAvoidingView style={styles.modalRoot} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.modalHeader}>
            <Pressable accessibilityRole="button" accessibilityLabel="Fermer" onPress={onClose} style={styles.closeButton}><AppIcon name="close" size={20} color={colors.forest} /></Pressable>
            <Text style={styles.modalTitle}>{title}</Text>
            <View style={styles.closeSpacer} />
          </View>
          <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

type PickerKind = 'product' | 'market' | 'producer' | null;

function PriceSheetModal({ visible, options, token, onClose, onSaved }: { visible: boolean; options: AdminOptions; token: string | null; onClose: () => void; onSaved: () => void }) {
  const [productId, setProductId] = useState('');
  const [marketId, setMarketId] = useState('');
  const [producerId, setProducerId] = useState('');
  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState('');
  const [quality, setQuality] = useState('');
  const [notes, setNotes] = useState('');
  const [picker, setPicker] = useState<PickerKind>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const product = options.products.find((item) => String(item.id) === productId);
  const market = options.markets.find((item) => String(item.id) === marketId);
  const producer = options.producers.find((item) => String(item.id) === producerId);
  const priceValue = Number.parseInt(price.replace(/\D/g, ''), 10);
  const quantityValue = quantity.trim() ? Number.parseFloat(quantity.replace(',', '.')) : null;
  const quantityInvalid = quantityValue !== null && !(quantityValue > 0);
  const canSubmit = !!product && !!market && priceValue > 0 && !quantityInvalid && !busy;

  const producerOptions: PickerOption[] = [
    { value: '', label: 'Aucun producteur précis' },
    ...sortByMarket(options.producers, marketId).map((item) => ({ value: String(item.id), label: item.name, description: [item.market, item.phone].filter(Boolean).join(' · ') })),
  ];

  const reset = () => {
    setProductId(''); setMarketId(''); setProducerId(''); setPrice(''); setQuantity(''); setQuality(''); setNotes(''); setError('');
  };

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setError('');
    try {
      await api('/admin/prices', {
        method: 'POST',
        token,
        body: {
          product_id: Number(productId),
          market_id: Number(marketId),
          producer_id: producerId ? Number(producerId) : null,
          price_xof: priceValue,
          available_quantity: quantityValue,
          quality: quality.trim() || null,
          notes: notes.trim() || null,
          // A minute in the past so a phone clock slightly ahead of the server still passes "before_or_equal:now".
          observed_at: new Date(Date.now() - 60_000).toISOString(),
        },
      });
      reset();
      Alert.alert('Fiche enregistrée', 'Elle sera publiée après validation.');
      onSaved();
    } catch (cause) {
      setError(errorMessage(cause, 'La fiche n’a pas pu être enregistrée.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SheetFrame visible={visible} title="Nouvelle fiche prix" onClose={onClose}>
      <View style={styles.form}>
        <SelectField label="Produit" value={product ? `${product.name} (${product.unit})` : null} placeholder="Choisir un produit" onPress={() => setPicker('product')} />
        <SelectField label="Marché" value={market?.name} placeholder="Choisir un marché" onPress={() => setPicker('market')} />
        <Field label={`Prix en F CFA${product?.unit ? ' par ' + product.unit : ''}`} value={price} onChangeText={setPrice} placeholder="Ex. 450" keyboardType="number-pad" />
        <Field label={`Quantité disponible${product?.unit ? ' en ' + product.unit : ''} (facultatif)`} value={quantity} onChangeText={setQuantity} placeholder="Ex. 120" keyboardType="decimal-pad" />
        {quantityInvalid ? <Text style={styles.formError}>La quantité doit être un nombre positif.</Text> : null}
        <SelectField label="Producteur (facultatif)" value={producer?.name} placeholder="Aucun producteur précis" onPress={() => setPicker('producer')} />
        <Field label="Qualité (facultatif)" value={quality} onChangeText={setQuality} placeholder="Ex. Calibre moyen, bien mûre" />
        <Field label="Note interne (facultatif)" value={notes} onChangeText={setNotes} placeholder="Observation de terrain" multiline />
        <Text style={styles.formHint}>Date du relevé : maintenant. La fiche reste en attente jusqu’à sa validation.</Text>
        {error ? <Text style={styles.formError}>{error}</Text> : null}
        <PrimaryButton label={busy ? 'Enregistrement…' : 'Enregistrer la fiche'} onPress={() => void submit()} disabled={!canSubmit} />
      </View>
      <OptionPicker visible={picker === 'product'} title="Choisir un produit" selectedValue={productId} options={options.products.map((item) => ({ value: String(item.id), label: item.name, description: [item.category, item.unit].filter(Boolean).join(' · ') }))} onSelect={(value) => { setProductId(value); setPicker(null); }} onClose={() => setPicker(null)} />
      <OptionPicker visible={picker === 'market'} title="Choisir un marché" selectedValue={marketId} options={options.markets.map((item) => ({ value: String(item.id), label: item.name, description: [item.commune, item.department].filter(Boolean).join(' · ') }))} onSelect={(value) => { setMarketId(value); setPicker(null); }} onClose={() => setPicker(null)} />
      <OptionPicker visible={picker === 'producer'} title="Choisir un producteur" subtitle={`${options.producers.length} producteurs`} selectedValue={producerId} options={producerOptions} onSelect={(value) => { setProducerId(value); setPicker(null); }} onClose={() => setPicker(null)} />
    </SheetFrame>
  );
}

function RequestReviewModal({ item, options, token, onClose, onDone }: { item: AdminPendingRequest | null; options: AdminOptions; token: string | null; onClose: () => void; onDone: () => void }) {
  const [producerId, setProducerId] = useState('');
  const [note, setNote] = useState('');
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const marketKey = item?.market_id ? String(item.market_id) : '';
  const producers = useMemo(() => sortByMarket(options.producers, marketKey), [options.producers, marketKey]);
  const producer = producers.find((entry) => String(entry.id) === producerId);

  const decide = async (decision: 'approved' | 'rejected') => {
    if (!item) return;
    setBusy(true);
    setError('');
    try {
      const response = await api<{ message: string }>('/admin/requests/' + item.id, {
        method: 'PATCH',
        token,
        body: { decision, producer_id: decision === 'approved' ? Number(producerId) : null, admin_note: note.trim() || null },
      });
      Alert.alert(decision === 'approved' ? 'Demande approuvée' : 'Demande rejetée', response.message);
      onDone();
    } catch (cause) {
      setError(errorMessage(cause, 'La décision n’a pas pu être enregistrée.'));
    } finally {
      setBusy(false);
    }
  };

  const confirmReject = () => {
    Alert.alert('Rejeter cette demande ?', 'L’acheteur sera informé que sa demande n’a pas été approuvée.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Rejeter', style: 'destructive', onPress: () => void decide('rejected') },
    ]);
  };

  return (
    <SheetFrame visible={!!item} title="Validation de la demande" onClose={onClose}>
      {item ? (
        <>
          <View style={styles.detailCard}>
            <Text style={styles.cardTitle}>{item.product || 'Produit'} · {item.market || 'Marché'}</Text>
            <DetailLine label="Acheteur" value={[item.buyer, item.organization].filter(Boolean).join(' · ') || 'Non précisé'} />
            <DetailLine label="Téléphone" value={item.phone} />
            <DetailLine label="Volume souhaité" value={item.requested_volume || 'Non précisé'} />
            <DetailLine label="Envoyée le" value={formatDate(item.created_at)} />
            {item.message ? <DetailLine label="Message" value={item.message} /> : null}
          </View>
          <View style={styles.form}>
            <SelectField label="Producteur à mettre en relation" value={producer ? `${producer.name} · ${producer.phone}` : null} placeholder="Choisir un producteur" onPress={() => setPicking(true)} />
            <Field label="Note (facultatif)" value={note} onChangeText={setNote} placeholder="Motif ou précision pour le suivi" multiline />
            <Notice>À l’approbation, le producteur et l’acheteur reçoivent un SMS ou WhatsApp avec les coordonnées de l’autre partie.</Notice>
            {error ? <Text style={styles.formError}>{error}</Text> : null}
            <PrimaryButton label={busy ? 'Envoi…' : 'Approuver et notifier'} onPress={() => void decide('approved')} disabled={busy || !producerId} />
            <PrimaryButton label="Rejeter la demande" onPress={confirmReject} disabled={busy} secondary />
          </View>
          <OptionPicker visible={picking} title="Choisir un producteur" subtitle="Producteurs de ce marché en premier" selectedValue={producerId} options={producers.map((entry) => ({ value: String(entry.id), label: entry.name, description: [entry.market, entry.phone].filter(Boolean).join(' · ') }))} onSelect={(value) => { setProducerId(value); setPicking(false); }} onClose={() => setPicking(false)} />
        </>
      ) : null}
    </SheetFrame>
  );
}

function DetailLine({ label, value }: { label: string; value: string }) {
  return <View style={styles.detailLine}><Text style={styles.detailLabel}>{label}</Text><Text style={styles.detailValue}>{value}</Text></View>;
}

/** Producers attached to the given market first, then the rest, each group alphabetical. */
function sortByMarket<T extends { market_id?: number | null; name: string }>(items: T[], marketId: string): T[] {
  if (!marketId) return items;
  return [...items].sort((a, b) => {
    const aLocal = String(a.market_id ?? '') === marketId ? 0 : 1;
    const bLocal = String(b.market_id ?? '') === marketId ? 0 : 1;
    return aLocal - bLocal || a.name.localeCompare(b.name, 'fr');
  });
}

const styles = StyleSheet.create({
  statsRow: { flexDirection: 'row', gap: 8 },
  statCard: { flex: 1, minWidth: 0, padding: 12, borderRadius: 15, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  statValue: { color: colors.forest, fontSize: 24, fontWeight: '900' },
  statLabel: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 2 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, padding: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16 },
  cardCopy: { flex: 1, gap: 4, minWidth: 0 },
  cardTitle: { color: colors.ink, fontSize: 16, fontWeight: '900' },
  cardMeta: { color: colors.muted, fontSize: 13, fontWeight: '400' },
  priceCard: { gap: 6, padding: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16 },
  priceValue: { color: colors.forest, fontSize: 19, fontWeight: '900' },
  decisionRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  decisionPrimary: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.forest },
  decisionPrimaryText: { color: colors.white, fontSize: 14, fontWeight: '800' },
  decisionSecondary: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  decisionSecondaryText: { color: colors.red, fontSize: 14, fontWeight: '800' },
  pressed: { opacity: 0.8 },
  modalRoot: { flex: 1, backgroundColor: colors.background },
  modalHeader: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: colors.white },
  closeButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: colors.pale },
  modalTitle: { color: colors.ink, fontSize: 16, fontWeight: '900' },
  closeSpacer: { width: 36 },
  modalContent: { padding: 16, gap: 16, paddingBottom: 36 },
  form: { gap: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 14 },
  formHint: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  formError: { color: colors.red, fontSize: 14, lineHeight: 20 },
  detailCard: { gap: 10, backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 16 },
  detailLine: { gap: 2 },
  detailLabel: { color: colors.muted, fontSize: 12 },
  detailValue: { color: colors.ink, fontSize: 15, fontWeight: '700' },
});
