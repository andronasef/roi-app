# Phase 6: Memorization, Daily Loop & Widgets - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-11-26
**Phase:** 6-Memorization, Daily Loop & Widgets
**Areas discussed:** حفظ الآيات (via daily reference), تذكيرات الأدوات وإعداداتها, ودجات الشاشة الرئيسية والخصوصية

---

## حفظ الآيات (Memorization)

**User's choice:** Delegate all **حفظ الآيات** design/UX decisions to `/Users/andrew/Documents/Work/Dev/Projects/Personalss/daily/lib/features/memorize/`.
**Notes:** User stated: "كل حاجة تخص حفظ الايات خدها من /Users/andrew/Documents/Work/Dev/Projects/Personalss/daily".

---

## تذكيرات الأدوات وإعداداتها (Per-Tool Reminders & Settings)

### Question 1: Opt-in default state
| Option | Description | Selected |
|--------|-------------|----------|
| كلهم مقفولين افتراضياً (Opt-in) | زي دفتر الشكر، المستخدم يفعل كل تذكير بنفسه وإذن الإشعارات يتطلب لحظة التفعيل | |
| مقفولين افتراضياً مع اقتراح هادي | مقفولين افتراضياً، بس نقترح تفعيلهم في بطاقة هادئة جوا كل أداة أول مرة يفتحها | ✓ |

### Question 2: Default times when enabled
| Option | Description | Selected |
|--------|-------------|----------|
| صباحي | حفظ الآيات ٩ ص، تشفع ٨ ص، آية الأسبوع السبت ٩ ص | |
| موحد صباحي | كله ٨ ص، وآية الأسبوع السبت ٨ ص | |
| مسائي | حفظ الآيات ٧ م، تشفع ٨ م، آية الأسبوع السبت ٩ ص | ✓ |

**Notes:** User reminded that **ليا أنا** also has daily and monthly verses in addition to the weekly verse.

### Question 3: ليا أنا verse reminders
| Option | Description | Selected |
|--------|-------------|----------|
| آية الأسبوع فقط + تذكير اختياري لآية اليوم | | |
| آية الأسبوع فقط (SET-02 / SET-03) | | |
| آية الأسبوع (السبت) + آية اليوم (يومياً) + آية الشهر (أول الشهر) | كلهم اختياريين في إعدادات ليا أنا | ✓ |

**User's choice:** All reminders optional; on first visit, inform the user that notifications exist so they can enable and choose what they want.

---

## ودجات الشاشة الرئيسية والخصوصية (Home-Screen Widgets & Privacy)

### Question 1: Widget content & behavior
| Option | Description | Selected |
|--------|-------------|----------|
| وضع افتراضي آمن بالأرقام + Opt-in للتفاصيل | | |
| أرقام فقط في الافتراضي | | |

**User's choice:** Custom response defining all 4 widgets:
- **ليا أنا:** Single widget cycling daily/weekly/monthly verse on tap; small open-in-app icon in header row.
- **حفظ الآيات:** Separate widget cycling randomly through memorization verses on tap; small open-in-app icon in header row.
- **تشفع:** List of up to 5 random prayers with people names; small open-in-app icon in header row.
- **دفتر الشكر:** Ro'i's own design.
- Visuals: Ro'i's own warm-paper design (not `daily`'s blue), responsive to widget resizing.

### Question 2: Privacy-hide toggle (`WDG-05`)
**User's choice:** Do NOT include a privacy-hide mode or opt-in toggle in v1 — widgets exist to show the user's real content directly; defer privacy-hide to a future update if users ever ask for it.

---

## Claude's Discretion
- Drizzle schema additions on `mem_verses` (e.g., audio URI/duration, snapshot fields) and migration fixture updates.
- `expo-audio` low-bitrate AAC preset and max recording length cap.
- `expo-notifications` identifier scheme and monthly scheduling within iOS's 64-notification limit.
- Responsive layout details for the **دفتر الشكر** widget and iOS/Android widget sizes.

## Deferred Ideas
- **Widget privacy-hide mode (`WDG-05`):** Deferred to a future update if requested by users.
