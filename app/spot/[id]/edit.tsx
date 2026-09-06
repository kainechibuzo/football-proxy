import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Screen } from '@/components/Screen';
import { Button, Header, IconButton, Input, Label, Toggle, Txt } from '@/components/ui';
import { useApp } from '@/store/AppStore';
import { colors, radii } from '@/theme';

/** 9. Edit Spot */
export default function EditSpotScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { spots, currentSpot, updateSpot, deleteSpot, toggleFavorite } = useApp();
  const spot = spots.find((s) => s.id === id) ?? currentSpot ?? spots[0];

  const [name, setName] = useState(spot?.name ?? '');
  const [notes, setNotes] = useState(spot?.notes ?? '');
  const [favorite, setFavorite] = useState(spot?.isFavorite ?? false);

  if (!spot) {
    return (
      <Screen>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Txt color={colors.textSecondary}>This spot no longer exists.</Txt>
          <Button title="Back to Home" variant="ghost" onPress={() => router.replace('/(tabs)/home')} />
        </View>
      </Screen>
    );
  }

  const save = () => {
    updateSpot(spot.id, { name: name.trim() || spot.name, notes });
    if (favorite !== spot.isFavorite) toggleFavorite(spot.id);
    router.back();
  };

  const copyAddress = async () => {
    await Clipboard.setStringAsync([spot.addressLine1, spot.addressLine2, spot.country].filter(Boolean).join(', '));
  };

  const confirmDelete = () => {
    const del = () => {
      deleteSpot(spot.id);
      router.replace('/(tabs)/home');
    };
    if (Platform.OS === 'web') {
      // eslint-disable-next-line no-alert
      if (window.confirm('Delete this spot? This cannot be undone.')) del();
      return;
    }
    Alert.alert('Delete Spot', 'Delete this spot? This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: del },
    ]);
  };

  return (
    <Screen>
      <Header
        title="Edit Spot"
        onBack={() => router.back()}
        style={{ marginHorizontal: -16 }}
        right={
          <Pressable onPress={save} hitSlop={8} accessibilityRole="button">
            <Txt weight="semibold" size={13} color={colors.primary}>
              Save
            </Txt>
          </Pressable>
        }
      />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Label style={{ marginTop: 10 }}>Location Name</Label>
        <Input value={name} onChangeText={setName} placeholder="e.g. Office garage" />

        <Label style={{ marginTop: 18 }}>Address</Label>
        <View style={styles.addressBox}>
          <View style={{ flex: 1 }}>
            <Txt size={12} color={colors.textSecondary} lineHeight={18}>
              {[spot.addressLine1, spot.addressLine2, spot.country].filter(Boolean).join('\n')}
            </Txt>
          </View>
          <IconButton size={32} onPress={copyAddress} accessibilityLabel="Copy address">
            <Feather name="copy" size={16} color={colors.textSecondary} />
          </IconButton>
        </View>

        <Label style={{ marginTop: 18 }}>Notes</Label>
        <Input value={notes} onChangeText={setNotes} multiline placeholder="Level, row, pillar, landmarks…" />

        <View style={styles.favRow}>
          <Txt weight="semibold" size={12}>
            Add to Favorites
          </Txt>
          <Toggle value={favorite} onValueChange={setFavorite} />
        </View>

        <View style={{ height: 22 }} />
        <Button
          title="Delete Spot"
          variant="danger-outline"
          icon={<Feather name="trash-2" size={15} color={colors.danger} />}
          onPress={confirmDelete}
        />
        <View style={{ flex: 1 }} />
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  addressBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingVertical: 10,
    paddingLeft: 12,
    paddingRight: 6,
    backgroundColor: '#fff',
  },
  favRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
  },
});
