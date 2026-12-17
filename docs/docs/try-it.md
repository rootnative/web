---
id: try-it
title: Try it on your app
description: Move your app to @rootnative/web on a branch, check it in the browser, and tell us what works and what breaks.
---

# Try it on your app

We want to know how `@rootnative/web` runs in real apps. Move your app on a branch, check it in the browser, and send us a report. A report helps also when everything works.

## Before you start

- Your app needs React 19 and React DOM 19.
- On Expo, our tests run on Expo SDK 58. If your app uses another SDK, put it in your report.
- On the React Native CLI, your app needs React Native 0.88 or 0.89.
- On Vite, your app needs Vite 8.
- Keep a way back. Do the move on a new branch, or keep react-native-web and add a [switch between the runtimes](/from-react-native-web#switch-between-the-runtimes). To go back from a branch, switch to your old branch and install your dependencies again.

## Move your app

1. If your app uses react-native-web now, do the steps of [From react-native-web](/from-react-native-web). Else, do the steps of [Installation](/installation).
2. Restart the dev server and clear its cache. On Expo, run `npx expo start --clear`.
3. Run your web tests, if your app has them. [Tests](/expo#tests) shows the Jest setup for Expo.

## What to check

Use the app in the browser as your users do. Start with these areas:

- **Layout:** each screen in a narrow and a wide window. Compare it with the same screen before the move, or on iOS and Android.
- **Press and keyboard:** tap, long press, hover, Tab, Enter, and Space.
- **Scroll and lists:** long lists, snap points, pull to refresh, and the scroll events.
- **Text input:** focus, selection, and the on-screen keyboard on a phone.
- **Navigation and overlays:** a modal, an alert, Escape, and the Back button of the browser.
- **Animations and gestures:** Reanimated, and your own `PanResponder` code.
- **The console:** each error and warning. Find its text in [Errors and warnings](/from-react-native-web#errors-and-warnings).
- **Static output:** if you export static HTML, the page before and after the JavaScript loads.

Check in more than one browser: Chrome, Firefox, and Safari on a computer, and Safari on iOS and Chrome on Android on a phone.

## Tell us

Before you report a problem, look for it on [Status](/status) and in the [open issues](https://github.com/rootnative/web/issues).

- Send one [migration report](https://github.com/rootnative/web/issues/new?template=migration-report.yml) for each app. Send it also when everything works.
- Send one [bug report](https://github.com/rootnative/web/issues/new?template=bug.yml) for each problem. Give the smallest code that shows the problem.

If you measure your app before and after the move, put the numbers in your migration report. [Measure your own app](/benchmarks#measure-your-own-app) shows the steps that we use.
