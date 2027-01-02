import { createRef, type ReactElement, type ReactNode, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { afterEach, describe, expect, test, vi } from 'vitest'

import { mount, renderOutsideAct } from '../../test/mount'
import { render } from '../../test/render'
import { canTouch, sendTouch } from '../../test/touch'
import { RefreshControl } from '../RefreshControl'
import { ScrollView } from '../ScrollView'
import type { ScrollViewProps } from '../ScrollView/types'
import { Text } from '../Text'
import { View } from '../View'
import { FlatList } from './index'
import type {
  CellRendererProps,
  FlatListInstance,
  ListRenderItemInfo,
  ListSeparators,
  ViewToken,
} from './types'

renderOutsideAct()

afterEach(() => {
  vi.restoreAllMocks()
})

// Out of act(), React reports a render error and doesn't throw it.
const renderInAct = (element: ReactElement) => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  return render(element)
}

type Item = { id: string; label: string }

const items = (count: number): Item[] =>
  Array.from({ length: count }, (_, i) => ({ id: `i${i}`, label: `Item ${i}` }))

const rowLayout = (_data: unknown, index: number) => ({ index, length: 50, offset: 50 * index })

const scroller = (container: HTMLElement): HTMLElement => container.firstElementChild as HTMLElement
const content = (container: HTMLElement): HTMLElement =>
  scroller(container).firstElementChild as HTMLElement
const cellsOf = (container: HTMLElement): HTMLElement[] =>
  Array.from(content(container).children) as HTMLElement[]

