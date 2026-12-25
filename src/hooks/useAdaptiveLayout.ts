import { Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useVerticalBarEdgeIOS, VerticalBarEdgeIOS } from 'expo-status-bar';
import { Hinge, isAvailable as isHingeAPIAvailable, useHinge } from 'expo-hinge';

export type AdaptiveSizeClass = 'compact' | 'expanded' | 'wide';

export interface AdaptiveLayoutInfo {
  /** Full logical window dimensions in points (updates live on fold/unfold, rotate, Split View) */
  windowWidth: number;
  windowHeight: number;
  /** Usable horizontal content width after asymmetric iPhone Duo side-rail / landscape safe areas */
  contentWidth: number;
  isLandscape: boolean;
  /** True on iPhone Duo unfolded (626pt+ / 890pt), iPad mini 8 (756pt / 1158pt), and larger iPads */
  isSplitLayout: boolean;
  /** True on wide landscape canvases (iPad mini 8 landscape, iPhone Duo landscape >= 860pt) */
  isWideLandscape: boolean;
  sizeClass: AdaptiveSizeClass;
  /** Readable container max width for centered content & forms on large displays */
  maxContentWidth: number;
  /** Responsive horizontal screen padding */
  horizontalPadding: number;
  /** Recommended grid columns for photo vault & card galleries */
  galleryColumns: number;
  /** Live iOS 27.1+ UIHingeInteraction state (iPhone Duo), or null on non-foldable devices */
  hinge: Hinge | null;
  hingeAPISupported: boolean;
  /** Live iOS 27.1+ vertical system side rail edge on iPhone Duo ('leading' | 'trailing' | null) */
  verticalBarEdge: VerticalBarEdgeIOS | null;
  /** Human-readable layout summary for diagnostics */
  layoutLabel: string;
}

/**
 * Unified Apple Size-Class, Dynamic Scene Geometry, iPhone Duo Side Rail & Hinge hook.
 *
 * Follows Apple iOS 27 & iPadOS adaptive guidelines:
 * - Layout adapts dynamically to live window dimensions & asymmetric safe area insets
 *   (covers iPhone Duo 5.4" outer 1398×2034, 7.6" inner 1878×2670, and iPad mini 8 8.5" 2316×1512)
 * - Uses `expo-hinge` (`UIHingeInteraction`) safely for posture awareness without breaking layout
 */
export function useAdaptiveLayout(): AdaptiveLayoutInfo {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const hinge = useHinge();
  const hingeAPISupported = isHingeAPIAvailable();
  const verticalBarEdge = useVerticalBarEdgeIOS();

  const contentWidth = Math.max(280, Math.round(windowWidth - insets.left - insets.right));
  const isLandscape = windowWidth > windowHeight;

  // Breakpoints tuned for Apple point geometries:
  // - iPad Slide Over / iPhone / iPhone Duo cover: ~320–560pt -> 'compact' (1-column)
  // - iPhone Duo unfolded portrait (626pt) & iPad mini 8 portrait (756pt) -> 'expanded' (2-column split)
  // - iPhone Duo unfolded landscape (890pt) & iPad mini 8 landscape (1158pt) -> 'wide' (2-col + 4-col grids)
  const isSplitLayout = contentWidth >= 600;
  const isWideLandscape = contentWidth >= 860;

  const sizeClass: AdaptiveSizeClass = isWideLandscape
    ? 'wide'
    : isSplitLayout
      ? 'expanded'
      : 'compact';

  const horizontalPadding = isWideLandscape ? 28 : isSplitLayout ? 22 : contentWidth < 360 ? 12 : 16;
  const maxContentWidth = isWideLandscape ? 1080 : isSplitLayout ? 920 : windowWidth;
  const galleryColumns = isWideLandscape ? 4 : isSplitLayout ? 3 : 2;

  const layoutLabel =
    sizeClass === 'wide'
      ? '宽屏双栏（iPad / 展开横屏）'
      : sizeClass === 'expanded'
        ? '展开双栏（Duo 内屏 / iPad 竖屏）'
        : '单列紧凑（iPhone / Duo 外屏）';

  return {
    windowWidth: Math.round(windowWidth),
    windowHeight: Math.round(windowHeight),
    contentWidth,
    isLandscape,
    isSplitLayout,
    isWideLandscape,
    sizeClass,
    maxContentWidth,
    horizontalPadding,
    galleryColumns,
    hinge,
    hingeAPISupported,
    verticalBarEdge,
    layoutLabel,
  };
}
