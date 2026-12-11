import type { SupportedLocale } from '../types/i18n';
import type { IncidentCategory, SyncStatus } from '../types/incident';
import type { PriorityLevel } from '../types/priority';

export interface TranslationBundle {
  appName: string;
  appSubtitle: string;
  onlineLabel: string;
  offlineLabel: string;
  simulatedOfflineLabel: string;
  simulateOfflineBtn: string;
  resumeOnlineBtn: string;
  syncNowBtn: string;
  pendingCountLabel: string;
  coordinatorModeLabel: string;
  languageLabel: string;
  commandTabLabel: string;
  meshTabLabel: string;
  sosTabLabel: string;
  mapTabLabel: string;
  controlRoomTabLabel: string;
  hamTabLabel: string;
  safetyTabLabel: string;
  reportTabLabel: string;
  queueTabLabel: string;
  timelineTabLabel: string;
  sosHeadline: string;
  sosSubheadline: string;
  sosButtonLabel: string;
  sosDirectHint: string;
  sosTriggeringLabel: string;
  sosCategoryLabel: string;
  sosPeopleLabel: string;
  sosDescriptionLabel: string;
  sosDescriptionPlaceholder: string;
  sosCaptureGpsBtn: string;
  sosLocationUnavailable: string;
  sosCancelBtn: string;
  sosCancelLocked: string;
  sosCancelledBadge: string;
  formHeadline: string;
  formTitleLabel: string;
  formTitlePlaceholder: string;
  formCategoryLabel: string;
  formDescriptionLabel: string;
  formDescriptionPlaceholder: string;
  formAffectedLabel: string;
  formAffectedUnknown: string;
  formLifeThreatening: string;
  formLocationLabel: string;
  formLocationNotePlaceholder: string;
  formManualLat: string;
  formManualLng: string;
  formSubmitBtn: string;
  queueHeadline: string;
  queueEmpty: string;
  originalMessageBadge: string;
  translatedUiNote: string;
  priorityReasonsLabel: string;
  priorityComputedLabel: string;
  overridePriorityBtn: string;
  timelineHeadline: string;
  timelineEmpty: string;
  categories: Record<IncidentCategory, string>;
  syncStatuses: Record<SyncStatus, string>;
  priorities: Record<PriorityLevel, string>;
}

