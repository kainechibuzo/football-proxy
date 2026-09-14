/**
 * Platform-resolved map component.
 * Metro picks SpotMap.native.tsx on iOS/Android and SpotMap.web.tsx on web.
 */
export { SpotMap } from './SpotMap';
export type { MapPlace, SpotMapApi, SpotMapProps } from './types';
