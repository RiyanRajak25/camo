import React, { useState, useEffect } from 'react';
import { Translation } from '@capacitor-mlkit/translation';

const addressMap: Record<string, { hi: string, gu: string }> = {
  'Rashtriya Raksha University': { hi: 'राष्ट्रीय रक्षा विश्वविद्यालय', gu: 'રાષ્ટ્રીય રક્ષા યુનિવર્સિટી' },
  'Lavad, Dahegam, Gandhinagar, Gujarat 382305': { hi: 'लवाड, दहेगाम, गांधीनगर, गुजरात 382305', gu: 'લવાડ, દહેગામ, ગાંધીનગર, ગુજરાત 382305' },
  'RRU(Gate-1)': { hi: 'आरआरयू (गेट-1)', gu: 'આરઆરયુ (ગेत-1)' },
  'Main Entrance, RRU Campus': { hi: 'मुख्य प्रवेश द्वार, आरआरयू कैंपस', gu: 'મુખ્ય પ્રવેશ દ્વાર, આરઆરયુ કેમ્પસ' },
  'RRU(Gate-2)': { hi: 'आरआरयू (गेट-2)', gu: 'આરઆરયુ (ગેટ-2)' },
  'Secondary Entrance, RRU Campus': { hi: 'द्वितीयक प्रवेश द्वार, आरआरयू कैंपस', gu: 'ગૌણ પ્રવેશ દ્વાર, આરઆરયુ કેમ્પસ' },
  'Dahegam Bus Stand': { hi: 'दहेगाम बस स्टैंड', gu: 'દહેગામ બસ સ્ટેન્ડ' },
  'Dahegam, Gandhinagar, Gujarat': { hi: 'दहेगाम, गांधीनगर, गुजरात', gu: 'દહેગામ, ગાંધીનગર, ગુજરાત' }
};

export const translateAddress = (englishText: string, lang: 'en' | 'hi' | 'gu') => {
  if (!englishText || lang === 'en') return englishText;

  if (addressMap[englishText]) {
    return addressMap[englishText][lang];
  }

  let translated = englishText;
  for (const [enStr, trans] of Object.entries(addressMap)) {
    if (translated.includes(enStr)) {
      translated = translated.replace(enStr, trans[lang]);
    }
  }

  return translated;
};

export const getTranslatedAddress = async (address: string, lang: 'en' | 'hi' | 'gu' = 'en') => {
  const staticTrans = translateAddress(address, lang);
  if (lang === 'en' || staticTrans !== address) {
    return staticTrans;
  }

  // On-device ML Kit translation
  try {
    const mlResult = await Translation.translate({
      text: address,
      sourceLanguage: 'en' as any,
      targetLanguage: (lang === 'hi' ? 'hi' : lang === 'gu' ? 'gu' : 'en') as any
    });
    if (mlResult && mlResult.text) {
      return mlResult.text;
    }
  } catch (e) {
    // Fails on web or if model not downloaded — static translation is the final fallback
  }

  return staticTrans;
};

interface DynamicAddressProps {
  address?: string;
  lat?: number;
  lng?: number;
  language: 'en' | 'hi' | 'gu';
}

export const DynamicAddress: React.FC<DynamicAddressProps> = ({ address, language }) => {
  const [translated, setTranslated] = useState(address || '');

  useEffect(() => {
    if (!address) return;
    let isActive = true;

    // Set static immediately to avoid flickering
    setTranslated(translateAddress(address, language));

    getTranslatedAddress(address, language).then(res => {
      if (isActive) setTranslated(res);
    });

    return () => { isActive = false; };
  }, [address, language]);

  return <>{translated}</>;
};