const en: TranslationBundle = {
  appName: 'RescueSync',
  appSubtitle: 'Offline-First Disaster Response & Community Rescue Network',
  onlineLabel: 'Online',
  offlineLabel: 'Offline',
  simulatedOfflineLabel: 'Simulated Offline',
  simulateOfflineBtn: 'Simulate Offline',
  resumeOnlineBtn: 'Go Online',
  syncNowBtn: 'Sync Queue',
  pendingCountLabel: 'Queued',
  coordinatorModeLabel: 'Coordinator Mode',
  languageLabel: 'Language',
  commandTabLabel: 'Command Centre',
  meshTabLabel: 'RescueMesh Relay',
  sosTabLabel: 'Emergency SOS',
  mapTabLabel: 'Emergency Map',
  controlRoomTabLabel: 'Control Room & Teams',
  hamTabLabel: 'HAM Radio',
  safetyTabLabel: 'Survival Safety',
  reportTabLabel: 'Incident Report',
  queueTabLabel: 'Offline Queue & Triage',
  timelineTabLabel: 'Activity Timeline',
  sosHeadline: 'One-Tap Emergency SOS',
  sosSubheadline:
    'Stores immediately in local IndexedDB. Works with zero internet and syncs automatically when connectivity returns.',
  sosButtonLabel: 'SEND EMERGENCY SOS',
  sosDirectHint: 'Single tap saves SOS immediately offline; pre-transmission cancellation remains available.',
  sosTriggeringLabel: 'Saving SOS Offline...',
  sosCategoryLabel: 'Emergency Type',
  sosPeopleLabel: 'People Affected (optional)',
  sosDescriptionLabel: 'Quick Situation Note (optional)',
  sosDescriptionPlaceholder: 'Floor number, landmark, injuries, water level...',
  sosCaptureGpsBtn: 'Capture Device GPS',
  sosLocationUnavailable: 'Location unavailable (coordinates are never fabricated)',
  sosCancelBtn: 'Cancel SOS Before Transmission',
  sosCancelLocked: 'Transmission started/sent — cancellation locked',
  sosCancelledBadge: 'CANCELLED BEFORE TRANSMISSION',
  formHeadline: 'Submit Detailed Incident Report',
  formTitleLabel: 'Incident Summary',
  formTitlePlaceholder: 'e.g. Road blocked by landslide near Ward 4 bridge',
  formCategoryLabel: 'Category',
  formDescriptionLabel: 'Detailed Description',
  formDescriptionPlaceholder: 'Describe hazards, injuries, access routes, and immediate needs...',
  formAffectedLabel: 'Affected People',
  formAffectedUnknown: 'Unknown count',
  formLifeThreatening: 'Immediate life-threatening danger',
  formLocationLabel: 'Location Verification',
  formLocationNotePlaceholder: 'Landmark or street reference (optional)',
  formManualLat: 'Latitude',
  formManualLng: 'Longitude',
  formSubmitBtn: 'Save Incident Offline',
  queueHeadline: 'Local Incident Store & Priority Triage',
  queueEmpty: 'No incidents stored locally yet. Trigger an SOS or submit an incident report.',
  originalMessageBadge: 'Original Reporter Message (Untranslated)',
  translatedUiNote: 'UI labels translated; original report text & UTC timestamps preserved verbatim.',
  priorityReasonsLabel: 'Deterministic Priority Factors',
  priorityComputedLabel: 'Rule Score',
  overridePriorityBtn: 'Coordinator Override',
  timelineHeadline: 'Append-Only Incident Activity Timeline',
  timelineEmpty: 'No activity events recorded yet.',
  categories: {
    medical: 'Medical Emergency',
    fire: 'Fire / Explosion',
    flood: 'Flood / Rising Water',
    collapse: 'Building Collapse',
    trapped: 'Trapped Persons',
    utility: 'Power / Gas / Road Hazard',
    supply: 'Food / Water / Shelter Need',
    other: 'Other Emergency',
  },
  syncStatuses: {
    pending: 'Pending Offline',
    syncing: 'Syncing...',
    sent: 'Sent & Acknowledged',
    failed: 'Sync Failed (Will Retry)',
  },
  priorities: {
    HIGH: 'HIGH PRIORITY',
    MEDIUM: 'MEDIUM PRIORITY',
    LOW: 'LOW PRIORITY',
  },
};

