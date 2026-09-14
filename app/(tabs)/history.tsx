import React, { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons, Feather } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { TabBar } from '@/components/TabBar';
import { Card, Header, IconButton, Segmented, Txt } from '@/components/ui';
import { useApp } from '@/store/AppStore';
import { useAuth } from '@/store/AuthStore';
import { FREE_HISTORY_LIMIT, type Spot } from '@/data/mock';
import { groupForSpot, timeLabelForSpot, type SpotGroup } from '@/lib/spotTime';
import { colors } from '@/theme';

type Filter = 'All' | 'Favorites' | 'Recent';
const GROUP_ORDER: SpotGroup[] = ['Today', 'Yesterday', 'This Week', 'Earlier'];

/** 6. View Spot History */
export default function HistoryScreen() {
  const router = useRouter();
  const { spots, toggleFavorite, deleteSpot } = useApp();
  const [filter, setFilter] = useState<Filter>('All');

  const { isPremium } = useAuth();
  // Free tier: the most recent spots are always available (the core loop is never gated);
  // older history is a premium feature.
  const visibleSpots = isPremium ? spots : spots.slice(0, FREE_HISTORY_LIMIT);
  const hiddenCount = spots.length - visibleSpots.length;

  const sections = useMemo(() => {
    const now = new Date();
    const grouped = visibleSpots.map((s) => ({ spot: s, group: groupForSpot(s, now), timeLabel: timeLabelForSpot(s, now) }));
    let list = grouped;
    if (filter === 'Favorites') list = grouped.filter((g) => g.spot.isFavorite);
    if (filter === 'Recent') list = grouped.filter((g) => g.group === 'Today' || g.group === 'Yesterday');
    return GROUP_ORDER.map((g) => ({ title: g, data: list.filter((x) => x.group === g) })).filter((s) => s.data.length > 0);
  }, [visibleSpots, filter]);

  const onMore = (spot: Spot) => {
    const del = () => deleteSpot(spot.id);
    if (Platform.OS === 'web') {
      // eslint-disable-next-line no-alert
      if (window.confirm(`Delete "${spot.name}" from your history?`)) del();
      return;
    }
    Alert.alert(spot.name, undefined, [
      { text: 'Edit', onPress: () => router.push({ pathname: '/spot/[id]/edit', params: { id: spot.id } }) },
      { text: 'Delete', style: 'destructive', onPress: del },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Screen withTabBar>
        <Header title="Spot History" onBack={() => router.replace('/(tabs)/home')} style={{ marginHorizontal: -16 }} />

        <View style={{ marginTop: 8, marginBottom: 6 }}>
          <Segmented<Filter> options={['All', 'Favorites', 'Recent']} value={filter} onChange={setFilter} />
        </View>

        {sections.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="time-outline" size={36} color={colors.textMuted} />
            <Txt size={13} color={colors.textSecondary} center style={{ marginTop: 10 }}>
              {filter === 'All' ? 'No spots saved yet.' : filter === 'Favorites' ? 'No favorites yet.' : 'Nothing saved recently.'}
            </Txt>
            {filter === 'All' ? (
              <Txt size={12} color={colors.textMuted} center style={{ marginTop: 4 }}>
                Tap Mark My Spot on Home to save your first one.
              </Txt>
            ) : null}
          </View>
        ) : (
          sections.map((section) => (
            <View key={section.title} style={{ marginTop: 16 }}>
              <Txt weight="semibold" size={12} style={{ marginBottom: 10 }}>
                {section.title}
              </Txt>
              {section.data.map(({ spot, timeLabel }) => (
                <Pressable
                  key={spot.id}
                  onPress={() => router.push({ pathname: '/spot/[id]', params: { id: spot.id } })}
                  style={({ pressed }) => [pressed && { opacity: 0.9 }]}
                >
                  <Card style={styles.item}>
                    <View style={styles.pin}>
                      <Ionicons name="location-outline" size={18} color={colors.text} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Txt weight="semibold" size={13}>
                        {spot.name}
                      </Txt>
                      <Txt size={11} color={colors.textSecondary} style={{ marginTop: 2 }}>
                        {spot.addressLine2}
                      </Txt>
                      <Txt size={10} color={colors.textMuted} style={{ marginTop: 2 }}>
                        {timeLabel}
                      </Txt>
                    </View>
                    <IconButton size={32} onPress={() => toggleFavorite(spot.id)}>
                      <Ionicons
                        name={spot.isFavorite ? 'star' : 'star-outline'}
                        size={17}
                        color={spot.isFavorite ? colors.star : colors.textSecondary}
                      />
                    </IconButton>
                    <IconButton size={32} onPress={() => onMore(spot)} style={{ marginRight: -6 }}>
                      <Feather name="more-vertical" size={17} color={colors.textSecondary} />
                    </IconButton>
                  </Card>
                </Pressable>
              ))}
            </View>
          ))
        )}
        {hiddenCount > 0 ? (
          <Pressable onPress={() => router.push('/paywall')} style={({ pressed }) => [pressed && { opacity: 0.9 }]} accessibilityRole="button" accessibilityLabel="Unlock extended history">
            <Card style={styles.upsell}>
              <View style={styles.upsellIcon}>
                <Ionicons name="lock-closed" size={15} color={colors.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt weight="semibold" size={12}>
                  {hiddenCount} older spot{hiddenCount === 1 ? '' : 's'} in your history
                </Txt>
                <Txt size={11} color={colors.textSecondary} style={{ marginTop: 2 }}>
                  Free keeps your last {FREE_HISTORY_LIMIT}. Unlock Findr Pro to see everything.
                </Txt>
              </View>
              <Feather name="chevron-right" size={16} color={colors.textMuted} />
            </Card>
          </Pressable>
        ) : null}
        <View style={{ height: 24 }} />
      </Screen>
      <TabBar active="history" />
    </View>
  );
}

const styles = StyleSheet.create({
  upsell: { flexDirection: 'row', alignItems: 'center', marginTop: 16, paddingVertical: 12 },
  upsellIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  pin: { width: 28, alignItems: 'flex-start' },
  empty: { alignItems: 'center', paddingVertical: 60 },
});
