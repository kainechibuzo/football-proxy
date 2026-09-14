import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, Linking, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather, Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { SpotMap, type MapPlace, type SpotMapApi } from '@/components/map';
import { useWebStatusBar } from '@/components/PhoneFrame';
import { Button, IconButton, Txt } from '@/components/ui';
import { formatDistance, formatDuration, travelSeconds, WALKING_SPEED_MPS, DRIVING_SPEED_MPS, estimatedRouteMeters, type LatLng } from '@/lib/geo';
import { searchPlaces, type PlaceSuggestion } from '@/lib/geocode';
import { describeLocationError, getCurrentFix, type Fix } from '@/lib/location';
import {
  DEFAULT_RADIUS_METERS,
  RADIUS_OPTIONS_METERS,
  accessLabel,
  describeParkingError,
  feeLabel,
  findNearbyParking,
  kindLabel,
  placeTitle,
  type ParkingKind,
  type ParkingPlace,
} from '@/lib/parking';
import { useApp } from '@/store/AppStore';
import { colors, fonts, radii, shadows } from '@/theme';

const SHEET_MIN = 210;

/** Open the platform maps app with directions to a parking place. */
function openExternalDirections(lat: number, lon: number, label: string, mode: 'walk' | 'drive') {
  const q = `${lat},${lon}`;
  const name = encodeURIComponent(label);
  const url =
    Platform.OS === 'ios'
      ? `maps://?daddr=${q}&dirflg=${mode === 'walk' ? 'w' : 'd'}&q=${name}`
      : Platform.OS === 'android'
        ? `google.navigation:q=${q}&mode=${mode === 'walk' ? 'w' : 'd'}`
        : `https://www.openstreetmap.org/directions?engine=${mode === 'walk' ? 'fossgis_osrm_foot' : 'fossgis_osrm_car'}&route=;${lat}%2C${lon}`;
  const fallback = `https://www.google.com/maps/dir/?api=1&destination=${q}&travelmode=${mode === 'walk' ? 'walking' : 'driving'}`;
  Linking.openURL(url).catch(() => Linking.openURL(fallback));
}

function KindIcon({ kind, color = colors.text, size = 16 }: { kind: ParkingKind; color?: string; size?: number }) {
  switch (kind) {
    case 'garage':
    case 'underground':
    case 'rooftop':
      return <MaterialIcons name="garage" size={size + 2} color={color} />;
    case 'street':
      return <MaterialIcons name="add-road" size={size + 1} color={color} />;
    default:
      return <MaterialIcons name="local-parking" size={size} color={color} />;
  }
}

type Center = { point: LatLng; label: string; kind: 'me' | 'search' };

