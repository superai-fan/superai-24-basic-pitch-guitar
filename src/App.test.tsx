import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { defaults, makeScore, samples } from './studio'

afterEach(() => {
  vi.useRealTimers()
})
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe('TabPitch Studio', () => {
  it('switches 中文 / EN without losing workbench state', () => {
    render(<App />)
    expect(screen.getByText('SuperAI 扒谱练习台')).toBeVisible()
    fireEvent.change(screen.getByLabelText('起音阈值'), { target: { value: '0.67' } })
    click('中文 / EN')
    expect(screen.getByText('SuperAI TabPitch Studio')).toBeVisible()
    expect(screen.getByLabelText('Onset threshold')).toHaveValue('0.67')
    expect(screen.getByText('Task queue')).toBeVisible()
    expect(screen.getByText('Chord progression')).toBeVisible()
    click('中文 / EN')
    expect(screen.getByText('开始扒谱')).toBeVisible()
  })
  it('switches TAB and piano roll and retains note edits', () => {
    render(<App />)
    const tabs = screen.getAllByRole('tab')
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(tabs[1])
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(screen.getAllByTitle(/力度/)[0])
    fireEvent.change(screen.getByLabelText('力度'), { target: { value: '91' } })
    fireEvent.change(screen.getByLabelText('品位'), { target: { value: '7' } })
    click('完成')
    fireEvent.click(tabs[0])
    expect(screen.getAllByTitle(/力度 91 · 品位 7/)[0]).toHaveTextContent('7')
  })
  it('runs a staged demo job, builds the chosen outputs, and supports cancellation', () => {
    vi.useFakeTimers()
    render(<App />)
    click('高级参数与输出')
    fireEvent.click(screen.getByRole('switch', { name: '生成音符 CSV' }))
    click('完成')
    click('开始扒谱')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0')
    expect(screen.getByText('正在扒谱…')).toBeDisabled()
    act(() => vi.advanceTimersByTime(2000))
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50')
    act(() => vi.advanceTimersByTime(2000))
    expect(screen.getByText('已完成')).toBeVisible()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
    click('导出')
    expect(screen.getByText('MIDI (.mid)')).toBeVisible()
    expect(screen.queryByText('音符 CSV')).not.toBeInTheDocument()
    click('开始扒谱')
    click('取消任务')
    expect(screen.getByText('开始扒谱')).toBeEnabled()
  })
  it('opens, saves and dismisses settings with all eight fields empty', () => {
    render(<App />)
    click('设置')
    const dialog = screen.getByRole('dialog')
    const fields = dialog.querySelectorAll('input')
    expect(fields).toHaveLength(8)
    fields.forEach((field) => {
      expect(field).toHaveValue('')
      expect(field.placeholder).not.toBe('')
    })
    fireEvent.click(within(dialog).getByText('保存设置'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    click('设置')
    expect(screen.getByLabelText('API 密钥')).toHaveValue('')
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
  it('keeps the loop boundaries ordered and exposes the disconnected live state', () => {
    render(<App />)
    click('A-B')
    fireEvent.change(screen.getByLabelText('循环起点'), { target: { value: '50' } })
    expect(screen.getByLabelText('循环起点')).toHaveValue('31.5')
    click('LIVE')
    click('配置实时服务')
    expect(screen.getByLabelText('本地上游地址')).toHaveValue('')
  })
  it('moves keyboard focus with the active view and names its panel in English', () => {
    render(<App />)
    click('中文 / EN')
    const [tab, piano] = screen.getAllByRole('tab')
    tab.focus()
    fireEvent.keyDown(tab, { key: 'ArrowRight' })
    expect(piano).toHaveFocus()
    expect(screen.getByRole('tabpanel', { name: 'Piano roll' })).toHaveAttribute(
      'id',
      piano.getAttribute('aria-controls'),
    )
  })
  it('discards unsaved settings on Escape from a field', () => {
    render(<App />)
    const opener = screen.getByRole('button', { name: '设置' })
    opener.focus()
    fireEvent.click(opener)
    const model = screen.getByLabelText('模型')
    fireEvent.change(model, { target: { value: 'draft' } })
    fireEvent.keyDown(model, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    click('设置')
    expect(screen.getByLabelText('模型')).toHaveValue('')
  })
  it('maps every sample to playable frets and respects the frequency filter', () => {
    for (const i of [0, 1, 2, 3]) {
      const result = makeScore(samples[i % 3], i, { ...defaults, minimumFrequencyHz: 27 })
      expect(result.notes.length).toBeGreaterThan(0)
      expect(result.notes.every((n) => n.fret >= 0 && n.string >= 0 && n.string < (i === 3 ? 4 : 6))).toBe(
        true,
      )
    }
    expect(makeScore(samples[0], 0, { ...defaults, minimumFrequencyHz: 1100 }).notes).toHaveLength(0)
  })
})
