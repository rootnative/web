// The type parity test. `tsc` runs it, not Vitest: a wrong list is a type error.
// It has its own project, because `react-native` and this package both declare the global
// `__DEV__`. Here the package comes in through its declaration files, and `skipLibCheck` covers it.
//
// Each list below records what `react-native` has and this package doesn't. The check fails when:
// - React Native has an export, a prop, or an API member that isn't here and isn't in the list,
// - the list has a name that this package now has, so the entry is stale,
// - the list has a name that React Native doesn't have: the `extends` constraint rejects it.
//
// The error message is the list of names. To add a prop to a list is a decision: the prop then
// needs a row in the docs, and a dev-mode warning if an app can set it with no effect.

import type { ComponentProps } from 'react'
import type * as Native from 'react-native'

import type * as Web from '../src/index'

type None<T extends never> = T
// The names that aren't in the list, and the names in the list that are stale.
type Diff<NativeKeys, OurKeys, Gaps extends NativeKeys> =
  Exclude<NativeKeys, OurKeys | Gaps> | Extract<Gaps, OurKeys>
type PropDiff<NativeProps, OurProps, Gaps extends keyof NativeProps> = Diff<
  keyof NativeProps,
  keyof OurProps,
  Gaps
>
// The keys whose value in `From` doesn't fit the value in `To`.
type Misfits<From, To> = {
  [K in keyof From & keyof To]-?: [From[K]] extends [To[K]] ? never : K
}[keyof From & keyof To]
// The misfits that aren't in the list, and the names in the list that fit now.
type FitDiff<From, To, Gaps extends keyof From> =
  Exclude<Misfits<From, To>, Gaps> | Exclude<Gaps, Misfits<From, To>>
// The name, when a value of one type doesn't fit the other.
type Mismatch<Name extends string, NativeType, OurType> = [NativeType] extends [OurType]
  ? [OurType] extends [NativeType]
    ? never
    : Name
  : Name

type ExportGaps =
  // Native platform, native modules, and development tools.
  | 'ActionSheetIOS'
  | 'DevMenu'
  | 'DevSettings'
  | 'DeviceInfo'
  | 'DrawerLayoutAndroid'
  | 'DynamicColorIOS'
  | 'EventEmitter'
  | 'NativeAppEventEmitter'
  | 'NativeComponentRegistry'
  | 'Networking'
  | 'PermissionsAndroid'
  | 'PlatformColor'
  | 'ProgressBarAndroid'
  | 'PushNotificationIOS'
  | 'ReactNativeVersion'
  | 'RootTagContext'
  | 'Settings'
  | 'Systrace'
  | 'ToastAndroid'
  | 'UTFSequence'
  | 'VirtualViewMode'
  | 'codegenNativeCommands'
  | 'codegenNativeComponent'
  | 'experimental_LayoutConformance'
  | 'registerCallableModule'
  | 'requireNativeComponent'
  | 'unstable_DEFAULT_INITIAL_NUM_TO_RENDER'
  | 'unstable_NativeText'
  | 'unstable_NativeView'
  | 'unstable_TextAncestorContext'
  | 'unstable_VirtualArray'
  | 'unstable_VirtualColumn'
  | 'unstable_VirtualColumnGenerator'
  | 'unstable_VirtualRow'
  | 'unstable_VirtualView'
  | 'unstable_batchedUpdates'
  | 'unstable_createVirtualCollectionView'
  | 'unstable_getScrollParent'

// Every component lacks these.
type AccessibilityGaps =
  | 'accessibilityIgnoresInvertColors'
  | 'accessibilityLanguage'
  | 'accessibilityLargeContentTitle'
  | 'accessibilityRespondsToUserInteraction'
  | 'accessibilityShowsLargeContentViewer'
  | 'screenReaderFocusable'

// `TextInput` doesn't take the responder props: on native, its press responder sets them.
type ResponderGaps =
  | 'onMoveShouldSetResponder'
  | 'onMoveShouldSetResponderCapture'
  | 'onResponderEnd'
  | 'onResponderGrant'
  | 'onResponderMove'
  | 'onResponderReject'
  | 'onResponderRelease'
  | 'onResponderStart'
  | 'onResponderTerminate'
  | 'onResponderTerminationRequest'
  | 'onStartShouldSetResponder'
  | 'onStartShouldSetResponderCapture'

