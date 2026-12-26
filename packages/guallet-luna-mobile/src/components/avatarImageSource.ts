import type { ImageSourcePropType, ImageURISource } from 'react-native';

function isSourceArray(
  source: ImageSourcePropType,
): source is readonly ImageURISource[] {
  return Array.isArray(source);
}

// Expo Image expects a mutable array, while React Native accepts readonly lists.
export function avatarImageSource(source: ImageSourcePropType) {
  return isSourceArray(source) ? [...source] : source;
}
