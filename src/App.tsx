import { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { RulesLibrary } from './components/RulesLibrary';
import { ToolGrid } from './components/ToolGrid';
import { UnderConstructionModal } from './components/UnderConstructionModal';
import { RulesProvider } from './context/RulesContext';
import { ToastProvider } from './context/ToastContext';
import { TOOLS } from './tools';
import type { ComponentType, Theme } from './types';

function ActiveTool({ component: C }: { component: ComponentType }) {
  return <C />;
}

const getHashView = () => window.location.hash.replace(/^#/, '') || 'home';

function getSystemDark(): boolean {
  try { return window.matchMedia('(prefers-color-scheme: dark)').matches; }
  catch { return true; }
}

export default function App() {
  const [view, setView] = useState<string>(getHashView);
  const [stubModal, setStubModal] = useState<string | null>(null);
  const [rulesLibraryOpen, setRulesLibraryOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>(() =>
    (localStorage.getItem('sk-theme') as Theme) ?? 'system'
  );

  useEffect(() => {
    const applyDark = (t: Theme) => {
      const isDark = t === 'dark' || (t === 'system' && getSystemDark());
      document.documentElement.classList.toggle('dark', isDark);
    };
    applyDark(theme);
    localStorage.setItem('sk-theme', theme);

    if (theme !== 'system') return;
    try {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const handler = () => applyDark('system');
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    } catch { /* matchMedia not supported */ }
  }, [theme]);

  useEffect(() => {
    const handler = () => setView(getHashView());
    window.addEventListener('hashchange', handler);
    return () => window.removeEventListener('hashchange', handler);
  }, []);

  const activeTool  = TOOLS.find(t => t.id === view && !t.stub) ?? null;
  const navigateHome = () => { window.location.hash = ''; };
  const selectTool   = (id: string) => {
    const tool = TOOLS.find(t => t.id === id);
    if (!tool) return;
    if (tool.stub) { setStubModal(tool.name); return; }
    window.location.hash = id;
  };

  return (
    <RulesProvider>
      <ToastProvider>
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-white">
          <Header
            activeTool={activeTool}
            onNavigateHome={navigateHome}
            onSelectTool={selectTool}
            onOpenRulesLibrary={() => setRulesLibraryOpen(true)}
            theme={theme}
            onSetTheme={setTheme}
          />
          {activeTool
            ? <ActiveTool component={activeTool.component!} />
            : <ToolGrid tools={TOOLS} onSelectTool={selectTool} />
          }
          {stubModal && (
            <UnderConstructionModal name={stubModal} onClose={() => setStubModal(null)} />
          )}
          {rulesLibraryOpen && (
            <RulesLibrary onClose={() => setRulesLibraryOpen(false)} />
          )}
        </div>
      </ToastProvider>
    </RulesProvider>
  );
}