type ViewGaps =
  | AccessibilityGaps
  | 'hitSlop'
  | 'onPointerEnterCapture'
  | 'onPointerLeaveCapture'
  // iOS, Android, and TV only.
  | 'collapsableChildren'
  | 'experimental_accessibilityOrder'
  | 'hasTVPreferredFocus'
  | 'nativeBackgroundAndroid'
  | 'nativeForegroundAndroid'
  | 'needsOffscreenAlphaCompositing'
  | 'nextFocusDown'
  | 'nextFocusForward'
  | 'nextFocusLeft'
  | 'nextFocusRight'
  | 'nextFocusUp'
  | 'onAccessibilityEscape'
  | 'onAccessibilityTap'
  | 'onMagicTap'
  | 'removeClippedSubviews'
  | 'renderToHardwareTextureAndroid'
  | 'shouldRasterizeIOS'

type TextGaps =
  | AccessibilityGaps
  | 'adjustsFontSizeToFit'
  | 'android_hyphenationFrequency'
  | 'dataDetectorType'
  | 'dynamicTypeRamp'
  | 'lineBreakStrategyIOS'
  | 'minimumFontScale'
  | 'textBreakStrategy'

type ImageGaps =
  | ViewGaps
  | 'capInsets'
  | 'children'
  | 'collapsable'
  | 'focusable'
  | 'internal_analyticTag'
  | 'onPartialLoad'
  | 'pointerEvents'
  | 'resizeMultiplier'
  | 'tabIndex'

type ScrollViewGaps =
  | Exclude<ViewGaps, 'experimental_accessibilityOrder' | 'removeClippedSubviews'>
  | 'experimental_endDraggingSensitivityMultiplier'
  | 'innerViewRef'
  | 'scrollViewRef'
  | 'scrollsChildToFocus'

type TextInputGaps =
  | Exclude<ViewGaps, 'experimental_accessibilityOrder'>
  | ResponderGaps
  | 'children'
  | 'collapsable'
  | 'disableKeyboardShortcuts'
  | 'experimental_acceptDragAndDropTypes'
  | 'focusable'
  | 'forwardedRef'
  | 'inputAccessoryViewButtonLabel'
  | 'inputAccessoryViewID'
  | 'lineBreakModeIOS'
  | 'pointerEvents'
  | 'selectionHandleColor'
  | 'tabIndex'

// A style for native must type-check here, and a style written here must type-check on native.
// `transform` takes no `Animated` node here.
type StyleGaps = 'transform'
// The keys that React Native doesn't have. Each one needs a row in the Styles docs.
type WebOnlyStyleKeys = 'touchAction' | 'unstable_minWidth'

type StyleValueMismatches =
  | Mismatch<'BoxShadowValue', Native.BoxShadowValue, Web.BoxShadowValue>
  | Mismatch<'ColorValue', Native.ColorValue, Web.ColorValue>
  | Mismatch<'CursorValue', Native.CursorValue, Web.CursorValue>
  | Mismatch<'DimensionValue', Native.DimensionValue, Web.DimensionValue>
  | Mismatch<'DropShadowValue', Native.DropShadowValue, Web.DropShadowValue>
  | Mismatch<'EdgeInsetsValue', Native.EdgeInsetsValue, Web.EdgeInsetsValue>
  | Mismatch<'FilterFunction', Native.FilterFunction, Web.FilterFunction>
  | Mismatch<'FontVariant', Native.FontVariant, Web.FontVariant>
  | Mismatch<'NativeColorValue', Native.NativeColorValue, Web.NativeColorValue>
  | Mismatch<'OpaqueColorValue', Native.OpaqueColorValue, Web.OpaqueColorValue>
  | Mismatch<'PointValue', Native.PointValue, Web.PointValue>
  // One way: React Native's has `void` where this one has `undefined`, which keeps inference
  // from an optional style prop working.
  | ([Web.StyleProp<Web.ViewStyle>] extends [Native.StyleProp<Native.ViewStyle>]
      ? never
      : 'StyleProp')

export type StyleParity = [
  None<PropDiff<Native.ViewStyle, Web.ViewStyle, never>>,
  None<PropDiff<Web.ViewStyle, Native.ViewStyle, WebOnlyStyleKeys>>,
  None<FitDiff<Native.ViewStyle, Web.ViewStyle, StyleGaps>>,
  None<FitDiff<Web.ViewStyle, Native.ViewStyle, never>>,
  None<PropDiff<Native.TextStyle, Web.TextStyle, never>>,
  None<PropDiff<Web.TextStyle, Native.TextStyle, WebOnlyStyleKeys>>,
  None<FitDiff<Native.TextStyle, Web.TextStyle, StyleGaps>>,
  None<FitDiff<Web.TextStyle, Native.TextStyle, never>>,
  None<PropDiff<Native.ImageStyle, Web.ImageStyle, never>>,
  None<PropDiff<Web.ImageStyle, Native.ImageStyle, WebOnlyStyleKeys>>,
  None<FitDiff<Native.ImageStyle, Web.ImageStyle, StyleGaps>>,
  None<FitDiff<Web.ImageStyle, Native.ImageStyle, never>>,
  None<FitDiff<Web.TransformsStyle, Native.TransformsStyle, never>>,
  None<StyleValueMismatches>,
]

