import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { MAX_NAME, MAX_TABS, type TabInfo } from '../tabs.ts'

type Props = {
  tabs: TabInfo[]
  active: string
  onSelect: (id: string) => void
  onClose: (id: string) => void
  onRename: (id: string, name: string) => void
  onNew: () => void
}

/** Browser-style tabs for the open circuits. Double-click a tab (or press F2) to rename it. */
export function TabStrip({ tabs, active, onSelect, onClose, onRename, onNew }: Props) {
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (editing) input.current?.select()
  }, [editing])

  function begin(tab: TabInfo) {
    onSelect(tab.id)
    setDraft(tab.name)
    setEditing(tab.id)
  }
  function finish(save: boolean) {
    if (editing && save) onRename(editing, draft)
    setEditing(null)
  }
  function keys(event: KeyboardEvent<HTMLElement>, tab: TabInfo) {
    if (event.key === 'F2') begin(tab)
    else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onSelect(tab.id)
    }
  }

  return (
    <div className="tabstrip" role="tablist" aria-label="Open circuits">
      {tabs.map(tab => (
        <div key={tab.id} className={`tab${tab.id === active ? ' on' : ''}`}>
          {editing === tab.id ? (
            <input
              ref={input}
              className="tab-name"
              aria-label="Circuit name"
              value={draft}
              maxLength={MAX_NAME}
              onChange={e => setDraft(e.target.value)}
              onBlur={() => finish(true)}
              onKeyDown={e => {
                if (e.key === 'Enter') finish(true)
                else if (e.key === 'Escape') finish(false)
                e.stopPropagation()
              }}
            />
          ) : (
            <span
              role="tab"
              aria-selected={tab.id === active}
              tabIndex={tab.id === active ? 0 : -1}
              title="Double-click to rename"
              onClick={() => onSelect(tab.id)}
              onDoubleClick={() => begin(tab)}
              onKeyDown={e => keys(e, tab)}
            >
              {tab.name}
            </span>
          )}
          {tabs.length > 1 && (
            <button type="button" className="tab-close" aria-label={`Close ${tab.name}`} title="Close this circuit" onClick={() => onClose(tab.id)}>×</button>
          )}
        </div>
      ))}
      <button type="button" className="tab-new" aria-label="New circuit" title={tabs.length >= MAX_TABS ? `The limit is ${MAX_TABS} circuits` : 'New circuit'} disabled={tabs.length >= MAX_TABS} onClick={onNew}>+</button>
    </div>
  )
}
