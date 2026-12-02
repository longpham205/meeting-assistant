import { meetAdapter } from './meet';
import type { PlatformAdapter } from './types';

export const PLATFORMS: PlatformAdapter[] = [meetAdapter];

export const findPlatform = (url: URL): PlatformAdapter | undefined => PLATFORMS.find((p) => p.matches(url));
