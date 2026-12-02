"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useI18n } from "@/context/i18n"
import { languages } from "@/lib/translations";

export function LanguageSwitcher() {
  const { language, setLanguage, t } = useI18n();

  return (
    <Select value={language} onValueChange={(value) => setLanguage(value as any)}>
      <SelectTrigger className="w-full">
        <SelectValue placeholder={t('Language')} />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(languages).map(([langCode, lang]) => (
          <SelectItem key={langCode} value={langCode}>
            {lang.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
