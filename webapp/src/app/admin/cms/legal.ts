export const LEGAL_SLUGS = ["privacy", "terms", "about"] as const;
export const legalLabel: Record<(typeof LEGAL_SLUGS)[number], string> = { privacy: "سياسة الخصوصية", terms: "شروط الاستخدام", about: "من نحن" };
