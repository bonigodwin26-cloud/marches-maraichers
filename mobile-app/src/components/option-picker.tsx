import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/common';
import { colors } from '@/constants/palette';

export type PickerOption = { value: string; label: string; description?: string };

/** Centered list sheet used for filters and admin form selects. */
export function OptionPicker({ visible, title, subtitle, selectedValue, options, onSelect, onClose }: {
  visible: boolean;
  title: string;
  subtitle?: string;
  selectedValue: string;
  options: PickerOption[];
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable accessibilityRole="button" accessibilityLabel="Fermer la liste" onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={styles.menu}>
          <View style={styles.header}>
            <View style={styles.heading}>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.subtitle}>{subtitle ?? `${options.length} choix disponibles`}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Fermer" onPress={onClose} style={styles.close}>
              <AppIcon name="close" size={18} color={colors.forest} />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            {options.length === 0 ? <Text style={styles.empty}>Aucun choix disponible.</Text> : null}
            {options.map((option) => {
              const active = selectedValue === option.value;
              return (
                <Pressable key={option.value || 'all'} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => onSelect(option.value)} style={({ pressed }) => [styles.option, active && styles.optionActive, pressed && styles.pressed]}>
                  <View style={styles.optionCopy}>
                    <Text numberOfLines={1} style={[styles.optionLabel, active && styles.optionLabelActive]}>{option.label}</Text>
                    {option.description ? <Text numberOfLines={1} style={styles.optionDescription}>{option.description}</Text> : null}
                  </View>
                  {active ? <AppIcon name="check" size={18} color={colors.forest} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** Form field that opens an OptionPicker. */
export function SelectField({ label, value, placeholder, onPress }: { label: string; value?: string | null; placeholder: string; onPress: () => void }) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label} : ${value || placeholder}`} onPress={onPress} style={({ pressed }) => [styles.select, pressed && styles.pressed]}>
        <Text numberOfLines={1} style={[styles.selectText, !value && styles.selectPlaceholder]}>{value || placeholder}</Text>
        <Text style={styles.caret}>⌄</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22, backgroundColor: 'rgba(5, 31, 22, 0.38)' },
  menu: { width: '100%', maxWidth: 420, maxHeight: '78%', overflow: 'hidden', borderRadius: 20, backgroundColor: colors.white },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 17, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  heading: { flex: 1, gap: 3 },
  title: { color: colors.ink, fontSize: 17, fontWeight: '900' },
  subtitle: { color: colors.muted, fontSize: 13 },
  close: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 17, backgroundColor: colors.pale },
  empty: { color: colors.muted, fontSize: 14, padding: 17 },
  option: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 17, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  optionActive: { backgroundColor: colors.pale },
  optionCopy: { flex: 1, gap: 3 },
  optionLabel: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  optionLabelActive: { color: colors.forest, fontWeight: '900' },
  optionDescription: { color: colors.muted, fontSize: 12 },
  pressed: { opacity: 0.8 },
  fieldGroup: { gap: 6 },
  fieldLabel: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  select: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.white, paddingHorizontal: 13 },
  selectText: { flex: 1, color: colors.ink, fontSize: 15 },
  selectPlaceholder: { color: '#98A59C' },
  caret: { color: colors.muted, fontSize: 15, fontWeight: '900' },
});