const kn: TranslationBundle = {
  ...en,
  appSubtitle: 'ಆಫ್‌ಲೈನ್-ಮೊದಲ ವಿಪತ್ತು ಪ್ರತಿಕ್ರಿಯೆ ಮತ್ತು ಸಮುದಾಯ ರಕ್ಷಣಾ ಜಾಲ',
  onlineLabel: 'ಆನ್‌ಲೈನ್',
  offlineLabel: 'ಆಫ್‌ಲೈನ್',
  simulatedOfflineLabel: 'ಅನುಕರಿಸಿದ ಆಫ್‌ಲೈನ್',
  simulateOfflineBtn: 'ಆಫ್‌ಲೈನ್ ಅನುಕರಿಸಿ',
  resumeOnlineBtn: 'ಆನ್‌ಲೈನ್ ಆಗಿ',
  syncNowBtn: 'ಈಗ ಸಿಂಕ್ ಮಾಡಿ',
  pendingCountLabel: 'ಸರದಿಯಲ್ಲಿ',
  coordinatorModeLabel: 'ಸಂಯೋಜಕ ಮೋಡ್',
  languageLabel: 'ಭಾಷೆ',
  commandTabLabel: 'ಕಮಾಂಡ್ ಸೆಂಟರ್',
  meshTabLabel: 'ರೆಸ್ಕ್ಯೂಮೆಶ್ ರಿಲೇ',
  sosTabLabel: 'ತುರ್ತು SOS',
  mapTabLabel: 'ತುರ್ತು ನಕ್ಷೆ',
  controlRoomTabLabel: 'ನಿಯಂತ್ರಣ ಕೊಠಡಿ ಮತ್ತು ತಂಡಗಳು',
  hamTabLabel: 'ಹ್ಯಾಮ್ ರೇಡಿಯೋ',
  safetyTabLabel: 'ಜೀವ ರಕ್ಷಣಾ ಮಾರ್ಗದರ್ಶಿ',
  reportTabLabel: 'ಘಟನೆ ವರದಿ',
  queueTabLabel: 'ಆಫ್‌ಲೈನ್ ಸರದಿ ಮತ್ತು ಆದ್ಯತೆ',
  timelineTabLabel: 'ಚಟುವಟಿಕೆ ಟೈಮ್‌ಲೈನ್',
  sosHeadline: 'ಒಂದು-ಟ್ಯಾಪ್ ತುರ್ತು SOS',
  sosSubheadline: 'ಸ್ಥಳೀಯ IndexedDB ಯಲ್ಲಿ ತಕ್ಷಣ ಸಂಗ್ರಹವಾಗುತ್ತದೆ. ಇಂಟರ್ನೆಟ್ ಇಲ್ಲದಿದ್ದರೂ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ.',
  sosButtonLabel: 'ತುರ್ತು SOS ಕಳುಹಿಸಿ',
  sosTriggeringLabel: 'SOS ಉಳಿಸಲಾಗುತ್ತಿದೆ...',
  sosCategoryLabel: 'ತುರ್ತು ಪರಿಸ್ಥಿತಿ ಪ್ರಕಾರ',
  sosPeopleLabel: 'ತೊಂದರೆಗೀಡಾದವರು (ಐಚ್ಛಿಕ)',
  sosDescriptionLabel: 'ಪರಿಸ್ಥಿತಿ ವಿವರ (ಐಚ್ಛಿಕ)',
  sosCaptureGpsBtn: 'GPS ಸ್ಥಳ ಪಡೆಯಿರಿ',
  sosLocationUnavailable: 'ಸ್ಥಳ ಲಭ್ಯವಿಲ್ಲ (ನಕಲಿ ನಿರ್ದೇಶಾಂಕಗಳನ್ನು ಸೇರಿಸಲಾಗುವುದಿಲ್ಲ)',
  sosCancelBtn: 'ಪ್ರಸಾರಕ್ಕೂ ಮುನ್ನ SOS ರದ್ದುಗೊಳಿಸಿ',
  sosCancelLocked: 'ಪ್ರಸಾರ ಪ್ರಾರಂಭವಾಗಿದೆ/ಕಳುಹಿಸಲಾಗಿದೆ — ರದ್ದತಿ ಲಾಕ್ ಆಗಿದೆ',
  sosCancelledBadge: 'ಪ್ರಸಾರಕ್ಕೂ ಮುನ್ನ ರದ್ದುಗೊಂಡಿದೆ',
  formHeadline: 'ವಿವರವಾದ ಘಟನೆ ವರದಿ ಸಲ್ಲಿಸಿ',
  formTitleLabel: 'ಘಟನೆ ಸಾರಾಂಶ',
  formCategoryLabel: 'ವರ್ಗ',
  formDescriptionLabel: 'ವಿವರವಾದ ವಿವರಣೆ',
  formAffectedLabel: 'ಪೀಡಿತರ ಸಂಖ್ಯೆ',
  formAffectedUnknown: 'ಸಂಖ್ಯೆ ತಿಳಿದಿಲ್ಲ',
  formLifeThreatening: 'ತಕ್ಷಣದ ಪ್ರಾಣಾಪಾಯವಿದೆ',
  formLocationLabel: 'ಸ್ಥಳ ಪರಿಶೀಲನೆ',
  formSubmitBtn: 'ವರದಿಯನ್ನು ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿ ಉಳಿಸಿ',
  queueHeadline: 'ಸ್ಥಳೀಯ ಘಟನೆ ಸಂಗ್ರಹ ಮತ್ತು ಆದ್ಯತೆ',
  originalMessageBadge: 'ಮೂಲ ವರದಿಗಾರರ ಸಂದೇಶ (ಅನುವಾದಿಸಿಲ್ಲ)',
  translatedUiNote: 'UI ಲೇಬಲ್‌ಗಳು ಮಾತ್ರ ಅನುವಾದಗೊಂಡಿವೆ; ಮೂಲ ವರದಿ ಪಠ್ಯ ಮತ್ತು ಸಮಯ ಬದಲಾಗುವುದಿಲ್ಲ.',
  priorityReasonsLabel: 'ಆದ್ಯತೆ ನಿರ್ಧಾರಕ ಕಾರಣಗಳು',
  overridePriorityBtn: 'ಸಂಯೋಜಕ ಬದಲಾವಣೆ',
  timelineHeadline: 'ಚಟುವಟಿಕೆ ಇತಿಹಾಸ ಟೈಮ್‌ಲೈನ್',
  categories: {
    medical: 'ವೈದ್ಯಕೀಯ ತುರ್ತು',
    fire: 'ಬೆಂಕಿ / ಸ್ಫೋಟ',
    flood: 'ಪ್ರವಾಹ / ನೀರಿನ ಮಟ್ಟ ಏರಿಕೆ',
    collapse: 'ಕಟ್ಟಡ ಕುಸಿತ',
    trapped: 'ಸಿಲುಕಿಕೊಂಡ ವ್ಯಕ್ತಿಗಳು',
    utility: 'ವಿದ್ಯುತ್ / ಗ್ಯಾಸ್ / ರಸ್ತೆ ಅಪಾಯ',
    supply: 'ಆಹಾರ / ನೀರು / ಆಶ್ರಯ ಅಗತ್ಯ',
    other: 'ಇತರೆ ತುರ್ತು',
  },
  syncStatuses: {
    pending: 'ಆಫ್‌ಲೈನ್ ಬಾಕಿ',
    syncing: 'ಸಿಂಕ್ ಆಗುತ್ತಿದೆ...',
    sent: 'ಕಳುಹಿಸಲಾಗಿದೆ',
    failed: 'ಸಿಂಕ್ ವಿಫಲ (ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಲಾಗುತ್ತದೆ)',
  },
  priorities: {
    HIGH: 'ಹೆಚ್ಚಿನ ಆದ್ಯತೆ',
    MEDIUM: 'ಮಧ್ಯಮ ಆದ್ಯತೆ',
    LOW: 'ಕಡಿಮೆ ಆದ್ಯತೆ',
  },
};

