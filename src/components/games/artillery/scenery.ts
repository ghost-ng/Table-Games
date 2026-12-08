import { Asset } from 'expo-asset';

const images = {
  cosmic: {
    aurora: require('../../../../assets/artillery/aurora.webp'),
    sunset: require('../../../../assets/artillery/sunset.webp'),
    crystal: require('../../../../assets/artillery/crystal.webp'),
    synthwave: require('../../../../assets/artillery/synthwave.webp'),
  },
  neon: {
    aurora: require('../../../../assets/artillery/arcade-aurora.webp'),
    sunset: require('../../../../assets/artillery/arcade-sunset.webp'),
    crystal: require('../../../../assets/artillery/arcade-crystal.webp'),
    synthwave: require('../../../../assets/artillery/arcade-synthwave.webp'),
  },
  retro: {
    aurora: require('../../../../assets/artillery/retro-aurora.webp'),
    sunset: require('../../../../assets/artillery/retro-sunset.webp'),
    crystal: require('../../../../assets/artillery/retro-crystal.webp'),
    synthwave: require('../../../../assets/artillery/retro-synthwave.webp'),
  },
};
const naturalImages = {
  aurora: require('../../../../assets/artillery/realistic-aurora.webp'),
  sunset: require('../../../../assets/artillery/realistic-sunset.webp'),
  forest: require('../../../../assets/artillery/realistic-forest.webp'),
  coast: require('../../../../assets/artillery/realistic-coast.webp'),
  alpine: require('../../../../assets/artillery/realistic-alpine.webp'),
};
const digitalImages = {
  aurora: require('../../../../assets/artillery/digital-aurora.webp'),
  sunset: require('../../../../assets/artillery/digital-sunset.webp'),
  forest: require('../../../../assets/artillery/digital-forest.webp'),
  coast: require('../../../../assets/artillery/digital-coast.webp'),
  alpine: require('../../../../assets/artillery/digital-alpine.webp'),
};
const spaceImages = {
  lunar: require('../../../../assets/artillery/space-lunar.webp'),
  gasgiant: require('../../../../assets/artillery/space-gasgiant.webp'),
  volcanic: require('../../../../assets/artillery/space-volcanic.webp'),
};
export type ArtilleryScenery = keyof typeof images.cosmic | keyof typeof naturalImages | keyof typeof spaceImages;
export type ArtilleryStyle = keyof typeof images | 'realistic' | 'digital';

/** Incompatible IDs resolve to the style's Aurora image as a defensive fallback. */
export function sceneryUrl(scene: ArtilleryScenery, style: ArtilleryStyle = 'cosmic'): string {
  if(style==='digital')return Asset.fromModule(digitalImages[scene as keyof typeof digitalImages]??digitalImages.aurora).uri;
  if (scene === 'lunar' || scene === 'gasgiant' || scene === 'volcanic') {
    return Asset.fromModule(style === 'cosmic' || style === 'realistic' ? spaceImages[scene] : images[style].aurora).uri;
  }
  if (style === 'realistic') {
    const natural = scene === 'crystal' || scene === 'synthwave' ? 'aurora' : scene;
    return Asset.fromModule(naturalImages[natural]).uri;
  }
  const stylized = scene === 'forest' || scene === 'coast' || scene === 'alpine' ? 'aurora' : scene;
  return Asset.fromModule(images[style][stylized]).uri;
}
