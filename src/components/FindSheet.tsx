import { useMemo, useState } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { findListMaxHeight, useKeyboardInset } from '../lib/keyboard';
import { searchCatalog, type SearchEntry } from '../sky/align';
import { router } from 'expo-router';
import rawSky from '../data/sky-data.json';
import { LORE } from '../data/lore';
import { FindNativeAd } from './ads/FindNativeAd';
import { NV } from '../sky/theme';

type Props = { visible: boolean; catalog: SearchEntry[]; favoriteIds?: string[]; onPick: (e: SearchEntry) => void; onClose: () => void };

export function FindSheet({ visible, catalog, favoriteIds = [], onPick, onClose }: Props) {
  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent onRequestClose={onClose}>
      {visible ? <FindBody catalog={catalog} favoriteIds={favoriteIds} onPick={onPick} onClose={onClose} /> : null}
    </Modal>
  );
}

const CHIPS = ['All', 'Planets', 'Stars', 'Constellations'] as const;
type Chip = (typeof CHIPS)[number];
const CONSTS = (rawSky as unknown as { constellations: { id: string; name: string }[] }).constellations.filter((c, i, a) => a.findIndex((x) => x.id === c.id) === i);

function FindBody({ catalog, favoriteIds = [], onPick, onClose }: Omit<Props, 'visible'>) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const keyboardHeight = useKeyboardInset();
  const [q, setQ] = useState('');
  const [chip, setChip] = useState<Chip>('All');
  const results = useMemo(() => {
    const base = q.trim() ? searchCatalog(catalog, q, 40) : (() => {
      const favs = favoriteIds.map((id) => catalog.find((e) => e.id === id)).filter((e): e is SearchEntry => !!e);
      const rest = searchCatalog(catalog, '').filter((e) => !favoriteIds.includes(e.id));
      return [...favs, ...rest];
    })();
    if (chip === 'Planets') return base.filter((e) => e.kind === 'planet' || e.kind === 'moon');
    if (chip === 'Stars') return base.filter((e) => e.kind === 'star');
    return base;
  }, [catalog, q, favoriteIds, chip]);
  const consts = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return CONSTS.filter((c) => !needle || c.name.toLowerCase().includes(needle) || c.id.toLowerCase() === needle);
  }, [q]);
  const listMax = findListMaxHeight(height, keyboardHeight, insets.top);
  const sheetMax = Math.max(listMax + 120, height - insets.top - keyboardHeight - 8);
  // The modal is edge to edge, so the avoiding view already starts at the top of the screen.
  const keyboardOffset = 0;

  const close = () => {
    Keyboard.dismiss();
    setQ('');
    onClose();
  };
  const pick = (item: SearchEntry) => {
    Keyboard.dismiss();
    setQ('');
    onPick(item);
  };

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={keyboardOffset}>
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable
          style={[styles.sheet, { paddingBottom: keyboardHeight > 0 ? 12 : insets.bottom + 12, maxHeight: sheetMax }]}
          onPress={() => {}}
        >
          <View style={styles.handle} />
          <Text style={styles.kicker}>Search</Text>
          <Text style={styles.title}>Find in the sky</Text>
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Try Jupiter, Sirius, Orion, M31"
            placeholderTextColor={NV.muted}
            style={styles.input}
            autoFocus
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="while-editing"
            onSubmitEditing={Keyboard.dismiss}
          />
          <View style={styles.chips}>
            {CHIPS.map((c) => (
              <Pressable key={c} onPress={() => setChip(c)} accessibilityRole="button" accessibilityState={{ selected: chip === c }} style={[styles.chip, chip === c && styles.chipOn]}>
                <Text style={[styles.chipText, chip === c && { color: NV.ink }]}>{c}</Text>
              </Pressable>
            ))}
          </View>
          <FindNativeAd />
          {chip === 'Constellations' ? (
            <FlatList
              data={consts}
              keyExtractor={(c) => c.id}
              keyboardShouldPersistTaps="handled"
              style={{ maxHeight: listMax }}
              ListEmptyComponent={<Text style={styles.empty}>No constellation by that name.</Text>}
              renderItem={({ item }) => (
                <Pressable style={({ pressed }) => [styles.row, pressed && styles.pressed]} accessibilityRole="button" onPress={() => { close(); router.push(`/constellation/${item.id}`); }}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={styles.sub}>{LORE[item.id]?.creature ?? 'Constellation'}</Text>
                </Pressable>
              )}
            />
          ) : (
          <FlatList
            data={results}
            keyExtractor={(e) => e.id}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            style={{ maxHeight: listMax }}
            ListEmptyComponent={<Text style={styles.empty}>Nothing by that name. Try a star, planet or Messier number.</Text>}
            renderItem={({ item }) => (
              <Pressable
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                onPress={() => pick(item)}
                accessibilityRole="button"
                accessibilityLabel={`${item.name}, ${item.sub}`}
              >
                <Text style={styles.name}>{favoriteIds.includes(item.id) ? '★ ' : ''}{item.name}</Text>
                <Text style={styles.sub}>{item.sub}</Text>
              </Pressable>
            )}
          />
          )}
        </Pressable>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(5,7,14,0.62)' },
  sheet: {
    backgroundColor: NV.raised,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: NV.glassBorder,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 10,
  },
  handle: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, backgroundColor: 'rgba(245,248,255,0.28)', marginBottom: 2 },
  kicker: { color: NV.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase' },
  title: { color: NV.text, fontSize: 22, fontWeight: '800', marginTop: -4 },
  input: {
    color: NV.text,
    backgroundColor: NV.glass,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: NV.glassBorder,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 16,
    minHeight: 48,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: NV.glassBorder,
  },
  pressed: { opacity: 0.6 },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 14, minHeight: 36, borderRadius: 18, borderWidth: 1, borderColor: NV.glassBorder, justifyContent: 'center' },
  chipOn: { backgroundColor: NV.accent, borderColor: NV.accent },
  chipText: { color: NV.text, fontSize: 13, fontWeight: '700' },
  name: { color: NV.text, fontSize: 16, fontWeight: '700', flexShrink: 1 },
  sub: { color: NV.muted, fontSize: 12 },
  empty: { color: NV.muted, paddingVertical: 18, textAlign: 'center' },
});