const hi: TranslationBundle = {
  ...en,
  appSubtitle: 'ऑफ़लाइन-प्रथम आपदा प्रतिक्रिया और सामुदायिक बचाव नेटवर्क',
  onlineLabel: 'ऑनलाइन',
  offlineLabel: 'ऑफ़लाइन',
  simulatedOfflineLabel: 'सिमुलेटेड ऑफ़लाइन',
  simulateOfflineBtn: 'ऑफ़लाइन सिमुलेट करें',
  resumeOnlineBtn: 'ऑनलाइन जाएं',
  syncNowBtn: 'सिंक करें',
  pendingCountLabel: 'कतार में',
  coordinatorModeLabel: 'समन्वयक मोड',
  languageLabel: 'भाषा',
  commandTabLabel: 'कमांड सेंटर',
  meshTabLabel: 'रेस्क्यूमेश रिले',
  sosTabLabel: 'आपातकालीन SOS',
  mapTabLabel: 'आपातकालीन मानचित्र',
  controlRoomTabLabel: 'कंट्रोल रूम और टीमें',
  hamTabLabel: 'हॅम रेडियो (HAM)',
  safetyTabLabel: 'जीवन रक्षा सुरक्षा',
  reportTabLabel: 'घटना रिपोर्ट',
  queueTabLabel: 'ऑफ़लाइन कतार और प्राथमिकता',
  timelineTabLabel: 'गतिविधि समयरेखा',
  sosHeadline: 'वन-टैप आपातकालीन SOS',
  sosSubheadline: 'स्थानीय IndexedDB में तुरंत सहेजा जाता है। बिना इंटरनेट के भी काम करता है।',
  sosButtonLabel: 'आपातकालीन SOS भेजें',
  sosTriggeringLabel: 'SOS सहेजा जा रहा है...',
  sosCategoryLabel: 'आपातकाल प्रकार',
  sosPeopleLabel: 'प्रभावित लोग (वैकल्पिक)',
  sosDescriptionLabel: 'त्वरित स्थिति नोट (वैकल्पिक)',
  sosCaptureGpsBtn: 'डिवाइस GPS प्राप्त करें',
  sosLocationUnavailable: 'स्थान उपलब्ध नहीं (फ़र्ज़ी निर्देशांक नहीं बनाए जाते)',
  sosCancelBtn: 'प्रसारण से पहले SOS रद्द करें',
  sosCancelLocked: 'प्रसारण शुरू/पूर्ण — रद्दीकरण लॉक',
  sosCancelledBadge: 'प्रसारण से पहले रद्द',
  formHeadline: 'विस्तृत घटना रिपोर्ट दर्ज करें',
  formTitleLabel: 'घटना का सारांश',
  formCategoryLabel: 'श्रेणी',
  formDescriptionLabel: 'विस्तृत विवरण',
  formAffectedLabel: 'प्रभावित व्यक्ति',
  formAffectedUnknown: 'संख्या अज्ञात',
  formLifeThreatening: 'तत्काल जानलेवा खतरा',
  formLocationLabel: 'स्थान सत्यापन',
  formSubmitBtn: 'रिपोर्ट ऑफ़लाइन सहेजें',
  queueHeadline: 'स्थानीय घटना संग्रह और प्राथमिकता',
  originalMessageBadge: 'मूल रिपोर्टर संदेश (अपरिवर्तित)',
  translatedUiNote: 'केवल UI लेबल अनूदित हैं; मूल रिपोर्ट पाठ और समय अपरिवर्तित हैं।',
  priorityReasonsLabel: 'प्राथमिकता के कारण',
  overridePriorityBtn: 'समन्वयक ओवरराइड',
  timelineHeadline: 'अपेंड-ओनली गतिविधि समयरेखा',
  categories: {
    medical: 'चिकित्सा आपातकाल',
    fire: 'आग / विस्फोट',
    flood: 'बाढ़ / बढ़ता पानी',
    collapse: 'इमारत ढहना',
    trapped: 'फंसे हुए लोग',
    utility: 'बिजली / गैस / सड़क खतरा',
    supply: 'भोजन / पानी / आश्रय आवश्यकता',
    other: 'अन्य आपातकाल',
  },
  syncStatuses: {
    pending: 'ऑफ़लाइन लंबित',
    syncing: 'सिंक हो रहा है...',
    sent: 'भेजा गया और स्वीकृत',
    failed: 'सिंक विफल (पुनः प्रयास होगा)',
  },
  priorities: {
    HIGH: 'उच्च प्राथमिकता',
    MEDIUM: 'मध्यम प्राथमिकता',
    LOW: 'निम्न प्राथमिकता',
  },
};

