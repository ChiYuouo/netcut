import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { HomeView } from './views/HomeView';
import { WorkspaceView } from './views/WorkspaceView';

export function App() {
  return (
    <TooltipProvider delayDuration={250}>
      <BrowserRouter>
        <Routes>
          <Route element={<HomeView />} path="/" />
          <Route element={<WorkspaceView />} path="/:noteId" />
          <Route element={<Navigate replace to="/" />} path="*" />
        </Routes>
        <Toaster position="bottom-center" />
      </BrowserRouter>
    </TooltipProvider>
  );
}
