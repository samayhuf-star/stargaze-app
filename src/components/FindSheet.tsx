import { useMemo, useState } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { findListMaxHeight, useKeyboardInset } from '../lib/keyboard';
import { searchCatalog, type SearchEntry } from '../sky/align';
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

function FindBody({ catalog, favoriteIds = [], onPick, onClose }: Omit<Props, 'visible'>) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const keyboardHeight = useKeyboardInset();
  const [q, setQ] = useState('');
  const results = useMemo(() => {
    if (q.trim()) return searchCatalog(catalog, q);
    const favs = favoriteIds.map((id) => catalog.find((e) => e.id === id)).filter((e): e is SearchEntry => !!e);
    const rest = searchCatalog(catalog, '').filter((e) => !favoriteIds.includes(e.id));
    return [...favs, ...rest];
  }, [catalog, q, favoriteIds]);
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
          <FindNativeAd />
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
  name: { color: NV.text, fontSize: 16, fontWeight: '700', flexShrink: 1 },
  sub: { color: NV.muted, fontSize: 12 },
  empty: { color: NV.muted, paddingVertical: 18, textAlign: 'center' },
});
