import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Phone, ChevronDown, Loader2, ShieldCheck, Lock } from 'lucide-react';
import { COUNTRY_CODES } from '../constants/countries';

export function ForcePhone() {
  const { updateProfile, profile } = useAuth();
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('+33');
  const [isUpdating, setIsUpdating] = useState(false);

  const handleSave = async () => {
    if (phone.trim().length < 8) return;

    try {
      setIsUpdating(true);
      await updateProfile({
        phone: `${countryCode}${phone.trim()}`
      });
      navigate('/', { replace: true });
    } catch (error) {
      console.error('Error saving phone:', error);
      alert('Une erreur est survenue lors de l\'enregistrement.');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] bg-rose-950/60 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300">
        <div className="bg-gradient-to-tr from-pink-500 to-rose-400 p-8 text-center text-white">
          <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4 backdrop-blur-sm">
            <Phone className="w-10 h-10" />
          </div>
          <h1 className="text-2xl font-bold mb-2">Sécurité du compte</h1>
          <p className="text-pink-50 text-sm">
            Pour continuer à utiliser l'application, vous devez associer un numéro de téléphone à votre compte.
          </p>
        </div>

        <div className="p-8 space-y-6">
          <div className="bg-blue-50 border border-blue-100 p-4 rounded-2xl flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
            <p className="text-xs text-blue-700 leading-relaxed">
              Votre numéro est utilisé uniquement pour la sécurité et ne sera jamais partagé sans votre consentement.
            </p>
          </div>

          <div>
            <label className="block text-sm font-bold text-rose-900 mb-3">Numéro de téléphone</label>
            <div className="flex gap-2">
              <div className="relative w-32">
                <select
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="w-full bg-rose-50 border-none rounded-2xl py-4 pl-4 pr-8 text-rose-900 appearance-none focus:ring-2 focus:ring-pink-200 outline-none text-lg"
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={`${c.name}-${c.code}`} value={c.code}>
                      {c.flag} {c.code}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-rose-400 pointer-events-none" />
              </div>
              <input 
                type="tel" 
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                placeholder="06 12 34 56 78"
                className="flex-1 bg-rose-50 border-none rounded-2xl py-4 px-4 text-rose-900 placeholder:text-rose-300 focus:ring-2 focus:ring-pink-200 outline-none text-lg"
                autoFocus
              />
            </div>
          </div>

          <div className="flex items-center gap-2 text-rose-400 text-[10px] justify-center">
            <Lock className="w-3 h-3" />
            <span>Connexion sécurisée SSL</span>
          </div>

          <button
            onClick={handleSave}
            disabled={phone.trim().length < 8 || isUpdating}
            className="w-full bg-pink-600 text-white font-bold py-4 px-6 rounded-2xl shadow-lg shadow-pink-200 hover:bg-pink-700 transition-all active:scale-95 disabled:opacity-50 disabled:bg-rose-300 flex items-center justify-center gap-2"
          >
            {isUpdating ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Validation...
              </>
            ) : (
              'Confirmer et continuer'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
