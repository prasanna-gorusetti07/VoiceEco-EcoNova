import type {
  ComplaintCategory,
  ComplaintLanguage,
  ComplaintStatus,
} from '../types';

export interface LanguageCopy {
  code: ComplaintLanguage;
  label: string;
  nativeLabel: string;
  speechLocale: string;
  welcomeTitle: string;
  welcomeSubtitle: string;
  categoryLabel: string;
  voiceButtonStart: string;
  voiceButtonStop: string;
  voiceListeningHint: string;
  voiceFallbackHint: string;
  descriptionLabel: string;
  descriptionPlaceholder: string;
  locationLabel: string;
  locationPlaceholder: string;
  gpsButton: string;
  photoLabel: string;
  analyzeButton: string;
  submitButton: string;
}

export const LANGUAGE_COPY: Record<ComplaintLanguage, LanguageCopy> = {
  en: {
    code: 'en',
    label: 'English',
    nativeLabel: 'English',
    speechLocale: 'en-IN',
    welcomeTitle: 'Report a Civic Waste Issue',
    welcomeSubtitle:
      'Speak or type your complaint in Telugu, Hindi, or English and attach a photo for AI waste verification.',
    categoryLabel: 'Issue Category',
    voiceButtonStart: 'Start Voice Input',
    voiceButtonStop: 'Stop Listening',
    voiceListeningHint:
      'Listening in English — speak clearly about the waste issue and landmark.',
    voiceFallbackHint:
      'You can speak using your microphone or type directly in the description box below.',
    descriptionLabel: 'Complaint Description',
    descriptionPlaceholder:
      'Describe the waste issue (e.g., overflowing municipal bin near bus stop for 2 days)...',
    locationLabel: 'Street Address or Landmark',
    locationPlaceholder: 'e.g., Near Jubilee Hills Checkpost, Ward 95',
    gpsButton: 'Detect GPS',
    photoLabel: 'Photograph Evidence',
    analyzeButton: 'Analyze Photo with AI',
    submitButton: 'Submit Complaint',
  },
  te: {
    code: 'te',
    label: 'Telugu',
    nativeLabel: 'తెలుగు',
    speechLocale: 'te-IN',
    welcomeTitle: 'పారిశుద్ధ్య సమస్యను నివేదించండి',
    welcomeSubtitle:
      'తెలుగు, హిందీ లేదా ఇంగ్లీష్‌లో వాయిస్ లేదా టెక్స్ట్ ద్వారా ఫిర్యాదు చేసి ఫోటో జతచేయండి.',
    categoryLabel: 'సమస్య వర్గం',
    voiceButtonStart: 'వాయిస్ రికార్డింగ్ ప్రారంభించండి',
    voiceButtonStop: 'రికార్డింగ్ ఆపండి',
    voiceListeningHint:
      'తెలుగులో వింటోంది — సమస్య మరియు ప్రాంతం గురించి స్పష్టంగా మాట్లాడండి.',
    voiceFallbackHint:
      'మైక్రోఫోన్ అందుబాటులో లేకపోతే క్రింద బాక్స్‌లో టైప్ చేయవచ్చు.',
    descriptionLabel: 'సమస్య వివరణ',
    descriptionPlaceholder:
      'ఉదా: మెయిన్ రోడ్ దగ్గర చెత్త డబ్బా నిండిపోయింది, రెండు రోజులుగా శుభ్రం చేయలేదు...',
    locationLabel: 'ప్రాంతం / చిరునామా',
    locationPlaceholder: 'ఉదా: మాదాపూర్ మెయిన్ రోడ్, పిల్లర్ 1742 దగ్గర',
    gpsButton: 'GPS గుర్తించు',
    photoLabel: 'ఫోటో ఆధారం',
    analyzeButton: 'AI తో ఫోటో పరిశీలించు',
    submitButton: 'ఫిర్యాదు నమోదు చేయి',
  },
  hi: {
    code: 'hi',
    label: 'Hindi',
    nativeLabel: 'हिन्दी',
    speechLocale: 'hi-IN',
    welcomeTitle: 'स्वच्छता शिकायत दर्ज करें',
    welcomeSubtitle:
      'तेलुगु, हिंदी या अंग्रेज़ी में बोलकर या लिखकर शिकायत दर्ज करें और फोटो संलग्न करें।',
    categoryLabel: 'समस्या की श्रेणी',
    voiceButtonStart: 'आवाज़ से दर्ज करें',
    voiceButtonStop: 'रिकॉर्डिंग रोकें',
    voiceListeningHint:
      'हिंदी में सुन रहा है — कृपया कचरे की समस्या और स्थान स्पष्ट बताएं।',
    voiceFallbackHint:
      'माइक्रोफ़ोन उपलब्ध न होने पर आप नीचे बॉक्स में लिख भी सकते हैं।',
    descriptionLabel: 'शिकायत का विवरण',
    descriptionPlaceholder:
      'उदा: बस स्टॉप के पास कूड़ेदान ओवरफ्लो हो रहा है और प्लास्टिक कचरा फैला है...',
    locationLabel: 'स्थान / पता',
    locationPlaceholder: 'उदा: सेक्टर 4 बस स्टॉप के पास, वार्ड 95',
    gpsButton: 'GPS लोकेशन लें',
    photoLabel: 'फोटो प्रमाण',
    analyzeButton: 'AI से फोटो जांचें',
    submitButton: 'शिकायत सबमिट करें',
  },
};

export const CATEGORIES: Array<{
  value: ComplaintCategory;
  en: string;
  te: string;
  hi: string;
  hint: string;
}> = [
  {
    value: 'Illegal Dumping',
    en: 'Illegal Dumping',
    te: 'అక్రమ చెత్త వేయడం',
    hi: 'अवैध कचरा डंपिंग',
    hint: 'Roadside piles, vacant plots, canal banks',
  },
  {
    value: 'Overflowing Bins',
    en: 'Overflowing Bins',
    te: 'నిండిపోయిన డబ్బాలు',
    hi: 'ओवरफ्लो कूड़ेदान',
    hint: 'Full municipal bins spilling onto walkways',
  },
  {
    value: 'Plastic Waste',
    en: 'Plastic Waste',
    te: 'ప్లాస్టిక్ వ్యర్థాలు',
    hi: 'प्लास्टिक कचरा',
    hint: 'Bottles, carry bags, packaging & wrappers',
  },
  {
    value: 'Other',
    en: 'Other',
    te: 'ఇతర సమస్యలు',
    hi: 'अन्य',
    hint: 'Drainage blockage, organic debris, dead litter',
  },
];

export const STATUS_STEPS: ComplaintStatus[] = [
  'Submitted',
  'Assigned',
  'In Progress',
  'Resolved',
];

export function formatLanguageName(lang: ComplaintLanguage): string {
  if (lang === 'te') return 'తెలుగు (Telugu)';
  if (lang === 'hi') return 'हिन्दी (Hindi)';
  return 'English';
}

export function formatTimestamp(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}
