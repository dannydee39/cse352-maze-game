import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import Playable from './game/Playable';
import { useGame } from './game/useGame';
import AgentDemo from './agents/AgentDemo';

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
      {tab === 'about' && <section className="about"><p className="eyebrow">03 / ABOUT THE PROJECT</p><h1>Every door is a decision.</h1><p className="intro">Dungeon Search explores navigation when the map is known, but the way through isn’t.</p><div className="about-grid"><article><span className="label">PLAY</span><h2>Explore it yourself</h2><p>Choose an 8 × 8 maze with one or two uncertain doors. Discover their status by approaching them and find your way to the exit. Reuse an episode seed to try the same conditions again.</p></article><article><span className="label">AGENT DEMO</span><h2>Compare the decisions</h2><p>Cautious, optimistic, probability-threshold, and expected-cost strategies face the same hidden doors. Compare their routes in one episode, then evaluate all four across door configurations and paired seeded runs.</p></article></div><p className="about-footnote">Exact expected steps describe this model. Planning time depends on your device; an optimal policy need not win every individual episode.</p></section>}
    </main></div>;
}
