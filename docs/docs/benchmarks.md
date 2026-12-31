---
id: benchmarks
title: Benchmarks
description: How @rootnative/web compares with react-native-web 0.22 and 0.21 in three apps. Size, load, interactions, and the results that are worse.
---

# Benchmarks

We built three apps on react-native-web 0.22.0, on react-native-web 0.21.4, and on `@rootnative/web` 0.3.0, and measured each app on each runtime at the end of December 2026. This page gives every result, also the results that are worse. Your app can differ, so measure it too: see [Measure your own app](#measure-your-own-app).

The numbers in the summary compare with react-native-web 0.22.0. Each section also has the result against 0.21.4.

## Summary

What you gain:

- **Less work at load.** In the component gallery, script time at load is 6–9 % lower and Total Blocking Time is 8–14 % lower, on each of the 7 pages. On the dashboard, Total Blocking Time is 9 % lower. On the showcase page of the static site, script time is 5–7 % lower.
- **Smaller server HTML.** With static output, the HTML of the gallery is 35 % smaller after gzip. A style is a shared class, not a `style` attribute: the home page of the gallery has 1 `style` attribute in place of 580.
- **Less style work at load.** Style recalculation at load is 7–63 % lower on 6 of the 7 gallery pages, and each page has 19–57 % fewer CSS rules.
- **Faster typing.** Typing in a text field takes 14 % less main-thread time. No interaction with a press is slower.
- **Faster in react-native-web's own benchmark.** `@rootnative/web` 0.3.2 mounts the trees of that benchmark about 5 % faster, and updates styles that change on each render about 16 % faster. See [The benchmark of react-native-web](#the-benchmark-of-react-native-web).
- **Less memory on most pages.** The JavaScript heap after the load is 4–19 % lower on 6 of the 7 gallery pages, and 14 % lower on the showcase page of the static site.

What's worse:

- **A little more JavaScript.** The bundle is 1.9–3.3 % larger after gzip than on react-native-web 0.22.0. Against 0.21.4, it's about the same (−0.2 to +1.3 %).
- **A later first paint on a page with images in the server HTML.** First Contentful Paint (FCP) is 10–21 % later on the showcase page of the static site, and 10 % later on the home page of the gallery. React preloads each image of the server HTML, and the preloads cost time before the first paint. LCP on the showcase page is 4–5 % sooner. For an image below the first screen, use `loading="lazy"`: React then doesn't preload it. See [Images in server HTML](/image#images-in-server-html).
- **Style work in a press animation.** Style recalculation for 12 button presses is 19 % higher. The main-thread time of the presses is about the same. See [Interactions](#interactions).
- **A scroll that snaps.** One scroll of a carousel takes 16 % more main-thread time: 26 ms with the CPU throttle. `@rootnative/web` supports `snapToOffsets`, and it sets up the snap points when the scroll starts. See [Interactions](#interactions).
- **Style work at load on some pages.** Style recalculation at load is 77 % higher on the text field page of the gallery, 33 % higher on the desktop home page of the static site, and 9 % higher on the dashboard.
- **Memory on two pages.** The heap after the load is 33 % higher on the home page of the gallery, and 2 % higher on the dashboard.

Not measured:

- Firefox and Safari. Each number comes from Chromium.
- A real phone and a real network. The phone-sized numbers come from a 390 px window with a CPU throttle.
- Lighthouse, and a pixel comparison of the pages.
- A screen reader.

## The apps

| App               | Output                                            | Pages          | JavaScript, gzip, on react-native-web 0.22.0 |
| ----------------- | ------------------------------------------------- | -------------- | -------------------------------------------- |
| Static site       | Expo Router, `web.output: 'static'`               | 3              | 669 KB                                       |
| Dashboard         | Expo, `web.output: 'single'`, no server rendering | 1              | 383 KB                                       |
| Component gallery | Expo Router, `web.output: 'static'`               | 52, 7 measured | 699 KB                                       |

Each app uses Reanimated and a component library on top of React Native. Each app runs on `@rootnative/web` through `@rootnative/web-expo`: see [Expo](/expo).

## How we measured

- Three exports of each app from the same commit: react-native-web 0.21.4, react-native-web 0.22.0, and `@rootnative/web` 0.3.0. Only the runtime differs. Each export uses Expo SDK 58 and Reanimated 4.8.
- The exports load from a local server in Chromium 160, headless, with a new browser context for each run and the cache off.
- The CPU is throttled 4× on an Intel Core i5-8257U (4 cores). The window is 1280 × 800. The static site also runs at 390 × 844.
- On the static site and the dashboard, requests to other hosts come from a cache or from fixed answers, so the network doesn't count.
- 10 pairs of runs for each page and each comparison. A pair is one run of each runtime, one after the other. A pair counts only when the machine is at full CPU speed and quiet: a pair that isn't runs again.
- A forced garbage collection comes before each measured interaction.
- "Better" and "worse" come from a sign test on the 10 pairs: one runtime is lower in 9 pairs or more (p < 0.05). Each other result is "no clear change". The tables give the medians.
- A press in a test holds the button for 150 ms. See [Interactions](#interactions) for the reason.

## Static site

Three pages: a home page, a showcase page with app screenshots, and a 404 page.

The site uses the [`unstable_minWidth`](/styles#window-width) style key in 7 places. react-native-web ignores that key, so one button of the header stays hidden there, and its pages are 2 px shorter. The other content is the same.

### Size

| Measure                                   | react-native-web 0.22.0 | `@rootnative/web` | Change |
| ----------------------------------------- | ----------------------- | ----------------- | ------ |
| JavaScript, all files, gzip               | 669 KB                  | 682 KB            | +1.9 % |
| Modules in the client bundle              | 1,256                   | 1,251             | −5     |
| Server HTML, gzip, home page              | 24.0 KB                 | 24.1 KB           | +0.3 % |
| Server HTML, gzip, showcase page          | 13.9 KB                 | 10.7 KB           | −23 %  |
| Server HTML, gzip, 404 page               | 11.1 KB                 | 8.4 KB            | −24 %  |
| `style` attributes, home page             | 379                     | 1                 |        |
| `<img>` elements in the server HTML, home | 0                       | 11                |        |

react-native-web renders an image as a CSS background after the JavaScript runs. `@rootnative/web` renders an `<img>` in the server HTML.

Against react-native-web 0.21.4, the JavaScript is 0.2 % smaller, and the server HTML of the three pages is 17 % smaller.

### Load and interaction

Four groups: the home page and the showcase page, at 390 × 844 and at 1280 × 800. Each run loads the page, then scrolls to the end in 30 wheel steps. The table compares with react-native-web 0.22.0.

| Measure                          | Change                                                             | Result                                   |
| -------------------------------- | ------------------------------------------------------------------ | ---------------------------------------- |
| Script time at load              | −5 to −7 % on the showcase page                                    | Better in 2 groups, no clear change in 2 |
| All main-thread work at load     | −5 % on the showcase page                                          | Better in 2 groups, no clear change in 2 |
| LCP                              | −4 to −5 % on the showcase page                                    | Better in 2 groups, no clear change in 2 |
| Total Blocking Time              | 931 → 738 ms (−21 %) on the phone showcase page                    | Better in 1 group, no clear change in 3  |
| JavaScript heap after the load   | −14 to −15 % on the showcase page                                  | Better in 2 groups, no clear change in 2 |
| Script time in the scroll        | 691 → 615 ms (−11 %) on the desktop home page                      | Better in 1 group, no clear change in 3  |
| DOMContentLoaded, layout at load |                                                                    | No clear change                          |
| FCP                              | 244 → 294 ms (+21 %) and 248 → 272 ms (+10 %) on the showcase page | Worse in 2 groups, no clear change in 2  |
| Style recalculation at load      | 153 → 204 ms (+33 %) on the desktop home page                      | Worse in 1 group, no clear change in 3   |

On the home page, the largest element is the heading, so LCP is the same as FCP there.

Against react-native-web 0.21.4:

- Script time at load is 8–13 % lower in 3 groups.
- Total Blocking Time is 13–23 % lower in the 2 phone groups.
- FCP is later in all 4 groups: 7–25 % in 3 groups, and 244 → 410 ms on the phone showcase page.
- LCP is 8–9 % sooner on the showcase page. On the home page it's later, with FCP.
- The heap after the load is 20 % lower on the showcase page.

### The first paint and the image preloads

The showcase page has 18 images. In the server HTML of `@rootnative/web`, React adds one `<link rel="preload" as="image">` for each image URL that isn't lazy: 14 links on this page. react-native-web has no `<img>` in its server HTML, so it has no link.

A test on the export of `@rootnative/web`: the showcase page as it is, against the same page with the 14 links removed.

| Group        | With the links | Without | Change | Result |
| ------------ | -------------- | ------- | ------ | ------ |
| FCP, phone   | 450 ms         | 286 ms  | −36 %  | Better |
| FCP, desktop | 292 ms         | 268 ms  | −8 %   | Better |

LCP, Total Blocking Time and script time show no clear change in this test. So on this page, the preloads make the first paint later, and they don't make the largest paint sooner. Give each image below the first screen `loading="lazy"`: see [Images in server HTML](/image#images-in-server-html).

## Dashboard

One page with a table, a menu, and a dialog. The page renders in the browser, with no server HTML. An open time runs from the input event to the first frame with the menu or the dialog.

| Measure                        | react-native-web 0.22.0 | `@rootnative/web` | Change | Result          |
| ------------------------------ | ----------------------- | ----------------- | ------ | --------------- |
| JavaScript, gzip               | 383 KB                  | 396 KB            | +3.3 % |                 |
| CSS rules after the load       | 344                     | 285               | −17 %  | Better          |
| Total Blocking Time            | 244 ms                  | 222 ms            | −9 %   | Better          |
| FCP                            | 842 ms                  | 820 ms            | −3 %   | No clear change |
| LCP                            | 1,426 ms                | 1,382 ms          | −3 %   | No clear change |
| Script time to a settled load  | 1,221 ms                | 1,176 ms          | −4 %   | No clear change |
| Layout time at load            | 86 ms                   | 85 ms             | −1 %   | No clear change |
| Style recalculation at load    | 30.7 ms                 | 33.5 ms           | +9 %   | Worse           |
| Menu, open                     | 52 ms                   | 51 ms             | −2 %   | No clear change |
| Dialog, open                   | 190 ms                  | 184 ms            | −3 %   | No clear change |
| JavaScript heap after the load | 10.1 MB                 | 10.3 MB           | +2 %   | Worse           |

Against react-native-web 0.21.4, no time is worse. Six are better: FCP −6 %, LCP −11 %, Total Blocking Time −26 %, script time −14 %, menu open −14 %, and dialog open −29 %. The JavaScript is 1.3 % larger.

## Component gallery

Seven pages of the gallery, at 1280 × 800. Each page gets one interaction after the load.

### Size

| Measure                           | react-native-web 0.22.0 | `@rootnative/web` | Change       |
| --------------------------------- | ----------------------- | ----------------- | ------------ |
| JavaScript, gzip                  | 699 KB                  | 714 KB            | +2.2 %       |
| Server HTML of the 52 pages, gzip | 560 KB                  | 364 KB            | −35 %        |
| `style` attributes, home page     | 580                     | 1                 |              |
| CSS rules after the load, 7 pages |                         |                   | −19 to −57 % |

Against react-native-web 0.21.4, the JavaScript is 0.1 % larger, and the server HTML is 40 % smaller.

### Load

Against react-native-web 0.22.0. Script time, main-thread work and Total Blocking Time are better on each page.

| Page       | Script time | All main-thread work | Style recalculation | Total Blocking Time | FCP             |
| ---------- | ----------- | -------------------- | ------------------- | ------------------- | --------------- |
| Home       | −8 %        | −9 %                 | −30 %               | −14 %               | +10 %, worse    |
| Button     | −6 %        | −8 %                 | −63 %               | −12 %               | No clear change |
| List       | −8 %        | −7 %                 | −52 %               | −13 %               | No clear change |
| Text field | −7 %        | −6 %                 | +77 %, worse        | −8 %                | No clear change |
| Tabs       | −9 %        | −8 %                 | −42 %               | −12 %               | −1 %, better    |
| Menu       | −8 %        | −7 %                 | −49 %               | −11 %               | No clear change |
| Carousel   | −7 %        | −5 %                 | −7 %                | −11 %               | No clear change |

Against react-native-web 0.21.4, script time at load is 11–14 % lower and Total Blocking Time is 10–20 % lower, on each page.

### Interactions

Main-thread time of each interaction. A change with no word after it is "no clear change".

| Page       | Interaction             | Against 0.22.0                   | Against 0.21.4 |
| ---------- | ----------------------- | -------------------------------- | -------------- |
| Home       | Scroll, 30 wheel steps  | 356 → 316 ms (−11 %), better     | −15 %, better  |
| Button     | 12 presses              | 1,527 → 1,508 ms (−1 %)          | −8 %, better   |
| List       | Scroll, 30 wheel steps  | 134 → 138 ms (+3 %)              | 0 %            |
| Text field | Type 33 characters      | 1,929 → 1,662 ms (−14 %), better | −28 %, better  |
| Tabs       | Select up to 8 tabs     | 1,276 → 1,236 ms (−3 %), better  | −7 %, better   |
| Menu       | Open and close, 5 times | 1,235 → 1,207 ms (−2 %)          | −4 %           |
| Carousel   | Scroll, 30 wheel steps  | 161 → 187 ms (+16 %), worse      | +10 %, worse   |

**Presses.** Each press in these tests holds the button for 150 ms. A test script can also click in less than 50 ms. react-native-web then ends the press in the same tick, so the press animation of a button doesn't move. `@rootnative/web` keeps React Native's minimum press of 130 ms, so the button animates as on a phone. A test with short clicks then compares two different amounts of work: in such a test, the 12 presses took 12 % more main-thread time on `@rootnative/web`.

**Style work in a press animation.** With the hold, both runtimes run the animation. Style recalculation for the 12 presses is 146 → 174 ms (+19 %, worse): under 1 ms for each press without the CPU throttle. The cause is how each runtime writes a style. `@rootnative/web` gives an element one class for each declaration, and react-native-web 0.22.0 writes most styles of these elements in the `style` attribute. When an animation changes a style, the browser matches 12–23 rules for the element with classes, and 3–6 rules for the other. The same classes make the load cheaper: see the style recalculation column of [Load](#load).

**The carousel.** react-native-web has no `snapToOffsets`, so the component library of the gallery adds CSS scroll snap itself on that runtime, and its snap points stay in the page. `@rootnative/web` supports `snapToOffsets` in [`ScrollView`](/scrollview): it adds the snap points when a scroll starts and removes them when it ends. That costs one style recalculation and one layout at each end of a scroll, not on each frame.

## The benchmark of react-native-web

react-native-web has its own benchmark app. It mounts and updates trees of small boxes, with no app around them. We run its three render tests, with no change, on react-native-web 0.22.0 and on `@rootnative/web` 0.3.2.

The three tests use styles from `StyleSheet.create`, and styles that change on each render. An app also writes plain style objects, such as `style={{ flex: 1 }}`. So we added two tests, where each box of the wide tree has one more plain style object.

| Test                            | What it does                                                   | react-native-web 0.22.0 | `@rootnative/web` 0.3.2 | Change |
| ------------------------------- | -------------------------------------------------------------- | ----------------------- | ----------------------- | ------ |
| Mount deep tree                 | Mounts a tree that is 7 levels deep                            | 5.50 ms                 | 5.20 ms                 | −5 %   |
| Mount wide tree                 | Mounts a tree with 6 boxes in each box, 3 levels deep          | 8.14 ms                 | 7.74 ms                 | −5 %   |
| Update dynamic styles           | Renders 243 elements again, each with new style values         | 2.01 ms                 | 1.68 ms                 | −16 %  |
| Update plain styles (added)     | Renders the wide tree again, with the same plain style objects | 4.80 ms                 | 3.56 ms                 | −26 %  |
| Mount with plain styles (added) | Mounts the wide tree with the plain style objects              | 11.07 ms                | 8.44 ms                 | −24 %  |

How we measured:

- Production builds of both sides, in headless Chromium 156, on one hosted Linux machine, with no CPU throttle.
- 15 runs. In each run, the two sides take turns in a new order.
- Each test runs one time to warm up. It runs again after a forced garbage collection, and that result counts.
- The table gives the medians. Each time is the mean of one render in the test.

The times change with the machine. In three runs on three machines, the change was −5 to −6 % for the two mount tests, −11 to −18 % for dynamic styles, −26 to −29 % for the update of plain styles, and −24 % for the mount with plain styles.

The dynamic styles test is faster since 0.3.2. On 0.3.1, it was 9 % slower than react-native-web 0.22.0.

The tests are in the repository of this package, in `e2e/bench-rnw`. There, `pnpm bench:rnw` runs them.

## Measure your own app

1. Export your app two times from one commit: one with react-native-web, one with `@rootnative/web`. With a [switch between the runtimes](/from-react-native-web#switch-between-the-runtimes), the variable `WEB_RUNTIME` picks the runtime of each export.
2. Serve both exports from a local server.
3. Load them in turns in the same browser, with the cache off and a CPU throttle.
4. In a test with a press, hold the press for 150 ms. See [Interactions](#interactions).
5. Force a garbage collection before each measure, for example with the DevTools command `HeapProfiler.collectGarbage`.
6. Take 10 runs or more of each runtime.
7. Compare the medians, and count how often each runtime wins a pair of runs.
