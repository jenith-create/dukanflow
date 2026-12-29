// src/lib/i18n.ts
export type Lang = 'en' | 'hi' | 'kn';

export const LABELS: Record<Lang, Record<string, string>> = {
  en: {
    billing: 'Billing',
    orders: 'Orders',
    alerts: 'Alerts',
    tasks: 'Tasks',
    chat: 'Chat',
    closing: 'Closing',
    reports: 'Reports',
    udhaar: 'Udhaar',
    logout: 'Logout',
  },
  hi: {
    billing: 'बिलिंग',
    orders: 'ऑर्डर',
    alerts: 'अलर्ट',
    tasks: 'काम',
    chat: 'चैट',
    closing: 'क्लोज़िंग',
    reports: 'रिपोर्ट',
    udhaar: 'उधार',
    logout: 'लॉगआउट',
  },
  kn: {
    billing: 'ಬಿಲ್ಲಿಂಗ್',
    orders: 'ಆರ್ಡರ್',
    alerts: 'ಅಲರ್ಟ್',
    tasks: 'ಕೆಲಸಗಳು',
    chat: 'ಚಾಟ್',
    closing: 'ಕ್ಲೋಸಿಂಗ್',
    reports: 'ವರದಿಗಳು',
    udhaar: 'ಉದ್ರಿ',
    logout: 'ಲಾಗೌಟ್',
  },
};