const waitFor = async (check: () => void): Promise<void> => {
  await vi.waitFor(check, { timeout: 2000, interval: 10 })
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

// The list measures a new cell in a resize observer callback, after the next layout. Two
// animation frames later, that callback has run in every engine.
const nextFrames = async (): Promise<void> => {
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
}

const Row = ({ item }: ListRenderItemInfo<Item>): ReactElement => (
  <View style={{ height: 50 }}>
    <Text>{item.label}</Text>
  </View>
)

const renderRow = (info: ListRenderItemInfo<Item>): ReactElement => <Row {...info} />

const CustomHeader = ({ children }: { children?: ReactNode }): ReactElement => (
  <View testID="custom">{children}</View>
)

const Separator = (): ReactElement => <View data-testid="sep" style={{ height: 2 }} />

const LeadingSeparator = (props: { highlighted: boolean; leadingItem: Item }): ReactElement => (
  <View
    data-testid="sep"
    data-highlighted={props.highlighted}
    data-leading={props.leadingItem.id}
  />
)

const viewableIndices = (fn: ReturnType<typeof vi.fn>): number[] | undefined =>
  (fn.mock.calls[0]?.[0] as { viewableItems: ViewToken[] } | undefined)?.viewableItems.map(
    (t) => t.index as number,
  )

describe('FlatList', () => {
  test('renders the items in cells inside the ScrollView content', () => {
    const { container } = mount(
      <FlatList data={items(5)} renderItem={renderRow} style={{ height: 120 }} />,
    )
    expect(getComputedStyle(scroller(container)).overflowY).toBe('auto')
    const cells = cellsOf(container)
    expect(cells).toHaveLength(5)
    expect(cells[0]?.textContent).toBe('Item 0')
    expect(cells[4]?.textContent).toBe('Item 4')
    expect(scroller(container).scrollHeight).toBe(250)
  })

  test('a long list renders a window of items, and a spacer for the rest', async () => {
    const { container } = mount(
      <FlatList
        data={items(1000)}
        renderItem={renderRow}
        getItemLayout={rowLayout}
        windowSize={3}
        style={{ height: 100 }}
      />,
    )
    expect(content(container).textContent).toContain('Item 9')
    expect(content(container).textContent).not.toContain('Item 10')
    expect(scroller(container).scrollHeight).toBe(50000)

    scroller(container).scrollTop = 25000
    await waitFor(() => expect(content(container).textContent).toContain('Item 500'))
    expect(content(container).textContent).not.toContain('Item 100')
  })

  test('renders nothing for data that is not array-like, and an empty cell with no renderItem', () => {
    const empty = mount(<FlatList data={undefined} renderItem={renderRow} />)
    expect(cellsOf(empty.container)).toHaveLength(0)

    const bare = mount(<FlatList data={items(1)} />)
    expect(cellsOf(bare.container)).toHaveLength(1)
    expect(bare.container.textContent).toBe('')
  })

  test('ListItemComponent renders the item when there is no renderItem', () => {
    const { container } = mount(<FlatList data={items(2)} ListItemComponent={Row} />)
    expect(cellsOf(container)[1]?.textContent).toBe('Item 1')
  })

  test('separators sit after every item but the last', () => {
    const { container } = mount(
      <FlatList data={items(3)} renderItem={renderRow} ItemSeparatorComponent={Separator} />,
    )
    const cells = cellsOf(container)
    expect(cells[0]?.querySelectorAll('[data-testid="sep"]')).toHaveLength(1)
    expect(cells[1]?.querySelectorAll('[data-testid="sep"]')).toHaveLength(1)
    expect(cells[2]?.querySelectorAll('[data-testid="sep"]')).toHaveLength(0)
    expect(scroller(container).scrollHeight).toBe(154)
  })

  test('separators.highlight reaches this cell and the one before it', () => {
    const separatorsOf: ListSeparators[] = []
    const { container } = mount(
      <FlatList
        data={items(3)}
        ItemSeparatorComponent={LeadingSeparator}
        renderItem={(info) => {
          separatorsOf[info.index] = info.separators
          return <Row {...info} />
        }}
      />,
    )
    const seps = (): HTMLElement[] =>
      Array.from(content(container).querySelectorAll('[data-testid="sep"]'))
    expect(seps().map((s) => s.dataset['leading'])).toEqual(['i0', 'i1'])
    expect(seps().map((s) => s.dataset['highlighted'])).toEqual(['false', 'false'])

    // Item 1: its own separator (after it) and the one before it.
    flushSync(() => separatorsOf[1]?.highlight())
    expect(seps().map((s) => s.dataset['highlighted'])).toEqual(['true', 'true'])
    flushSync(() => separatorsOf[1]?.unhighlight())
    expect(seps().map((s) => s.dataset['highlighted'])).toEqual(['false', 'false'])

    flushSync(() => separatorsOf[2]?.updateProps('leading', { highlighted: true }))
    expect(seps().map((s) => s.dataset['highlighted'])).toEqual(['false', 'true'])
  })

  test('header, footer and their styles', () => {
    const { container } = mount(
      <FlatList
        data={items(2)}
        renderItem={renderRow}
        ListHeaderComponent={<Text>Header</Text>}
        ListHeaderComponentStyle={{ padding: 3 }}
        ListFooterComponent={() => <Text>Footer</Text>}
        ListFooterComponentStyle={{ padding: 5 }}
      />,
    )
    const cells = cellsOf(container)
    expect(cells).toHaveLength(4)
    expect(cells[0]?.textContent).toBe('Header')
    expect(getComputedStyle(cells[0] as HTMLElement).paddingTop).toBe('3px')
    expect(cells[3]?.textContent).toBe('Footer')
    expect(getComputedStyle(cells[3] as HTMLElement).paddingTop).toBe('5px')
  })

  test('ListEmptyComponent renders between the header and the footer for no data', () => {
    const { container } = mount(
      <FlatList
        data={[]}
        renderItem={renderRow}
        ListHeaderComponent={<Text>Header</Text>}
        ListEmptyComponent={<Text>Empty</Text>}
        ListFooterComponent={<Text>Footer</Text>}
      />,
    )
    expect(cellsOf(container).map((c) => c.textContent)).toEqual(['Header', 'Empty', 'Footer'])
  })

  test('stickyHeaderIndices count the header as child 0', () => {
    const { container } = mount(
      <FlatList
        data={items(3)}
        renderItem={renderRow}
        ListHeaderComponent={<Text>Header</Text>}
        stickyHeaderIndices={[0]}
        style={{ height: 100 }}
      />,
    )
    const first = cellsOf(container)[0] as HTMLElement
    expect(getComputedStyle(first).position).toBe('sticky')
    expect(first.textContent).toBe('Header')
  })

  test('rows stay mounted when a late sticky header enters the window', async () => {
    const mounts = new Map<string, number>()
    function TrackedRow({ item }: { item: Item }): ReactElement {
      useEffect(() => {
        mounts.set(item.id, (mounts.get(item.id) ?? 0) + 1)
      }, [item.id])
      return (
        <View testID={item.id} style={{ height: 50 }}>
          <Text>{item.label}</Text>
        </View>
      )
    }
    const { container } = mount(
      <FlatList
        data={items(50)}
        renderItem={({ item }) => <TrackedRow item={item} />}
        getItemLayout={rowLayout}
        initialNumToRender={5}
        maxToRenderPerBatch={10}
        windowSize={3}
        stickyHeaderIndices={[30]}
        style={{ height: 200 }}
      />,
    )
    const list = scroller(container)
    list.scrollTop = 1000
    await waitFor(() => {
      expect(container.querySelector('[data-testid="i24"]')).not.toBeNull()
    })
    expect(container.querySelector('[data-testid="i30"]')).toBeNull()
    const before = new Set(
      Array.from(container.querySelectorAll<HTMLElement>('[data-testid]'), (node) =>
        node.getAttribute('data-testid'),
      ).filter((id): id is string => id !== null),
    )

    list.scrollTop = 1200
    await waitFor(() => {
      const sticky = container.querySelector('[data-testid="i30"]')
      expect(sticky).not.toBeNull()
      const wrapper = sticky?.parentElement?.parentElement as HTMLElement
      expect(getComputedStyle(wrapper).position).toBe('sticky')
    })
    const shared = Array.from(before).filter(
      (id) => container.querySelector(`[data-testid="${id}"]`) !== null,
    )
    expect(shared.length).toBeGreaterThan(0)
    for (const id of shared) expect(mounts.get(id)).toBe(1)
  })

  test('StickyHeaderComponent renders each sticky header, with no warning', () => {
    const warn = vi.spyOn(console, 'warn')
    const { container } = mount(
      <FlatList
        data={items(3)}
        renderItem={renderRow}
        stickyHeaderIndices={[0]}
        StickyHeaderComponent={CustomHeader}
        style={{ height: 100 }}
      />,
    )
    const cell = cellsOf(container)[0] as HTMLElement
    expect(getComputedStyle(cell).position).not.toBe('sticky')
    expect(cell.getAttribute('data-testid')).toBe('custom')
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  test('keyExtractor defaults to key, then id, then the index', async () => {
    const onViewableItemsChanged = vi.fn()
    mount(
      <FlatList
        data={[{ key: 'k' }, { id: 7 }, 'plain']}
        renderItem={() => <View style={{ height: 10 }} />}
        onViewableItemsChanged={onViewableItemsChanged}
        style={{ height: 100 }}
      />,
    )
    await waitFor(() => {
      expect(onViewableItemsChanged).toHaveBeenCalled()
      const info = onViewableItemsChanged.mock.calls[0]?.[0] as { viewableItems: ViewToken[] }
      expect(info.viewableItems.map((t) => t.key)).toEqual(['k', '7', '2'])
    })
  })

  test('horizontal lays the cells out in a row', () => {
    const { container } = mount(
      <FlatList
        horizontal
        data={items(4)}
        renderItem={({ item }) => <View style={{ width: 60, height: 20 }}>{item.label}</View>}
        style={{ width: 100 }}
      />,
    )
    expect(getComputedStyle(content(container)).flexDirection).toBe('row')
    expect(getComputedStyle(cellsOf(container)[0] as HTMLElement).flexDirection).toBe('row')
    expect(scroller(container).scrollWidth).toBe(240)
  })

  test('numColumns groups the items into rows with columnWrapperStyle', () => {
    const indices: number[] = []
    const { container } = mount(
      <FlatList
        data={items(5)}
        numColumns={2}
        columnWrapperStyle={{ gap: 4 }}
        renderItem={(info) => {
          indices.push(info.index)
          return <View style={{ width: 40, height: 40 }} />
        }}
      />,
    )
    const cells = cellsOf(container)
    expect(cells).toHaveLength(3)
    const row = cells[0]?.firstElementChild as HTMLElement
    expect(getComputedStyle(row).flexDirection).toBe('row')
    expect(getComputedStyle(row).gap).toBe('4px')
    expect(row.children).toHaveLength(2)
    expect(cells[2]?.firstElementChild?.children).toHaveLength(1)
    expect(indices).toEqual([0, 1, 2, 3, 4])
  })

  test('the props that React Native rejects throw, as on native', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() =>
      renderInAct(<FlatList horizontal numColumns={2} data={items(2)} renderItem={renderRow} />),
    ).toThrow(/numColumns does not support horizontal/)
    expect(() =>
      renderInAct(
        <FlatList columnWrapperStyle={{ gap: 4 }} data={items(2)} renderItem={renderRow} />,
      ),
    ).toThrow(/columnWrapperStyle not supported for single column lists/)
    expect(() =>
      renderInAct(
        <FlatList
          data={items(2)}
          renderItem={renderRow}
          onViewableItemsChanged={() => {}}
          viewabilityConfigCallbackPairs={[]}
        />,
      ),
    ).toThrow(/both onViewableItemsChanged and viewabilityConfigCallbackPairs/)
  })

  test('a change of numColumns throws, as on native', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { rerender } = renderInAct(
      <FlatList data={items(4)} numColumns={2} renderItem={renderRow} />,
    )
    expect(() =>
      rerender(<FlatList data={items(4)} numColumns={3} renderItem={renderRow} />),
    ).toThrow(/Changing numColumns on the fly is not supported/)
  })

  test('inverted flips the scroller and each cell', () => {
    const { container } = mount(
      <FlatList inverted data={items(2)} renderItem={renderRow} style={{ height: 60 }} />,
    )
    expect(getComputedStyle(scroller(container)).transform).toBe('matrix(1, 0, 0, -1, 0, 0)')
    const cell = cellsOf(container)[0] as HTMLElement
    expect(getComputedStyle(cell).transform).toBe('matrix(1, 0, 0, -1, 0, 0)')
    expect(getComputedStyle(cell).flexDirection).toBe('column-reverse')
  })

  test('CellRendererComponent wraps the item inside the measuring cell', () => {
    const seen: Array<Pick<CellRendererProps<Item>, 'cellKey' | 'index'>> = []
    const Cell = (props: CellRendererProps<Item>): ReactElement => {
      seen.push({ cellKey: props.cellKey, index: props.index })
      return (
        <View data-testid="custom" style={props.style}>
          {props.children}
        </View>
      )
    }
    const { container } = mount(
      <FlatList data={items(2)} renderItem={renderRow} CellRendererComponent={Cell} />,
    )
    expect(seen).toEqual([
      { cellKey: 'i0', index: 0 },
      { cellKey: 'i1', index: 1 },
    ])
    const cell = cellsOf(container)[1] as HTMLElement
    expect(cell.firstElementChild?.getAttribute('data-testid')).toBe('custom')
    expect(cell.offsetTop).toBe(50)
  })

  test('onEndReached fires once per content length, and again after the content grows', async () => {
    const onEndReached = vi.fn()
    const { container, rerender } = mount(
      <FlatList
        data={items(10)}
        renderItem={renderRow}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.5}
        style={{ height: 100 }}
      />,
    )
    const element = scroller(container)
    // 500 - 100 - 330 = 70 > 50: outside the threshold.
    element.scrollTop = 330
    await waitFor(() => expect(element.scrollTop).toBe(330))
    await sleep(50)
    expect(onEndReached).not.toHaveBeenCalled()

    element.scrollTop = 360
    await waitFor(() => expect(onEndReached).toHaveBeenCalledTimes(1))
    expect(onEndReached.mock.calls[0]?.[0]).toEqual({ distanceFromEnd: 40 })

    element.scrollTop = 400
    await waitFor(() => expect(element.scrollTop).toBe(400))
    await sleep(50)
    expect(onEndReached).toHaveBeenCalledTimes(1)

    rerender(
      <FlatList
        data={items(20)}
        renderItem={renderRow}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.5}
        style={{ height: 100 }}
      />,
    )
    // The new items render in the next window update.
    await waitFor(() => expect(content(container).textContent).toContain('Item 19'))
    element.scrollTop = 900
    await waitFor(() => expect(onEndReached).toHaveBeenCalledTimes(2))
  })

  test('a list shorter than its viewport calls onEndReached after mount', async () => {
    const onEndReached = vi.fn()
    mount(
      <FlatList
        data={items(1)}
        renderItem={renderRow}
        onEndReached={onEndReached}
        style={{ height: 200 }}
      />,
    )
    await waitFor(() => expect(onEndReached).toHaveBeenCalledTimes(1))
  })

  test('onStartReached fires when the scroll comes back to the start', async () => {
    const onStartReached = vi.fn()
    const { container } = mount(
      <FlatList
        data={items(10)}
        renderItem={renderRow}
        getItemLayout={rowLayout}
        initialScrollIndex={4}
        onStartReached={onStartReached}
        onStartReachedThreshold={0.2}
        style={{ height: 100 }}
      />,
    )
    const element = scroller(container)
    expect(element.scrollTop).toBe(200)
    await sleep(50)
    expect(onStartReached).not.toHaveBeenCalled()

    element.scrollTop = 10
    await waitFor(() => expect(onStartReached).toHaveBeenCalledTimes(1))
    expect(onStartReached.mock.calls[0]?.[0]).toEqual({ distanceFromStart: 10 })
  })

  test('onViewableItemsChanged reports the visible items and the change on scroll', async () => {
    const onViewableItemsChanged = vi.fn()
    const { container } = mount(
      <FlatList
        data={items(10)}
        renderItem={renderRow}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
        style={{ height: 120 }}
      />,
    )
    await waitFor(() => expect(onViewableItemsChanged).toHaveBeenCalledTimes(1))
    const first = onViewableItemsChanged.mock.calls[0]?.[0] as { viewableItems: ViewToken<Item>[] }
    // Items 0 and 1 are whole; item 2 shows 20 of 50 px.
    expect(first.viewableItems.map((t) => t.index)).toEqual([0, 1])
    expect(first.viewableItems[0]).toEqual({
      item: { id: 'i0', label: 'Item 0' },
      key: 'i0',
      index: 0,
      isViewable: true,
    })

    scroller(container).scrollTop = 60
    await waitFor(() => expect(onViewableItemsChanged).toHaveBeenCalledTimes(2))
    const second = onViewableItemsChanged.mock.calls[1]?.[0] as {
      viewableItems: ViewToken<Item>[]
      changed: ViewToken<Item>[]
    }
    // Item 1 shows 40 px, item 2 is whole, item 3 shows 30 px.
    expect(second.viewableItems.map((t) => t.index)).toEqual([1, 2, 3])
    expect(second.changed.map((t) => [t.index, t.isViewable])).toEqual([
      [2, true],
      [3, true],
      [0, false],
    ])
  })

  test('viewabilityConfigCallbackPairs run one tracker per config', async () => {
    const loose = vi.fn()
    const strict = vi.fn()
    mount(
      <FlatList
        data={items(10)}
        renderItem={renderRow}
        viewabilityConfigCallbackPairs={[
          { viewabilityConfig: { itemVisiblePercentThreshold: 10 }, onViewableItemsChanged: loose },
          {
            viewabilityConfig: { itemVisiblePercentThreshold: 90 },
            onViewableItemsChanged: strict,
          },
        ]}
        style={{ height: 125 }}
      />,
    )
    await waitFor(() => {
      expect(loose).toHaveBeenCalledTimes(1)
      expect(strict).toHaveBeenCalledTimes(1)
    })
    expect(viewableIndices(loose)).toEqual([0, 1, 2])
    expect(viewableIndices(strict)).toEqual([0, 1])
  })

  test('numColumns expands a row into one view token per item', async () => {
    const onViewableItemsChanged = vi.fn()
    mount(
      <FlatList
        data={items(5)}
        numColumns={2}
        renderItem={() => <View style={{ width: 40, height: 40 }} />}
        onViewableItemsChanged={onViewableItemsChanged}
        style={{ height: 50 }}
      />,
    )
    await waitFor(() => expect(onViewableItemsChanged).toHaveBeenCalledTimes(1))
    const info = onViewableItemsChanged.mock.calls[0]?.[0] as { viewableItems: ViewToken<Item>[] }
    expect(info.viewableItems.map((t) => [t.index, t.key])).toEqual([
      [0, 'i0'],
      [1, 'i1'],
      [2, 'i2'],
      [3, 'i3'],
    ])
  })

  test('the instance scrolls by offset, index, item and to the end', async () => {
    const ref = createRef<FlatListInstance<Item>>()
    const data = items(20)
    const { container } = mount(
      <FlatList ref={ref} data={data} renderItem={renderRow} style={{ height: 100 }} />,
    )
    const element = scroller(container)
    // With no getItemLayout, scrollToIndex needs the cells measured, not only rendered.
    await waitFor(() => expect(content(container).textContent).toContain('Item 19'))
    await nextFrames()

    ref.current?.scrollToOffset({ offset: 75, animated: false })
    expect(element.scrollTop).toBe(75)

    ref.current?.scrollToIndex({ index: 6, animated: false })
    expect(element.scrollTop).toBe(300)

    // viewPosition 1 puts the item at the bottom edge; viewOffset lifts it 10 px.
    ref.current?.scrollToIndex({ index: 6, viewPosition: 1, viewOffset: 10, animated: false })
    expect(element.scrollTop).toBe(240)

    ref.current?.scrollToItem({ item: data[10] as Item, animated: false })
    expect(element.scrollTop).toBe(500)

    ref.current?.scrollToEnd({ animated: false })
    await waitFor(() => expect(element.scrollTop).toBe(900))

    expect(ref.current?.getScrollableNode()).toBe(element)
    expect(ref.current?.getNativeScrollRef()).toBe(element)
    expect(() => ref.current?.scrollToIndex({ index: 20 })).toThrow(/out of range/)
  })

  test('scrollToIndex past the measured items calls onScrollToIndexFailed', () => {
    const ref = createRef<FlatListInstance<Item>>()
    const onScrollToIndexFailed = vi.fn()
    mount(
      <FlatList
        ref={ref}
        data={items(100)}
        renderItem={renderRow}
        onScrollToIndexFailed={onScrollToIndexFailed}
        style={{ height: 100 }}
      />,
    )
    ref.current?.scrollToIndex({ index: 50 })
    expect(onScrollToIndexFailed).toHaveBeenCalledWith(expect.objectContaining({ index: 50 }))
  })

  test('scrollToItem with numColumns scrolls to the row of the item', async () => {
    const ref = createRef<FlatListInstance<Item>>()
    const data = items(10)
    const { container } = mount(
      <FlatList
        ref={ref}
        data={data}
        numColumns={2}
        renderItem={() => <View style={{ width: 40, height: 40 }} />}
        style={{ height: 50 }}
      />,
    )
    // The rows are measured after the first layout.
    await waitFor(() => {
      ref.current?.scrollToItem({ item: data[5] as Item, animated: false })
      expect(scroller(container).scrollTop).toBe(80)
    })
  })

  test('initialScrollIndex with getItemLayout sets the first position without animation', () => {
    const { container } = mount(
      <FlatList
        data={items(10)}
        renderItem={renderRow}
        ListHeaderComponent={<View style={{ height: 30 }} />}
        getItemLayout={(_data, index) => ({ index, length: 50, offset: 30 + 50 * index })}
        initialScrollIndex={3}
        style={{ height: 100 }}
      />,
    )
    expect(scroller(container).scrollTop).toBe(180)
  })

  test('recordInteraction releases a waitForInteraction tracker', async () => {
    const ref = createRef<FlatListInstance<Item>>()
    const onViewableItemsChanged = vi.fn()
    mount(
      <FlatList
        ref={ref}
        data={items(10)}
        renderItem={renderRow}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ viewAreaCoveragePercentThreshold: 0, waitForInteraction: true }}
        style={{ height: 100 }}
      />,
    )
    await sleep(50)
    expect(onViewableItemsChanged).not.toHaveBeenCalled()
    ref.current?.recordInteraction()
    expect(onViewableItemsChanged).toHaveBeenCalledTimes(1)
  })

  test('the ScrollView props and callbacks pass through', async () => {
    const onScroll = vi.fn()
    const onContentSizeChange = vi.fn()
    const { container } = mount(
      <FlatList
        data={items(10)}
        renderItem={renderRow}
        onScroll={onScroll}
        onContentSizeChange={onContentSizeChange}
        contentContainerStyle={{ padding: 4 }}
        showsVerticalScrollIndicator={false}
        testID="list"
        style={{ height: 100 }}
      />,
    )
    const element = scroller(container)
    expect(element.dataset['testid']).toBe('list')
    expect(getComputedStyle(element).scrollbarWidth).toBe('none')
    expect(getComputedStyle(content(container)).paddingTop).toBe('4px')
    await waitFor(() => expect(onContentSizeChange).toHaveBeenCalled())

    element.scrollTop = 20
    await waitFor(() => expect(onScroll).toHaveBeenCalled())
    expect(onScroll.mock.calls[0]?.[0].nativeEvent.contentOffset.y).toBe(20)
  })

  test('renderScrollComponent renders the scroller and gets the ref', () => {
    const ref = createRef<FlatListInstance<Item>>()
    const seen: ScrollViewProps[] = []
    const { container } = mount(
      <FlatList
        ref={ref}
        data={items(3)}
        renderItem={renderRow}
        renderScrollComponent={(props) => {
          seen.push(props)
          return <ScrollView {...props} testID="custom-scroller" />
        }}
        style={{ height: 100 }}
      />,
    )
    expect(seen).toHaveLength(1)
    expect(seen[0]?.horizontal).toBe(false)
    const element = scroller(container)
    expect(element.dataset['testid']).toBe('custom-scroller')
    expect(cellsOf(container)).toHaveLength(3)
    expect(ref.current?.getScrollableNode()).toBe(element)
  })
})