/** Find Nearby Parking — free tier. OpenStreetMap data via Overpass, no API keys. */
export default function FindParkingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { settings, lastFix, setLastFix } = useApp();
  const { setLight } = useWebStatusBar();
  useFocusEffect(
    React.useCallback(() => {
      setLight(false);
    }, [setLight]),
  );

  const [fix, setFix] = useState<Fix | null>(lastFix);
  const [center, setCenter] = useState<Center | null>(lastFix ? { point: lastFix, label: 'Around you', kind: 'me' } : null);
  const [radius, setRadius] = useState<number>(DEFAULT_RADIUS_METERS);
  const [places, setPlaces] = useState<ParkingPlace[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ title: string; message: string } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'free' | 'garage' | 'street'>('all');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [noMatch, setNoMatch] = useState<string | null>(null);
  const mapApi = useRef<SpotMapApi | null>(null);
  const listRef = useRef<FlatList<ParkingPlace>>(null);
  const onMapReady = useCallback((api: SpotMapApi) => {
    mapApi.current = api;
  }, []);

  /* ---------------- location ---------------- */
  const locate = useCallback(async () => {
    try {
      const f = await getCurrentFix({ timeoutMs: 12000 });
      setFix(f);
      setLastFix(f);
      setCenter((c) => (c && c.kind === 'search' ? c : { point: f, label: 'Around you', kind: 'me' }));
      setError(null);
    } catch (e) {
      if (!center) setError(describeLocationError(e));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setLastFix]);

  useEffect(() => {
    void locate();
  }, [locate]);

  /* ---------------- overpass search ---------------- */
  const search = useCallback(
    async (c: Center, r: number, force = false) => {
      setLoading(true);
      setError(null);
      try {
        const result = await findNearbyParking(c.point, r, { force });
        setPlaces(result.places);
        setSelectedId((id) => (id && result.places.some((p) => p.id === id) ? id : null));
        if (result.places.length === 0) setError({ title: 'No parking mapped here', message: `OpenStreetMap has no parking tagged within ${formatDistance(r, settings.distanceUnit)} of ${c.label.toLowerCase()}. Try a wider radius.` });
      } catch (e) {
        setPlaces([]);
        setError(describeParkingError(e));
      } finally {
        setLoading(false);
      }
    },
    [settings.distanceUnit],
  );

  useEffect(() => {
    if (center) void search(center, radius);
  }, [center, radius, search]);

  /* ---------------- destination search ---------------- */
  // Explicit search only (Return key / search button). Nominatim's usage policy forbids
  // client-side auto-complete, so nothing is requested while the user is still typing.
  const searchSeq = useRef(0);
  const runSearch = useCallback(async () => {
    const q = query.trim();
    if (q.length < 3) {
      setSuggestions([]);
      return;
    }
    const seq = ++searchSeq.current;
    setSearching(true);
    setSearchFocused(true);
    setNoMatch(null);
    const rows = await searchPlaces(q, fix);
    if (seq !== searchSeq.current) return;
    setSuggestions(rows);
    setSearching(false);
    setNoMatch(rows.length === 0 ? q : null);
  }, [query, fix]);

  const chooseSuggestion = (s: PlaceSuggestion) => {
    Keyboard.dismiss();
    setSearchFocused(false);
    setSuggestions([]);
    setNoMatch(null);
    setQuery(s.title);
    setCenter({ point: { latitude: s.latitude, longitude: s.longitude }, label: s.title, kind: 'search' });
  };

  const backToMe = () => {
    setQuery('');
    setSuggestions([]);
    setNoMatch(null);
    if (fix) setCenter({ point: fix, label: 'Around you', kind: 'me' });
    else void locate();
  };

  /* ---------------- derived ---------------- */
  const visible = useMemo(() => {
    switch (filter) {
      case 'free':
        return places.filter((p) => p.fee === 'free');
      case 'garage':
        return places.filter((p) => p.kind === 'garage' || p.kind === 'underground' || p.kind === 'rooftop');
      case 'street':
        return places.filter((p) => p.kind === 'street');
      default:
        return places;
    }
  }, [places, filter]);

  const selected = visible.find((p) => p.id === selectedId) ?? null;

  const mapPlaces = useMemo<MapPlace[]>(
    () => visible.map((p) => ({ id: p.id, latitude: p.latitude, longitude: p.longitude, title: placeTitle(p), tone: p.fee })),
    [visible],
  );

  const onPlacePress = useCallback(
    (mp: MapPlace) => {
      setSelectedId(mp.id);
      const idx = visible.findIndex((p) => p.id === mp.id);
      if (idx >= 0) listRef.current?.scrollToIndex({ index: idx, viewPosition: 0.5, animated: true });
    },
    [visible],
  );

  const distanceFromUser = (p: ParkingPlace) => (fix ? estimatedRouteMeters(fix, p) : null);

  /* ---------------- render ---------------- */
  return (
    <View style={{ flex: 1, backgroundColor: colors.mapBase }}>
      <StatusBar style="dark" />
      <View style={{ flex: 1 }}>
        <SpotMap
          spot={null}
          user={fix}
          places={mapPlaces}
          selectedPlaceId={selectedId}
          onPlacePress={onPlacePress}
          routeTo={selected ? { latitude: selected.latitude, longitude: selected.longitude } : null}
          routeStyle="dashed"
          topPadding={insets.top + 110}
          bottomPadding={SHEET_MIN}
          style={StyleSheet.absoluteFill}
          onReady={onMapReady}
        />

        {/* Top: back + search */}
        <View style={[styles.top, { paddingTop: insets.top + 6 }]} pointerEvents="box-none">
          <View style={styles.searchRow}>
            <IconButton size={40} bg="#fff" style={styles.fab} onPress={() => router.back()} accessibilityLabel="Back">
              <Ionicons name="arrow-back" size={20} color={colors.text} />
            </IconButton>
            <View style={[styles.searchBox, styles.fab]}>
              <Pressable onPress={() => void runSearch()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Search" style={{ marginRight: 6 }}>
                <Feather name="search" size={15} color={query.trim().length >= 3 ? colors.primary : colors.textMuted} />
              </Pressable>
              <TextInput
                value={query}
                onChangeText={(v) => {
                  setQuery(v);
                  if (suggestions.length) setSuggestions([]);
                  if (noMatch) setNoMatch(null);
                }}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
                placeholder="Search a destination…"
                placeholderTextColor={colors.textMuted}
                returnKeyType="search"
                onSubmitEditing={() => void runSearch()}
                blurOnSubmit={false}
                style={styles.searchInput}
                accessibilityLabel="Search a destination"
              />
              {searching ? <ActivityIndicator size="small" color={colors.primary} /> : null}
              {query.length > 0 && !searching ? (
                <Pressable onPress={backToMe} hitSlop={8} accessibilityRole="button" accessibilityLabel="Clear search">
                  <Feather name="x" size={16} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Radius chips */}
          <View style={styles.chips}>
            {RADIUS_OPTIONS_METERS.map((r) => (
              <Pressable
                key={r}
                onPress={() => setRadius(r)}
                accessibilityRole="button"
                accessibilityState={{ selected: r === radius }}
                accessibilityLabel={`Within ${formatDistance(r, settings.distanceUnit)}`}
                style={[styles.chip, r === radius && styles.chipActive]}
              >
                <Txt size={11} weight="semibold" color={r === radius ? '#fff' : colors.text}>
                  {formatDistance(r, settings.distanceUnit)}
                </Txt>
              </Pressable>
            ))}
            <View style={{ flex: 1 }} />
            {center?.kind === 'search' ? (
              <Pressable onPress={backToMe} style={[styles.chip, styles.chipGhost]} accessibilityRole="button" accessibilityLabel="Search around me">
                <MaterialIcons name="my-location" size={13} color={colors.primary} />
                <Txt size={11} weight="semibold" color={colors.primary} style={{ marginLeft: 4 }}>
                  Around me
                </Txt>
              </Pressable>
            ) : null}
          </View>

          {/* Suggestions / no-match notice */}
          {searchFocused && noMatch && suggestions.length === 0 && !searching ? (
            <View style={[styles.suggestions, styles.fab, styles.suggestion]}>
              <Feather name="info" size={14} color={colors.textSecondary} style={{ marginRight: 8 }} />
              <Txt size={12} color={colors.textSecondary} style={{ flex: 1 }} numberOfLines={2}>
                Nothing found for “{noMatch}”. Try a street, landmark or area name.
              </Txt>
            </View>
          ) : null}
          {searchFocused && suggestions.length > 0 ? (
            <View style={[styles.suggestions, styles.fab]}>
              {suggestions.map((s) => (
                <Pressable key={s.id} onPress={() => chooseSuggestion(s)} style={({ pressed }) => [styles.suggestion, pressed && { backgroundColor: '#F8FAFC' }]} accessibilityRole="button">
                  <Ionicons name="location-outline" size={16} color={colors.textSecondary} style={{ marginRight: 8 }} />
                  <View style={{ flex: 1 }}>
                    <Txt size={13} weight="semibold" numberOfLines={1}>
                      {s.title}
                    </Txt>
                    <Txt size={11} color={colors.textSecondary} numberOfLines={1}>
                      {s.subtitle}
                    </Txt>
                  </View>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>

        {/* Recenter */}
        <View style={[styles.controls, { bottom: SHEET_MIN + 14 }]}>
          <IconButton size={38} bg="#fff" style={styles.fab} onPress={() => mapApi.current?.recenter()} accessibilityLabel="Recenter map">
            <MaterialIcons name="navigation" size={18} color={colors.primary} />
          </IconButton>
        </View>

        {/* Bottom sheet */}
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <View style={styles.sheetHeader}>
            <View style={{ flex: 1 }}>
              <Txt weight="semibold" size={13} numberOfLines={1}>
                {loading ? 'Searching OpenStreetMap…' : visible.length > 0 ? `${visible.length} parking option${visible.length === 1 ? '' : 's'}` : 'Nearby parking'}
              </Txt>
              <Txt size={11} color={colors.textSecondary} numberOfLines={1} style={{ marginTop: 1 }}>
                {center ? `${center.label} · within ${formatDistance(radius, settings.distanceUnit)}` : 'Locating you…'}
              </Txt>
            </View>
            {loading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <IconButton size={32} onPress={() => center && search(center, radius, true)} accessibilityLabel="Refresh">
                <Feather name="refresh-cw" size={15} color={colors.textSecondary} />
              </IconButton>
            )}
          </View>

          {/* Filters */}
          <View style={styles.filters}>
            {(
              [
                ['all', 'All'],
                ['free', 'Free'],
                ['garage', 'Garages'],
                ['street', 'Street'],
              ] as const
            ).map(([id, label]) => (
              <Pressable
                key={id}
                onPress={() => setFilter(id)}
                accessibilityRole="button"
                accessibilityState={{ selected: filter === id }}
                style={[styles.filter, filter === id && styles.filterActive]}
              >
                <Txt size={11} weight={filter === id ? 'semibold' : 'medium'} color={filter === id ? colors.primary : colors.textSecondary}>
                  {label}
                </Txt>
              </Pressable>
            ))}
          </View>

          {selected ? (
            <SelectedCard place={selected} distance={distanceFromUser(selected)} unit={settings.distanceUnit} onClose={() => setSelectedId(null)} />
          ) : error && visible.length === 0 ? (
            <View style={styles.empty}>
              <Feather name="info" size={16} color={colors.textSecondary} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Txt size={12} weight="semibold">
                  {error.title}
                </Txt>
                <Txt size={11} color={colors.textSecondary} style={{ marginTop: 2 }} lineHeight={16}>
                  {error.message}
                </Txt>
              </View>
              <Button title="Retry" variant="outline" size="md" onPress={() => (center ? search(center, radius, true) : locate())} textStyle={{ fontSize: 12 }} style={{ paddingHorizontal: 12, height: 34 }} />
            </View>
          ) : (
            <FlatList
              ref={listRef}
              data={visible}
              horizontal
              keyExtractor={(p) => p.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingRight: 8 }}
              onScrollToIndexFailed={() => {}}
              renderItem={({ item }) => <PlaceCard place={item} distance={distanceFromUser(item)} unit={settings.distanceUnit} onPress={() => setSelectedId(item.id)} />}
              ListEmptyComponent={
                loading ? null : (
                  <Txt size={12} color={colors.textMuted} style={{ paddingVertical: 14 }}>
                    {filter === 'all' ? 'No results yet.' : 'Nothing matches this filter.'}
                  </Txt>
                )
              }
            />
          )}

          <Txt size={9} color={colors.textMuted} style={{ marginTop: 8 }}>
            Parking data © OpenStreetMap contributors (Overpass API). Coverage and fee info depend on what has been mapped.
          </Txt>
        </View>
      </View>
    </View>
  );
}

function FeePill({ fee }: { fee: ParkingPlace['fee'] }) {
  const bg = fee === 'free' ? '#DCFCE7' : fee === 'paid' ? colors.primaryLight : '#F1F5F9';
  const fg = fee === 'free' ? colors.successDark : fee === 'paid' ? colors.primary : colors.textSecondary;
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Txt size={10} weight="bold" color={fg}>
        {feeLabel(fee)}
      </Txt>
    </View>
  );
}

function PlaceCard({ place, distance, unit, onPress }: { place: ParkingPlace; distance: number | null; unit: 'Miles' | 'Kilometers'; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${placeTitle(place)}, ${kindLabel(place.kind)}, ${feeLabel(place.fee)}`} style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}>
      <View style={styles.cardTop}>
        <View style={styles.cardIcon}>
          <KindIcon kind={place.kind} color={colors.primary} />
        </View>
        <FeePill fee={place.fee} />
      </View>
      <Txt weight="semibold" size={12} numberOfLines={1} style={{ marginTop: 8 }}>
        {placeTitle(place)}
      </Txt>
      <Txt size={11} color={colors.textSecondary} numberOfLines={1} style={{ marginTop: 2 }}>
        {place.name ? kindLabel(place.kind) : accessLabel(place.access) ?? (place.capacity ? `${place.capacity} spaces` : 'Tap for details')}
      </Txt>
      <Txt size={11} weight="semibold" color={colors.text} style={{ marginTop: 6 }}>
        {distance != null ? `${formatDistance(distance, unit)} · ${formatDuration(travelSeconds(distance, WALKING_SPEED_MPS))} walk` : formatDistance(place.distanceMeters, unit)}
      </Txt>
    </Pressable>
  );
}

function SelectedCard({ place, distance, unit, onClose }: { place: ParkingPlace; distance: number | null; unit: 'Miles' | 'Kilometers'; onClose: () => void }) {
  const facts = [kindLabel(place.kind), accessLabel(place.access), place.capacity ? `${place.capacity} spaces` : null, place.openingHours ? `Hours: ${place.openingHours}` : null, ...place.notes].filter(Boolean) as string[];
  return (
    <View style={styles.selected}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <View style={[styles.cardIcon, { marginRight: 10 }]}>
          <KindIcon kind={place.kind} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Txt weight="bold" size={14} numberOfLines={1} style={{ flex: 1, marginRight: 8 }}>
              {placeTitle(place)}
            </Txt>
            <FeePill fee={place.fee} />
          </View>
          <Txt size={11} color={colors.textSecondary} numberOfLines={2} style={{ marginTop: 3 }} lineHeight={15}>
            {facts.join(' · ')}
          </Txt>
          <Txt size={12} weight="semibold" style={{ marginTop: 6 }}>
            {distance != null
              ? `${formatDistance(distance, unit)} away · ${formatDuration(travelSeconds(distance, WALKING_SPEED_MPS))} walk · ${formatDuration(travelSeconds(distance, DRIVING_SPEED_MPS))} drive`
              : `${formatDistance(place.distanceMeters, unit)} from search centre`}
          </Txt>
        </View>
        <IconButton size={28} onPress={onClose} style={{ marginRight: -6, marginTop: -4 }} accessibilityLabel="Close details">
          <Feather name="x" size={16} color={colors.textMuted} />
        </IconButton>
      </View>
      <View style={{ flexDirection: 'row', marginTop: 12 }}>
        <Button
          title="Drive"
          icon={<Ionicons name="car" size={16} color="#fff" />}
          size="md"
          onPress={() => openExternalDirections(place.latitude, place.longitude, placeTitle(place), 'drive')}
          style={{ flex: 1, marginRight: 8 }}
          textStyle={{ fontSize: 13 }}
        />
        <Button
          title="Walk"
          variant="outline"
          icon={<MaterialIcons name="directions-walk" size={17} color={colors.primary} />}
          size="md"
          onPress={() => openExternalDirections(place.latitude, place.longitude, placeTitle(place), 'walk')}
          style={{ flex: 1 }}
          textStyle={{ fontSize: 13 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: 0, right: 0, paddingHorizontal: 12 },
  searchRow: { flexDirection: 'row', alignItems: 'center' },
  searchBox: {
    flex: 1,
    height: 40,
    marginLeft: 10,
    borderRadius: 20,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 13, color: colors.text, paddingVertical: 0 },
  chips: { flexDirection: 'row', alignItems: 'center', marginTop: 8, paddingLeft: 50 },
  chip: {
    height: 26,
    paddingHorizontal: 10,
    borderRadius: 13,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginRight: 6,
    ...shadows.card,
  },
  chipActive: { backgroundColor: colors.primary },
  chipGhost: { marginRight: 0 },
  suggestions: { marginTop: 8, marginLeft: 50, backgroundColor: '#fff', borderRadius: radii.md, overflow: 'hidden' },
  suggestion: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  controls: { position: 'absolute', right: 14 },
  fab: { ...shadows.card },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: SHEET_MIN,
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 12,
    ...shadows.float,
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  filters: { flexDirection: 'row', marginBottom: 10 },
  filter: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radii.pill, backgroundColor: '#F1F5F9', marginRight: 6 },
  filterActive: { backgroundColor: colors.primaryLight },
  card: {
    width: 168,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 10,
    marginRight: 8,
    backgroundColor: '#fff',
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: radii.pill },
  selected: { borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 12, backgroundColor: '#fff' },
  empty: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
});