const ta: TranslationBundle = {
  ...en,
  appSubtitle: 'ஆஃப்லைன்-முதல் பேரிடர் மீட்பு மற்றும் சமூக உதவி வலையமைப்பு',
  onlineLabel: 'ஆன்லைன்',
  offlineLabel: 'ஆஃப்லைன்',
  simulatedOfflineLabel: 'உருவகப்படுத்தப்பட்ட ஆஃப்லைன்',
  simulateOfflineBtn: 'ஆஃப்லைன் சோதனை',
  resumeOnlineBtn: 'ஆன்லைனுக்கு மாறு',
  syncNowBtn: 'இப்போது ஒத்திசை',
  pendingCountLabel: 'வரிசையில்',
  coordinatorModeLabel: 'ஒருங்கிணைப்பாளர் முறை',
  languageLabel: 'மொழி',
  commandTabLabel: 'கட்டளை மையம்',
  meshTabLabel: 'RescueMesh ரிலே',
  sosTabLabel: 'அவசர SOS',
  mapTabLabel: 'அவசர வரைபடம்',
  controlRoomTabLabel: 'கட்டுப்பாட்டு அறை & குழுக்கள்',
  hamTabLabel: 'HAM ரேடியோ',
  safetyTabLabel: 'உயிர் காக்கும் பாதுகாப்பு',
  reportTabLabel: 'சம்பவ அறிக்கை',
  queueTabLabel: 'ஆஃப்லைன் வரிசை & முன்னுரிமை',
  timelineTabLabel: 'செயல்பாட்டு காலவரிசை',
  sosHeadline: 'ஒரே-தட்டு அவசர SOS',
  sosButtonLabel: 'அவசர SOS அனுப்பு',
  sosCategoryLabel: 'அவசர வகை',
  sosPeopleLabel: 'பாதிக்கப்பட்டவர்கள் (விருப்பம்)',
  sosCaptureGpsBtn: 'GPS இருப்பிடம் பெறு',
  sosCancelBtn: 'அனுப்பும் முன் SOS ரத்து செய்',
  sosCancelLocked: 'பரிமாற்றம் தொடங்கியது/அனுப்பப்பட்டது — ரத்து பூட்டப்பட்டது',
  sosCancelledBadge: 'அனுப்பும் முன் ரத்து செய்யப்பட்டது',
  formHeadline: 'விரிவான சம்பவ அறிக்கை சமர்ப்பிக்கவும்',
  formSubmitBtn: 'அறிக்கையை ஆஃப்லைனில் சேமி',
  originalMessageBadge: 'அசல் செய்தி (மொழிபெயர்க்கப்படாதது)',
  priorityReasonsLabel: 'முன்னுரிமை காரணங்கள்',
  overridePriorityBtn: 'ஒருங்கிணைப்பாளர் மாற்றம்',
  categories: {
    medical: 'மருத்துவ அவசரம்',
    fire: 'தீ / வெடிப்பு',
    flood: 'வெள்ளம் / நீர் உயர்வு',
    collapse: 'கட்டிட இடிபாடு',
    trapped: 'சிக்கிய நபர்கள்',
    utility: 'மின்சாரம் / எரிவாயு / சாலை ஆபத்து',
    supply: 'உணவு / நீர் / தங்குமிட தேவை',
    other: 'பிற அவசரம்',
  },
  syncStatuses: {
    pending: 'ஆஃப்லைன் நிலுவை',
    syncing: 'ஒத்திசைக்கிறது...',
    sent: 'அனுப்பப்பட்டது',
    failed: 'ஒத்திசைவு தோல்வி',
  },
  priorities: {
    HIGH: 'உயர் முன்னுரிமை',
    MEDIUM: 'நடுத்தர முன்னுரிமை',
    LOW: 'குறைந்த முன்னுரிமை',
  },
};