// With a refresh control, the control wraps the scroller.
const refreshArea = (container: HTMLElement): HTMLElement =>
  container.firstElementChild as HTMLElement
const areaScroller = (container: HTMLElement): HTMLElement =>
  refreshArea(container).firstElementChild as HTMLElement
const indicatorOf = (container: HTMLElement): HTMLElement | null =>
  container.querySelector('[role="progressbar"]')

function PullApp(props: { inverted?: boolean; onRefresh: () => void }): ReactElement {
  const [refreshing, setRefreshing] = useState(false)
  return (
    <FlatList
      data={items(20)}
      renderItem={renderRow}
      inverted={props.inverted}
      style={{ height: 200 }}
      refreshing={refreshing}
      onRefresh={() => {
        props.onRefresh()
        setRefreshing(true)
      }}
    />
  )
}

describe('FlatList refresh', () => {
  test('onRefresh wraps the scroller in a RefreshControl', () => {
    const ref = createRef<FlatListInstance<Item>>()
    const { container } = mount(
      <FlatList
        ref={ref}
        data={items(20)}
        renderItem={renderRow}
        onRefresh={() => {}}
        refreshing
        progressViewOffset={10}
        style={{ height: 120 }}
      />,
    )
    const element = areaScroller(container)
    expect(refreshArea(container).getAttribute('aria-busy')).toBe('true')
    expect(getComputedStyle(refreshArea(container)).height).toBe('120px')
    expect(element.clientHeight).toBe(120)
    expect(element.firstElementChild?.textContent).toContain('Item 0')
    expect(ref.current?.getScrollableNode()).toBe(element)

    const indicator = indicatorOf(container)
    expect(indicator?.hasAttribute('data-refreshing')).toBe(true)
    expect(indicator?.style.getPropertyValue('--rn-refresh-top')).toBe('10px')
  })

  test('refreshing without onRefresh adds no control', () => {
    const { container } = mount(<FlatList data={items(2)} renderItem={renderRow} refreshing />)
    expect(indicatorOf(container)).toBeNull()
  })

  test('onRefresh without a boolean refreshing throws, as on native', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() =>
      renderInAct(<FlatList data={items(2)} renderItem={renderRow} onRefresh={() => {}} />),
    ).toThrow(
      '`refreshing` prop must be set as a boolean in order to use `onRefresh`, but got `"undefined"`',
    )
  })

  test('a refreshControl of the app wins over onRefresh', () => {
    const { container } = mount(
      <FlatList
        data={items(2)}
        renderItem={renderRow}
        onRefresh={() => {}}
        refreshing={false}
        refreshControl={<RefreshControl refreshing testID="custom" />}
      />,
    )
    expect(container.querySelectorAll('[role="progressbar"]')).toHaveLength(1)
    expect(refreshArea(container).dataset['testid']).toBe('custom')
  })

  test('renderScrollComponent gets the refresh props and adds no control itself', () => {
    const onRefresh = vi.fn()
    const error = vi.spyOn(console, 'error')
    const seen: ScrollViewProps[] = []
    const { container } = mount(
      <FlatList
        data={items(2)}
        renderItem={renderRow}
        onRefresh={onRefresh}
        refreshing={false}
        progressViewOffset={4}
        renderScrollComponent={(props) => {
          seen.push(props)
          return <ScrollView {...props} />
        }}
      />,
    )
    expect(seen[0]).toMatchObject({ onRefresh, refreshing: false, progressViewOffset: 4 })
    expect(indicatorOf(container)).toBeNull()
    // `onRefresh` from the spread doesn't reach the DOM, so React doesn't warn.
    expect(error).not.toHaveBeenCalled()
  })

  test.skipIf(!canTouch)('a pull calls onRefresh', async () => {
    const onRefresh = vi.fn()
    const { container } = mount(<PullApp onRefresh={onRefresh} />)
    const target = areaScroller(container).firstElementChild as HTMLElement
    sendTouch(target, 'touchstart', 100, 100)
    expect(sendTouch(target, 'touchmove', 100, 300).defaultPrevented).toBe(true)
    sendTouch(target, 'touchend', 100, 300)
    expect(onRefresh).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(refreshArea(container).getAttribute('aria-busy')).toBe('true'))
  })

  test.skipIf(!canTouch)('inverted: the pull starts at the visual bottom and goes up', () => {
    const onRefresh = vi.fn()
    const { container } = mount(<PullApp inverted onRefresh={onRefresh} />)
    const target = areaScroller(container).firstElementChild as HTMLElement
    // A finger that moves down scrolls the list toward the older items.
    sendTouch(target, 'touchstart', 100, 100)
    expect(sendTouch(target, 'touchmove', 100, 300).defaultPrevented).toBe(false)
    sendTouch(target, 'touchend', 100, 300)
    expect(onRefresh).not.toHaveBeenCalled()

    sendTouch(target, 'touchstart', 100, 300)
    expect(sendTouch(target, 'touchmove', 100, 100).defaultPrevented).toBe(true)
    sendTouch(target, 'touchend', 100, 100)
    expect(onRefresh).toHaveBeenCalledTimes(1)
  })
})
