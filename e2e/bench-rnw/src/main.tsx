// The page of the react-native-web benchmark. It runs the render tests of react-native-web's own
// benchmark app (../upstream, unchanged) on the runtime that the build gives to `react-native`
// and `react-native-web`: react-native-web itself, or this repository's runtime.
// `window.runBench(name)` resolves with the result object of the upstream `Benchmark`.
//
// `stable` and `mixed` aren't upstream tests: each `Box` of the wide tree adds a plain style
// object, the same on each render. They measure the cost of `style={{ flex: 1 }}` in an app.

import { type ReactNode, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'

import Benchmark, { type BenchmarkRef } from '../upstream/app/Benchmark'
import type { BenchResultsType } from '../upstream/app/Benchmark/types'
import SierpinskiTriangle from '../upstream/cases/SierpinskiTriangle'
import Tree from '../upstream/cases/Tree'
import components from '../upstream/implementations/react-native-web/index'
import { PlainBox } from './PlainBox'

const plainComponents = { ...components, Box: PlainBox }

// The props and the sample counts of the upstream src/index.tsx at tag 0.22.0.
const tests = {
  deep: {
    type: 'mount',
    Component: Tree,
    getComponentProps: () => ({ breadth: 2, components, depth: 7, id: 0, wrap: 1 }),
    sampleCount: 50,
  },
  wide: {
    type: 'mount',
    Component: Tree,
    getComponentProps: () => ({ breadth: 6, components, depth: 3, id: 0, wrap: 2 }),
    sampleCount: 50,
  },
  dynamic: {
    type: 'update',
    Component: SierpinskiTriangle,
    getComponentProps: ({ cycle }: { cycle: number }) => ({
      components,
      s: 200,
      renderCount: cycle,
      x: 0,
      y: 0,
    }),
    sampleCount: 100,
  },
  stable: {
    type: 'update',
    Component: Tree,
    getComponentProps: () => ({
      breadth: 6,
      components: plainComponents,
      depth: 3,
      id: 0,
      wrap: 2,
    }),
    sampleCount: 50,
  },
  mixed: {
    type: 'mount',
    Component: Tree,
    getComponentProps: () => ({
      breadth: 6,
      components: plainComponents,
      depth: 3,
      id: 0,
      wrap: 2,
    }),
    sampleCount: 50,
  },
} as const

export type TestName = keyof typeof tests

declare global {
  interface Window {
    runBench: (name: TestName) => Promise<BenchResultsType>
  }
}

window.runBench = (name) =>
  new Promise((resolve) => {
    const test = tests[name]
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    // Stable functions: the upstream `Benchmark` lists them in the deps of its layout effect.
    const onComplete = (result: BenchResultsType) => {
      setTimeout(() => {
        root.unmount()
        container.remove()
        resolve(result)
      })
    }
    const { Provider } = components
    const Component = test.Component as never as (props: object) => ReactNode

    function Runner() {
      const ref = useRef<BenchmarkRef>(null)
      useEffect(() => ref.current?.start(), [])
      return (
        <Provider>
          <Benchmark
            ref={ref}
            component={Component as never}
            forceLayout
            getComponentProps={test.getComponentProps as never}
            onComplete={onComplete}
            sampleCount={test.sampleCount}
            timeout={20000}
            type={test.type}
          />
        </Provider>
      )
    }
    root.render(<Runner />)
  })
