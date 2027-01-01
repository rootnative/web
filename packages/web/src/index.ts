export { AccessibilityInfo } from './apis/AccessibilityInfo'
export type {
  AccessibilityAnnouncementFinishedEvent,
  AccessibilityChangeEvent,
  AccessibilityChangeEventName,
  AccessibilityEventSubscription,
} from './apis/AccessibilityInfo'
export { Alert } from './apis/Alert'
export type { AlertButton, AlertButtonStyle, AlertOptions, AlertType } from './apis/Alert'
// A namespace, as in React Native, so `Animated.Value` is a class and a type. It comes straight
// from its module: the build emits no file for a module that only re-exports, and
// `@rootnative/web-expo` imports the file of each name.
export * as Animated from './apis/Animated/AnimatedExports'
export { useAnimatedColor, useAnimatedValue, useAnimatedValueXY } from './apis/Animated/hooks'
export { Appearance } from './apis/Appearance'
export type {
  AppearanceListener,
  AppearancePreferences,
  ColorSchemeName,
  NativeEventSubscription,
} from './apis/Appearance'
export { AppRegistry } from './apis/AppRegistry'
export type {
  AppConfig,
  Application,
  AppParameters,
  ComponentProvider,
  ComponentProviderInstrumentationHook,
  Runnable,
  WrapperComponentProvider,
} from './apis/AppRegistry'
export { AppState } from './apis/AppState'
export type { AppStateEvent, AppStateStatus } from './apis/AppState'
export { BackHandler } from './apis/BackHandler'
export type { BackHandlerSubscription, BackPressHandler } from './apis/BackHandler'
export { Clipboard } from './apis/Clipboard'
export { Dimensions } from './apis/Dimensions'
export type {
  DimensionsChangeHandler,
  DimensionsValue,
  EmitterSubscription,
  ScaledSize,
} from './apis/Dimensions'
export { Easing } from './apis/Easing'
export type { EasingFunction } from './apis/Easing'
export { I18nManager } from './apis/I18nManager'
export type { I18nManagerConstants } from './apis/I18nManager'
export { Keyboard } from './apis/Keyboard'
export type {
  AndroidKeyboardEvent,
  IOSKeyboardEvent,
  KeyboardEvent,
  KeyboardEventEasing,
  KeyboardEventName,
  KeyboardMetrics,
} from './apis/Keyboard'
export { LayoutAnimation } from './apis/LayoutAnimation'
export type {
  LayoutAnimationAnim,
  LayoutAnimationConfig,
  LayoutAnimationProperties,
  LayoutAnimationProperty,
  LayoutAnimationType,
  LayoutAnimationTypes,
} from './apis/LayoutAnimation'
export { Linking } from './apis/Linking'
export { PanResponder } from './apis/PanResponder'
export type {
  GestureResponderHandlers,
  PanResponderCallbacks,
  PanResponderGestureState,
  PanResponderInstance,
} from './apis/PanResponder'
export { PixelRatio } from './apis/PixelRatio'
export { Platform } from './apis/Platform'
export type { PlatformOSType, PlatformSelectSpec, PlatformType } from './apis/Platform'
export { PlatformColor } from './apis/PlatformColor'
export type { PlatformColorOptions } from './apis/PlatformColor'
export { processColor } from './apis/processColor'
export type { ProcessedColorValue } from './apis/processColor'
export { Share } from './apis/Share'
export type { ShareAction, ShareContent, ShareOptions } from './apis/Share'
export { StyleSheet } from './apis/StyleSheet'
export type {
  AbsoluteFillStyle,
  BoxShadowValue,
  ColorValue,
  CursorValue,
  DimensionValue,
  DropShadowValue,
  EdgeInsetsValue,
  FilterFunction,
  FontVariant,
  ImageStyle,
  NativeColorValue,
  OpaqueColorValue,
  PointValue,
  StyleProp,
  TextStyle,
  TransformsStyle,
  ViewStyle,
} from './apis/StyleSheet'
export { useAppState } from './apis/useAppState'
export { useColorScheme } from './apis/useColorScheme'
export { useVerticalBarEdgeIOS } from './apis/useVerticalBarEdgeIOS'
export type { StatusBarVerticalBarEdgeIOS } from './apis/useVerticalBarEdgeIOS'
export { useWindowDimensions } from './apis/useWindowDimensions'
export { Vibration } from './apis/Vibration'
export { ActivityIndicator } from './components/ActivityIndicator'
export type { ActivityIndicatorProps } from './components/ActivityIndicator'
export { Button } from './components/Button'
export type { ButtonProps } from './components/Button'
export { FlatList } from './components/FlatList'
export type {
  CellRendererProps,
  FlatListInstance,
  FlatListProps,
  ListRenderItem,
  ListRenderItemInfo,
  ListSeparatorComponent,
  ListSeparatorProps,
  ListSeparators,
  ScrollToIndexParams,
  ScrollToItemParams,
  ScrollToOffsetParams,
  ViewabilityConfig,
  ViewabilityConfigCallbackPair,
  ViewabilityConfigCallbackPairs,
  ViewableItemsChangedInfo,
  ViewToken,
} from './components/FlatList'
export { Image } from './components/Image'
export type {
  ImageErrorEvent,
  ImageInstance,
  ImageLoadEvent,
  ImageLoadEventData,
  ImageProgressEvent,
  ImageProps,
  ImageResizeMode,
  ImageResolvedAssetSource,
  ImageSize,
  ImageSource,
  ImageStatics,
  ImageURISource,
} from './components/Image'
export { ImageBackground } from './components/ImageBackground'
export type { ImageBackgroundInstance, ImageBackgroundProps } from './components/ImageBackground'
export { InputAccessoryView } from './components/InputAccessoryView'
export type { InputAccessoryViewProps } from './components/InputAccessoryView'
export { KeyboardAvoidingView } from './components/KeyboardAvoidingView'
export type {
  KeyboardAvoidingViewInstance,
  KeyboardAvoidingViewProps,
} from './components/KeyboardAvoidingView'
export { Modal } from './components/Modal'
export type { ModalEvent, ModalOrientationChangeEvent, ModalProps } from './components/Modal'
export { Pressable } from './components/Pressable'
export type {
  PressableAndroidRippleConfig,
  PressableInstance,
  PressableProps,
  PressableStateCallbackType,
} from './components/Pressable'
export { RefreshControl } from './components/RefreshControl'
export type { RefreshControlProps } from './components/RefreshControl'
export { SafeAreaView } from './components/SafeAreaView'
export type { SafeAreaViewInstance } from './components/SafeAreaView'
export { ScrollView } from './components/ScrollView'
export type {
  NativeScrollEvent,
  NativeScrollPoint,
  NativeScrollRectangle,
  NativeScrollSize,
  ScrollEvent,
  ScrollToOptions,
  ScrollViewInstance,
  ScrollViewProps,
  ScrollViewStickyHeaderInstance,
  ScrollViewStickyHeaderProps,
} from './components/ScrollView'
export { StatusBar } from './components/StatusBar'
export type {
  StatusBarAnimation,
  StatusBarProps,
  StatusBarStatics,
  StatusBarStyle,
} from './components/StatusBar'
export { Switch } from './components/Switch'
export type { SwitchChangeEvent, SwitchChangeEventData, SwitchProps } from './components/Switch'
export { Text, TextAncestorContext } from './components/Text'
export type { TextInstance, TextLayoutEvent, TextLayoutLine, TextProps } from './components/Text'
export { TextInput } from './components/TextInput'
export type {
  EnterKeyHint,
  InputMode,
  KeyboardType,
  ReturnKeyType,
  SubmitBehavior,
  TextInputChangeEvent,
  TextInputChangeEventData,
  TextInputContentSizeChangeEvent,
  TextInputEndEditingEvent,
  TextInputFocusEvent,
  TextInputInstance,
  TextInputKeyPressEvent,
  TextInputProps,
  TextInputScrollEvent,
  TextInputSelection,
  TextInputSelectionChangeEvent,
  TextInputState,
  TextInputSubmitEditingEvent,
} from './components/TextInput'
export { TouchableHighlight } from './components/TouchableHighlight'
export type { TouchableHighlightProps } from './components/TouchableHighlight'
export { TouchableNativeFeedback } from './components/TouchableNativeFeedback'
export type { TouchableNativeFeedbackProps } from './components/TouchableNativeFeedback'
export { TouchableOpacity } from './components/TouchableOpacity'
export type { TouchableOpacityProps } from './components/TouchableOpacity'
export { TouchableWithoutFeedback } from './components/TouchableWithoutFeedback'
export type { TouchableWithoutFeedbackProps } from './components/TouchableWithoutFeedback'
export { View } from './components/View'
export type {
  AccessibilityActionEvent,
  AccessibilityActionInfo,
  AccessibilityActionName,
  AccessibilityProps,
  AccessibilityState,
  AccessibilityValue,
  DOMEventHandlers,
  HostComponent,
  HostInstance,
  HostMethods,
  LayoutChangeEvent,
  LayoutRectangle,
  MeasureInWindowOnSuccessCallback,
  MeasureLayoutOnSuccessCallback,
  MeasureOnSuccessCallback,
  Role,
  ViewInstance,
  ViewProps,
} from './components/View'
export { VirtualizedList } from './components/VirtualizedList'
export type { VirtualizedListInstance, VirtualizedListProps } from './components/VirtualizedList'
export { SectionList } from './components/SectionList'
export type {
  SectionListData,
  SectionListInstance,
  SectionListProps,
  SectionListRenderItem,
  SectionListRenderItemInfo,
} from './components/SectionList'
export { VirtualizedSectionList } from './components/VirtualizedSectionList'
export type {
  ScrollToLocationParamsType,
  SectionBase,
  VirtualizedSectionListInstance,
  VirtualizedSectionListProps,
} from './components/VirtualizedSectionList'
export { AssetRegistry } from './compat/AssetRegistry'
export { unstable_createElement } from './compat/createElement'
export type { CreateElementProps } from './compat/createElement'
export { DeviceEventEmitter } from './compat/DeviceEventEmitter'
export { findNodeHandle } from './compat/findNodeHandle'
export { LogBox } from './compat/LogBox'
export { NativeEventEmitter } from './compat/NativeEventEmitter'
export { NativeModules } from './compat/NativeModules'
export { TurboModuleRegistry } from './compat/TurboModuleRegistry'
export type { TurboModule } from './compat/TurboModuleRegistry'
export { UIManager } from './compat/UIManager'
export { usePressability } from './events/press'
export type { Insets, PressabilityConfig, PressabilityEventHandlers } from './events/press'
export type {
  BlurEvent,
  EventSubscription,
  FocusEvent,
  GestureResponderEvent,
  MouseEvent,
  NativeSyntheticEvent,
  NativeTouchEvent,
  PointerEvent,
  TargetedEvent,
} from './events/types'

declare global {
  /**
   * `true` in a development build and `false` in a production build, as in React Native. The
   * bundler sets it: the plugin from `@rootnative/web/vite` does, or a `define` in your config.
   */
  const __DEV__: boolean
}
