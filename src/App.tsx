import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import Playable from './game/Playable';
import { useGame } from './game/useGame';
import AgentDemo from './agents/AgentDemo';
import About from './components/About';

const tabs = [{ id: 'play', label: 'Play' }, { id: 'agents', label: 'Agent Demo' }, { id: 'about', label: 'About' }] as const;
type Tab = typeof tabs[number]['id'];

export default function App() {
  const [tab, setTab] = useState<Tab>('play');
  const game = useGame();
  const tabKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else return;
    event.preventDefault(); setTab(tabs[next].id); document.getElementById(`tab-${tabs[next].id}`)?.focus();
  };
  return <div className={`app-shell${tab === 'agents' ? ' app-shell-agents' : ''}`}><header className="site-header"><a className="brand" href="#play" onClick={() => setTab('play')} aria-label="Dungeon Search home"><span className="brand-mark" aria-hidden="true">⌘</span><span>DUNGEON SEARCH</span></a></header>
    <nav className="tabs" role="tablist" aria-label="Project sections">{tabs.map((item, i) => <button key={item.id} id={`tab-${item.id}`} role="tab" aria-selected={tab === item.id} aria-controls={`panel-${item.id}`} tabIndex={tab === item.id ? 0 : -1} onKeyDown={e => tabKey(e, i)} onClick={() => setTab(item.id)}>{item.label}</button>)}</nav>
    <main id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={tab === 'about' ? 0 : undefined}>
      {tab === 'play' && <Playable game={game} />}
      <div hidden={tab !== 'agents'}><AgentDemo active={tab === 'agents'} /></div>
      {tab === 'about' && <About />}
    </main></div>;
}
