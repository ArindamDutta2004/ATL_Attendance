import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider } from './contexts/ToastContext';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Attendance } from './pages/Attendance';
import { Calendar } from './pages/Calendar';
import { ClassRecords } from './pages/ClassRecords';
import { PhotoGallery } from './pages/PhotoGallery';
import { Progress } from './pages/Progress';
import { AIAssistant } from './pages/AIAssistant';
import { Settings } from './pages/Settings';

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/attendance" element={<Attendance />} />
                  <Route path="/calendar" element={<Calendar />} />
                  <Route path="/records" element={<ClassRecords />} />
                  <Route path="/gallery" element={<PhotoGallery />} />
                  <Route path="/progress" element={<Progress />} />
                  <Route path="/ai" element={<AIAssistant />} />
                  <Route path="/settings" element={<Settings />} />
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
