import { useState, useEffect } from 'react';
import { Download, X, Smartphone } from 'lucide-react';
import { usePWA } from '../hooks/usePWA';

export function PWAInstallBanner() {
  const { installPrompt, isStandalone, promptInstall } = usePWA();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Show banner only if prompt is available and not already standalone
    // and if the user hasn't dismissed it in this session
    const dismissed = sessionStorage.getItem('pwa-prompt-dismissed');
    if (installPrompt && !isStandalone && !dismissed) {
      const timer = setTimeout(() => setIsVisible(true), 3000); // Show after 3 seconds
      return () => clearTimeout(timer);
    }
  }, [installPrompt, isStandalone]);

  const handleDismiss = () => {
    setIsVisible(false);
    sessionStorage.setItem('pwa-prompt-dismissed', 'true');
  };

  const handleInstall = async () => {
    await promptInstall();
    setIsVisible(false);
  };

  if (!isVisible) return null;

  return (
    <div className="fixed top-4 left-4 right-4 z-[100] animate-in fade-in slide-in-from-top-4 duration-500">
      <div className="bg-white rounded-2xl shadow-2xl border border-rose-100 p-4 flex items-center gap-4">
        <div className="w-12 h-12 bg-pink-100 rounded-xl flex items-center justify-center text-pink-500 shrink-0">
          <Smartphone className="w-6 h-6" />
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-bold text-rose-950">Installer LAEI</h3>
          <p className="text-xs text-rose-600">Ajoutez l'application à votre écran d'accueil pour une meilleure expérience.</p>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={handleInstall}
            className="bg-pink-500 text-white text-xs font-bold py-2 px-4 rounded-xl shadow-sm hover:bg-pink-600 transition-colors flex items-center gap-2"
          >
            <Download className="w-3.5 h-3.5" />
            Installer
          </button>
          <button 
            onClick={handleDismiss}
            className="p-2 text-rose-300 hover:text-rose-500 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
