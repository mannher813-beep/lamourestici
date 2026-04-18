export interface CountryCode {
  name: string;
  code: string;
  flag: string;
}

export const COUNTRY_CODES: CountryCode[] = [
  // Afrique de l'Ouest
  { name: 'Bénin', code: '+229', flag: '🇧🇯' },
  { name: 'Burkina Faso', code: '+226', flag: '🇧🇫' },
  { name: 'Cap-Vert', code: '+238', flag: '🇨🇻' },
  { name: 'Côte d\'Ivoire', code: '+225', flag: '🇨🇮' },
  { name: 'Gambie', code: '+220', flag: '🇬🇲' },
  { name: 'Ghana', code: '+233', flag: '🇬🇭' },
  { name: 'Guinée', code: '+224', flag: '🇬🇳' },
  { name: 'Guinée-Bissau', code: '+245', flag: '🇬🇼' },
  { name: 'Libéria', code: '+231', flag: '🇱🇷' },
  { name: 'Mali', code: '+223', flag: '🇲🇱' },
  { name: 'Mauritanie', code: '+222', flag: '🇲🇷' },
  { name: 'Niger', code: '+227', flag: '🇳🇪' },
  { name: 'Nigéria', code: '+234', flag: '🇳🇬' },
  { name: 'Sénégal', code: '+221', flag: '🇸🇳' },
  { name: 'Sierra Leone', code: '+232', flag: '🇸🇱' },
  { name: 'Togo', code: '+228', flag: '🇹🇬' },

  // Afrique Centrale
  { name: 'Angola', code: '+244', flag: '🇦🇴' },
  { name: 'Cameroun', code: '+237', flag: '🇨🇲' },
  { name: 'République Centrafricaine', code: '+236', flag: '🇨🇫' },
  { name: 'Tchad', code: '+235', flag: '🇹🇩' },
  { name: 'Congo-Brazzaville', code: '+242', flag: '🇨🇬' },
  { name: 'Congo-Kinshasa (RDC)', code: '+243', flag: '🇨🇩' },
  { name: 'Guinée Équatoriale', code: '+240', flag: '🇬🇶' },
  { name: 'Gabon', code: '+241', flag: '🇬🇦' },
  { name: 'Sao Tomé-et-Principe', code: '+239', flag: '🇸🇹' },

  // Autres Afrique
  { name: 'Algérie', code: '+213', flag: '🇩🇿' },
  { name: 'Égypte', code: '+20', flag: '🇪🇬' },
  { name: 'Maroc', code: '+212', flag: '🇲🇦' },
  { name: 'Tunisie', code: '+216', flag: '🇹🇳' },
  { name: 'Afrique du Sud', code: '+27', flag: '🇿🇦' },
  { name: 'Madagascar', code: '+261', flag: '🇲🇬' },
  { name: 'Maurice', code: '+230', flag: '🇲🇺' },
  { name: 'Rwanda', code: '+250', flag: '🇷🇼' },
  { name: 'Burundi', code: '+257', flag: '🇧🇮' },
  { name: 'Djibouti', code: '+253', flag: '🇩🇯' },
  { name: 'Comores', code: '+269', flag: '🇰🇲' },

  // Europe
  { name: 'France', code: '+33', flag: '🇫🇷' },
  { name: 'Belgique', code: '+32', flag: '🇧🇪' },
  { name: 'Suisse', code: '+41', flag: '🇨🇭' },
  { name: 'Luxembourg', code: '+352', flag: '🇱🇺' },
  { name: 'Monaco', code: '+377', flag: '🇲🇨' },
  { name: 'Allemagne', code: '+49', flag: '🇩🇪' },
  { name: 'Royaume-Uni', code: '+44', flag: '🇬🇧' },
  { name: 'Espagne', code: '+34', flag: '🇪🇸' },
  { name: 'Italie', code: '+39', flag: '🇮🇹' },
  { name: 'Portugal', code: '+351', flag: '🇵🇹' },
  { name: 'Pays-Bas', code: '+31', flag: '🇳🇱' },

  // Amérique
  { name: 'Canada', code: '+1', flag: '🇨🇦' },
  { name: 'États-Unis', code: '+1', flag: '🇺🇸' },
  { name: 'Haïti', code: '+509', flag: '🇭🇹' },
  { name: 'Brésil', code: '+55', flag: '🇧🇷' },
  { name: 'Mexique', code: '+52', flag: '🇲🇽' },
  { name: 'Argentine', code: '+54', flag: '🇦🇷' },
  { name: 'Colombie', code: '+57', flag: '🇨🇴' },

  // Asie & Océanie
  { name: 'Chine', code: '+86', flag: '🇨🇳' },
  { name: 'Japon', code: '+81', flag: '🇯🇵' },
  { name: 'Inde', code: '+91', flag: '🇮🇳' },
  { name: 'Australie', code: '+61', flag: '🇦🇺' },
  { name: 'Émirats Arabes Unis', code: '+971', flag: '🇦🇪' },
  { name: 'Arabie Saoudite', code: '+966', flag: '🇸🇦' },
  { name: 'Israël', code: '+972', flag: '🇮🇱' },
  { name: 'Turquie', code: '+90', flag: '🇹🇷' },
].sort((a, b) => a.name.localeCompare(b.name));
