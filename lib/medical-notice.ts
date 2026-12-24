/**
 * Wording rule for every medical warning the app shows: the app makes no
 * medical judgement, so it never says a food or exercise is forbidden — it asks
 * the user to confirm with their doctor or pharmacist. Symptom lines
 * ("胸痛が出たら中断") are the exception: they keep the instruction to stop.
 */

/** Shown on the food, workout and recommendation screens. */
export const MEDICAL_NOTICE_JA =
  '服薬・健康上の制限がある場合は、医師・薬剤師の指示に従ってください';
export const MEDICAL_NOTICE_EN =
  'If you take medication or have a health restriction, follow the instructions of your doctor or pharmacist';

/** Wording that states a medical judgement; must not appear in shown warnings. */
export const ASSERTIVE_WORDING =
  /禁忌|禁止|厳禁|避け|控え|べき|必須|危険|制限して|制限が必要|(食べ|飲ま|摂ら|とら)ないで|(食べ|飲ん)ては|しては(いけ|なり)ませ?ん|してはいけない/;
