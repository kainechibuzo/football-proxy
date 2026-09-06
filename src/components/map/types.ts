import type { StyleProp, ViewStyle } from 'react-native';
import type { LatLng } from '@/lib/geo';

/**
 * OpenStreetMap standard tile layer. Usage policy: https://operations.osmfoundation.org/policies/tiles/
 * (fine for an app at this stage; switch to a paid/self-hosted tile provider before heavy production traffic).
 */
export const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const OSM_MAX_ZOOM = 19;
export const OSM_ATTRIBUTION = '© OpenStreetMap contributors';

export type SpotMapProps = {
  /** Where the car is parked. */
  spot: LatLng | null;
  /** Current device position (null until we get a fix). */
  user: LatLng | null;
  /** Premium checkpoints between the user and the car, in walking order (user → … → car). */
  waypoints?: LatLng[];
  /** Extra tappable pins (nearby parking). Rendered above tiles, below the user/car markers. */
  places?: MapPlace[];
  /** Id of the highlighted place (bigger, darker pin). */
  selectedPlaceId?: string | null;
  onPlacePress?: (place: MapPlace) => void;
  /** Draw the route line to this coordinate instead of to `spot` (e.g. selected parking). */
  routeTo?: LatLng | null;
  /** 'solid' for the Map screen, 'dashed' for Directions. */
  routeStyle?: 'solid' | 'dashed';
  /** Extra padding (px) so the fitted region clears floating UI at the bottom. */
  bottomPadding?: number;
  topPadding?: number;
  style?: StyleProp<ViewStyle>;
  /** Called when the map view is ready to receive `recenter()` calls. */
  onReady?: (api: SpotMapApi) => void;
};

export type MapPlace = LatLng & {
  id: string;
  /** Accessibility label / native callout title. */
  title: string;
  /** Pin colour class. */
  tone?: 'free' | 'paid' | 'unknown';
};

export type SpotMapApi = {
  /** Re-fit the viewport around user + spot (or just the spot). */
  recenter: () => void;
};
