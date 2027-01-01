import { afterEach, expect, test } from 'vitest'

import { cleanup, render } from '../../test/render'
import { useVerticalBarEdgeIOS } from './index'

function Edge(): React.ReactElement {
  return <span>{String(useVerticalBarEdgeIOS())}</span>
}

afterEach(cleanup)

test('useVerticalBarEdgeIOS returns null', () => {
  const { container } = render(<Edge />)
  expect(container.textContent).toBe('null')
})