// Code that measures a native host instance must type-check with the instance here.
// `measureLayout` is one way by design: it takes a DOM element here, a native element there.
type HostMethodMismatches =
  | Mismatch<
      'MeasureOnSuccessCallback',
      Native.MeasureOnSuccessCallback,
      Web.MeasureOnSuccessCallback
    >
  | Mismatch<
      'MeasureInWindowOnSuccessCallback',
      Native.MeasureInWindowOnSuccessCallback,
      Web.MeasureInWindowOnSuccessCallback
    >
  | Mismatch<
      'MeasureLayoutOnSuccessCallback',
      Native.MeasureLayoutOnSuccessCallback,
      Web.MeasureLayoutOnSuccessCallback
    >
  | {
      [Name in 'measure' | 'measureInWindow' | 'setNativeProps']: [Web.HostInstance[Name]] extends [
        Native.HostInstance[Name],
      ]
        ? never
        : Name
    }['measure' | 'measureInWindow' | 'setNativeProps']

export type HostInstanceParity = [None<HostMethodMismatches>]

// The name, when a value of our type doesn't fit React Native's type.
type Misfit<Name extends string, OurType, NativeType> = [OurType] extends [NativeType]
  ? never
  : Name

// From React Native's side, `toValue` never fits: our node classes have private members, so React
// Native's classes don't fit them. From our side, each `toValue` must fit.
export type AnimatedParity = [
  None<Diff<keyof typeof Native.Animated, keyof typeof Web.Animated, never>>,
  None<
    PropDiff<
      ComponentProps<typeof Native.Animated.View>,
      ComponentProps<typeof Web.Animated.View>,
      ViewGaps
    >
  >,
  None<
    PropDiff<
      ComponentProps<typeof Native.Animated.Text>,
      ComponentProps<typeof Web.Animated.Text>,
      TextGaps
    >
  >,
  None<
    PropDiff<
      ComponentProps<typeof Native.Animated.Image>,
      ComponentProps<typeof Web.Animated.Image>,
      ImageGaps
    >
  >,
  None<
    PropDiff<
      ComponentProps<typeof Native.Animated.ScrollView>,
      ComponentProps<typeof Web.Animated.ScrollView>,
      ScrollViewGaps
    >
  >,
  None<
    PropDiff<
      ComponentProps<typeof Native.Animated.FlatList>,
      ComponentProps<typeof Web.Animated.FlatList>,
      ScrollViewGaps | 'children'
    >
  >,
  None<
    PropDiff<
      ComponentProps<typeof Native.Animated.SectionList>,
      ComponentProps<typeof Web.Animated.SectionList>,
      ScrollViewGaps | 'children'
    >
  >,
  None<
    Mismatch<
      'CompositeAnimation',
      Native.Animated.CompositeAnimation,
      Web.Animated.CompositeAnimation
    >
  >,
  None<PropDiff<Native.Animated.TimingAnimationConfig, Web.Animated.TimingAnimationConfig, never>>,
  None<
    FitDiff<Native.Animated.TimingAnimationConfig, Web.Animated.TimingAnimationConfig, 'toValue'>
  >,
  None<FitDiff<Web.Animated.TimingAnimationConfig, Native.Animated.TimingAnimationConfig, never>>,
  None<PropDiff<Native.Animated.SpringAnimationConfig, Web.Animated.SpringAnimationConfig, never>>,
  None<
    FitDiff<Native.Animated.SpringAnimationConfig, Web.Animated.SpringAnimationConfig, 'toValue'>
  >,
  None<FitDiff<Web.Animated.SpringAnimationConfig, Native.Animated.SpringAnimationConfig, never>>,
  None<PropDiff<Native.Animated.DecayAnimationConfig, Web.Animated.DecayAnimationConfig, never>>,
  None<FitDiff<Native.Animated.DecayAnimationConfig, Web.Animated.DecayAnimationConfig, never>>,
  None<FitDiff<Web.Animated.DecayAnimationConfig, Native.Animated.DecayAnimationConfig, never>>,
  None<PropDiff<Native.Animated.AnimatedNode, Web.Animated.AnimatedNode, never>>,
  None<PropDiff<Native.Animated.Value, Web.Animated.Value, never>>,
  None<PropDiff<Native.Animated.ValueXY, Web.Animated.ValueXY, never>>,
  None<PropDiff<Native.Animated.Color, Web.Animated.Color, never>>,
  None<Misfit<'ValueXY', Web.Animated.ValueXY, Native.Animated.ValueXY>>,
  None<Misfit<'Color', Web.Animated.Color, Native.Animated.Color>>,
  None<Misfit<'useAnimatedValue', typeof Web.useAnimatedValue, typeof Native.useAnimatedValue>>,
  None<
    Misfit<'useAnimatedValueXY', typeof Web.useAnimatedValueXY, typeof Native.useAnimatedValueXY>
  >,
  // React Native's parameter takes four of its own `Animated.Value`s, which don't fit ours.
  None<
    Misfit<
      'useAnimatedColor',
      ReturnType<typeof Web.useAnimatedColor>,
      ReturnType<typeof Native.useAnimatedColor>
    >
  >,
  None<PropDiff<Native.Animated.Interpolation<number>, Web.Animated.Interpolation<number>, never>>,
  None<PropDiff<Native.Animated.AnimatedAddition, Web.Animated.AnimatedAddition, never>>,
  None<PropDiff<Native.Animated.AnimatedSubtraction, Web.Animated.AnimatedSubtraction, never>>,
  None<
    PropDiff<Native.Animated.AnimatedMultiplication, Web.Animated.AnimatedMultiplication, never>
  >,
  None<PropDiff<Native.Animated.AnimatedDivision, Web.Animated.AnimatedDivision, never>>,
  None<PropDiff<Native.Animated.AnimatedModulo, Web.Animated.AnimatedModulo, never>>,
  None<PropDiff<Native.Animated.AnimatedDiffClamp, Web.Animated.AnimatedDiffClamp, never>>,
  None<Mismatch<'AnimatedConfig', Native.Animated.AnimatedConfig, Web.Animated.AnimatedConfig>>,
  None<
    Mismatch<
      'InterpolationConfig',
      Native.Animated.InterpolationConfig<number | string>,
      Web.Animated.InterpolationConfig<number | string>
    >
  >,
]