const te: TranslationBundle = {
  ...en,
  appSubtitle: 'ఆఫ్‌లైన్-ఫస్ట్ విపత్తు స్పందన మరియు కమ్యూనిటీ రక్షణ నెట్‌వర్క్',
  onlineLabel: 'ఆన్‌లైన్',
  offlineLabel: 'ఆఫ్‌లైన్',
  simulatedOfflineLabel: 'సిమ్యులేటెడ్ ఆఫ్‌లైన్',
  simulateOfflineBtn: 'ఆఫ్‌లైన్ పరీక్ష',
  resumeOnlineBtn: 'ఆన్‌లైన్‌కు వెళ్ళండి',
  syncNowBtn: 'ఇప్పుడు సింక్ చేయండి',
  pendingCountLabel: 'క్యూలో',
  coordinatorModeLabel: 'సమన్వయకర్త మోడ్',
  languageLabel: 'భాష',
  commandTabLabel: 'కమాండ్ సెంటర్',
  meshTabLabel: 'RescueMesh రిలే',
  sosTabLabel: 'అత్యవసర SOS',
  mapTabLabel: 'అత్యవసర మ్యాప్',
  controlRoomTabLabel: 'కంట్రోల్ రూమ్ & బృందాలు',
  hamTabLabel: 'HAM రేడియో',
  safetyTabLabel: 'ప్రాణ రక్షణ జాగ్రత్తలు',
  reportTabLabel: 'ఘటన నివేదిక',
  queueTabLabel: 'ఆఫ్‌లైన్ క్యూ & ప్రాధాన్యత',
  timelineTabLabel: 'కార్యకలాప కాలక్రమం',
  sosHeadline: 'ఒక-ట్యాప్ అత్యవసర SOS',
  sosButtonLabel: 'అత్యవసర SOS పంపండి',
  sosCategoryLabel: 'అత్యవసర రకం',
  sosCaptureGpsBtn: 'GPS స్థానం పొందండి',
  sosCancelBtn: 'ప్రసారం ముందు SOS రద్దు చేయండి',
  sosCancelLocked: 'ప్రసారం ప్రారంభమైంది/పంపబడింది — రద్దు లాక్ చేయబడింది',
  sosCancelledBadge: 'ప్రసారం ముందు రద్దు చేయబడింది',
  formHeadline: 'వివరణాత్మక ఘటన నివేదిక సమర్పించండి',
  formSubmitBtn: 'నివేదికను ఆఫ్‌లైన్‌లో సేవ్ చేయండి',
  originalMessageBadge: 'అసలు నివేదిక సందేశం (అనువదించబడలేదు)',
  priorityReasonsLabel: 'ప్రాధాన్యత కారణాలు',
  overridePriorityBtn: 'సమన్వయకర్త మార్పు',
  categories: {
    medical: 'వైద్య అత్యవసరం',
    fire: 'అగ్ని / పేలుడు',
    flood: 'వరద / నీటి మట్టం పెరుగుదల',
    collapse: 'భవనం కూలిపోవడం',
    trapped: 'చిక్కుకున్న వ్యక్తులు',
    utility: 'విద్యుత్ / గ్యాస్ / రహదారి ప్రమాదం',
    supply: 'ఆహారం / నీరు / ఆశ్రయం అవసరం',
    other: 'ఇతర అత్యవసరం',
  },
  syncStatuses: {
    pending: 'ఆఫ్‌లైన్ పెండింగ్',
    syncing: 'సింక్ అవుతోంది...',
    sent: 'పంపబడింది',
    failed: 'సింక్ విఫలమైంది',
  },
  priorities: {
    HIGH: 'అధిక ప్రాధాన్యత',
    MEDIUM: 'మధ్యస్థ ప్రాధాన్యత',
    LOW: 'తక్కువ ప్రాధాన్యత',
  },
};

