import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { GlassToaster } from '@/components/liquid-glass/glass-toast';
import { HomeView } from './views/HomeView';
import { WorkspaceView } from './views/WorkspaceView';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<HomeView />} path="/" />
        <Route element={<WorkspaceView />} path="/:noteId" />
        <Route element={<Navigate replace to="/" />} path="*" />
      </Routes>
      <GlassToaster
        align="center"
        aria-label="通知"
        gather={false}
        labels={{ less: '收起', clear: '清空' }}
        side="bottom"
      />
    </BrowserRouter>
  );
}