export type TypeParity = [
  None<Diff<keyof typeof Native, keyof typeof Web, ExportGaps>>,
  None<PropDiff<Native.ViewProps, Web.ViewProps, ViewGaps>>,
  // Libraries such as `react-native-svg` extend this type, so it has React Native's members, and
  // each one is optional.
  None<PropDiff<Native.GestureResponderHandlers, Web.GestureResponderHandlers, never>>,
  None<PropDiff<Web.GestureResponderHandlers, Native.GestureResponderHandlers, never>>,
  None<
    Record<never, never> extends Web.GestureResponderHandlers
      ? never
      : 'GestureResponderHandlers has a required member'
  >,
  // As on native, an app can give `panHandlers` to a value of this type.
  None<
    Web.PanResponderInstance['panHandlers'] extends Web.GestureResponderHandlers
      ? never
      : 'panHandlers do not fit GestureResponderHandlers'
  >,
  None<PropDiff<Native.TextProps, Web.TextProps, TextGaps>>,
  None<PropDiff<Native.ImageProps, Web.ImageProps, ImageGaps>>,
  None<Diff<keyof typeof Native.Image, keyof typeof Web.Image, never>>,
  None<PropDiff<Native.PressableProps, Web.PressableProps, Exclude<ViewGaps, 'hitSlop'>>>,
  None<PropDiff<Native.ScrollViewProps, Web.ScrollViewProps, ScrollViewGaps>>,
  None<Diff<keyof typeof Native.ScrollView, keyof typeof Web.ScrollView, never>>,
  None<PropDiff<Native.TextInputProps, Web.TextInputProps, TextInputGaps>>,
  None<
    PropDiff<Native.FlatListProps<unknown>, Web.FlatListProps<unknown>, ScrollViewGaps | 'children'>
  >,
  None<
    PropDiff<
      Native.VirtualizedListProps,
      Web.VirtualizedListProps<unknown>,
      ScrollViewGaps | 'children'
    >
  >,
  None<
    PropDiff<
      Native.SectionListProps<unknown>,
      Web.SectionListProps<unknown>,
      ScrollViewGaps | 'children'
    >
  >,
  None<
    PropDiff<
      Native.VirtualizedSectionListProps<unknown>,
      Web.VirtualizedSectionListProps<unknown>,
      ScrollViewGaps | 'children'
    >
  >,
  None<PropDiff<Native.SwitchProps, Web.SwitchProps, ViewGaps | 'children'>>,
  None<PropDiff<Native.RefreshControlProps, Web.RefreshControlProps, ViewGaps>>,
  None<PropDiff<Native.ButtonProps, Web.ButtonProps, never>>,
  None<PropDiff<Native.ModalProps, Web.ModalProps, ViewGaps>>,
  None<
    PropDiff<Native.ImageBackgroundProps, Web.ImageBackgroundProps, Exclude<ImageGaps, 'children'>>
  >,
  None<PropDiff<Native.KeyboardAvoidingViewProps, Web.KeyboardAvoidingViewProps, ViewGaps>>,
  None<PropDiff<Native.InputAccessoryViewProps, Web.InputAccessoryViewProps, never>>,
  None<PropDiff<Native.ActivityIndicatorProps, Web.ActivityIndicatorProps, ViewGaps>>,
  None<
    PropDiff<
      Native.TouchableWithoutFeedbackProps,
      Web.TouchableWithoutFeedbackProps,
      AccessibilityGaps
    >
  >,
  None<
    PropDiff<Native.TouchableOpacityProps, Web.TouchableOpacityProps, AccessibilityGaps | 'hostRef'>
  >,
  None<
    PropDiff<
      Native.TouchableHighlightProps,
      Web.TouchableHighlightProps,
      AccessibilityGaps | 'hostRef'
    >
  >,
  None<
    PropDiff<
      Native.TouchableNativeFeedbackProps,
      Web.TouchableNativeFeedbackProps,
      AccessibilityGaps
    >
  >,
  None<PropDiff<Native.StatusBarProps, Web.StatusBarProps, never>>,
  None<PropDiff<typeof Native.AppState, typeof Web.AppState, never>>,
  None<PropDiff<typeof Native.Linking, typeof Web.Linking, never>>,
  None<PropDiff<typeof Native.LayoutAnimation, typeof Web.LayoutAnimation, never>>,
  None<Misfit<'LayoutAnimation', typeof Web.LayoutAnimation, typeof Native.LayoutAnimation>>,
  None<Mismatch<'LayoutAnimationConfig', Native.LayoutAnimationConfig, Web.LayoutAnimationConfig>>,
  // A class on native, a plain object here.
  None<PropDiff<typeof Native.Share, typeof Web.Share, 'prototype'>>,
  None<PropDiff<typeof Native.Vibration, typeof Web.Vibration, never>>,
  None<PropDiff<typeof Native.Clipboard, typeof Web.Clipboard, never>>,
  None<PropDiff<typeof Native.Keyboard, typeof Web.Keyboard, never>>,
  // A class on native, a plain object here.
  None<PropDiff<typeof Native.Alert, typeof Web.Alert, 'prototype'>>,
  None<PropDiff<typeof Native.Easing, typeof Web.Easing, never>>,
  None<Mismatch<'Easing', typeof Native.Easing, typeof Web.Easing>>,
  None<Mismatch<'EasingFunction', Native.EasingFunction, Web.EasingFunction>>,
  None<PropDiff<typeof Native.DeviceEventEmitter, typeof Web.DeviceEventEmitter, never>>,
  None<
    Misfit<'DeviceEventEmitter', typeof Web.DeviceEventEmitter, typeof Native.DeviceEventEmitter>
  >,
  None<PropDiff<Native.NativeEventEmitter, Web.NativeEventEmitter, never>>,
  None<Misfit<'NativeEventEmitter', Web.NativeEventEmitter, Native.NativeEventEmitter>>,
  None<Misfit<'NativeModules', typeof Web.NativeModules, typeof Native.NativeModules>>,
  None<PropDiff<typeof Native.AssetRegistry, typeof Web.AssetRegistry, never>>,
  // A browser has no headless tasks, sections, or surfaces.
  None<
    PropDiff<
      typeof Native.AppRegistry,
      typeof Web.AppRegistry,
      | 'cancelHeadlessTask'
      | 'getRegistry'
      | 'getRunnable'
      | 'getSectionKeys'
      | 'getSections'
      | 'registerCancellableHeadlessTask'
      | 'registerHeadlessTask'
      | 'registerSection'
      | 'setRootViewStyleProvider'
      | 'setSurfaceProps'
      | 'startHeadlessTask'
    >
  >,
]