const ml: TranslationBundle = {
  ...en,
  appSubtitle: 'ഓഫ്‌ലൈൻ-ആദ്യ ദുരന്ത നിവാരണവും കമ്മ്യൂണിറ്റി രക്ഷാപ്രവർത്തന ശൃംഖലയും',
  onlineLabel: 'ഓൺലൈൻ',
  offlineLabel: 'ഓഫ്‌ലൈൻ',
  simulatedOfflineLabel: 'സിമുലേറ്റഡ് ഓഫ്‌ലൈൻ',
  simulateOfflineBtn: 'ഓഫ്‌ലൈൻ പരീക്ഷണം',
  resumeOnlineBtn: 'ഓൺലൈൻ ആകുക',
  syncNowBtn: 'ഇപ്പോൾ സിങ്ക് ചെയ്യുക',
  pendingCountLabel: 'ക്യൂവിൽ',
  coordinatorModeLabel: 'കോഓർഡിനേറ്റർ മോഡ്',
  languageLabel: 'ഭാഷ',
  commandTabLabel: 'കമാൻഡ് സെന്റർ',
  meshTabLabel: 'RescueMesh റിലേ',
  sosTabLabel: 'അടിയന്തര SOS',
  mapTabLabel: 'അടിയന്തര മാപ്പ്',
  controlRoomTabLabel: 'കൺട്രോൾ റൂം & ടീമുകൾ',
  hamTabLabel: 'HAM റേഡിയോ',
  safetyTabLabel: 'ജീവൻരക്ഷാ സുരക്ഷ',
  reportTabLabel: 'സംഭവ റിപ്പോർട്ട്',
  queueTabLabel: 'ഓഫ്‌ലൈൻ ക്യൂ & മുൻഗണന',
  timelineTabLabel: 'പ്രവർത്തന ടൈംലൈൻ',
  sosHeadline: 'ഒറ്റ-ടാപ്പ് അടിയന്തര SOS',
  sosButtonLabel: 'അടിയന്തര SOS അയക്കുക',
  sosCategoryLabel: 'അടിയന്തര വിഭാഗം',
  sosCaptureGpsBtn: 'GPS സ്ഥാനം എടുക്കുക',
  sosCancelBtn: 'പ്രക്ഷേപണത്തിന് മുമ്പ് SOS റദ്ദാക്കുക',
  sosCancelLocked: 'കൈമാറ്റം തുടങ്ങി/അയച്ചു — റദ്ദാക്കൽ ലോക്ക് ചെയ്തു',
  sosCancelledBadge: 'പ്രക്ഷേപണത്തിന് മുമ്പ് റദ്ദാക്കി',
  formHeadline: 'വിശദമായ സംഭവ റിപ്പോർട്ട് സമർപ്പിക്കുക',
  formSubmitBtn: 'റിപ്പോർട്ട് ഓഫ്‌ലൈനായി സേവ് ചെയ്യുക',
  originalMessageBadge: 'യഥാർത്ഥ സന്ദേശം (വിവർത്തനം ചെയ്യാത്തത്)',
  priorityReasonsLabel: 'മുൻഗണന കാരണങ്ങൾ',
  overridePriorityBtn: 'കോഓർഡിനേറ്റർ മാറ്റം',
  categories: {
    medical: 'വൈദ്യ അടിയന്തരാവസ്ഥ',
    fire: 'തീപിടുത്തം / സ്ഫോടനം',
    flood: 'വെള്ളപ്പൊക്കം',
    collapse: 'കെട്ടിടം തകർച്ച',
    trapped: 'കുടുങ്ങിയ ആളുകൾ',
    utility: 'വൈദ്യുതി / ഗ്യാസ് / റോഡ് അപകടം',
    supply: 'ഭക്ഷണം / വെള്ളം / അഭയം ആവശ്യം',
    other: 'മറ്റ് അടിയന്തരാവസ്ഥ',
  },
  syncStatuses: {
    pending: 'ഓഫ്‌ലൈൻ കാത്തിരിപ്പ്',
    syncing: 'സിങ്ക് ചെയ്യുന്നു...',
    sent: 'അയച്ചു',
    failed: 'സിങ്ക് പരാജയപ്പെട്ടു',
  },
  priorities: {
    HIGH: 'ഉയർന്ന മുൻഗണന',
    MEDIUM: 'ഇടത്തരം മുൻഗണന',
    LOW: 'കുറഞ്ഞ മുൻഗണന',
  },
};

export const TRANSLATIONS: Record<SupportedLocale, TranslationBundle> = {
  en,
  kn,
  hi,
  ta,
  te,
  ml,
};
