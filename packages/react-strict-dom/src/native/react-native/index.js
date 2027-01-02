/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

// Read these as members, e.g., "ReactNative.Linking". Destructuring the module
// makes the build load all of them, and their native modules, at startup.
export {
  AccessibilityInfo,
  Animated,
  Appearance,
  Dimensions,
  Easing,
  Image,
  Linking,
  Platform,
  Pressable,
  Text,
  TextInput,
  processColor
} from 'react-native';
export { LayoutConformance } from './LayoutConformance';
export { NativeText } from './NativeText';
export { TextAncestorContext } from './TextAncestorContext';
export { ViewNativeComponent } from './ViewNativeComponent';
export { useWindowDimensions } from 'react-native';
