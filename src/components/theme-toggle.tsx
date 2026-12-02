"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { Moon, Sun } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useI18n } from "@/context/i18n"

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const { t } = useI18n();

  return (
      <div className="grid grid-cols-2 gap-2">
          <Button variant={theme === 'light' ? 'default' : 'outline'} onClick={() => setTheme("light")}>
              <Sun className="h-4 w-4 mr-2" />
              {t('Light')}
          </Button>
          <Button variant={theme === 'dark' ? 'default' : 'outline'} onClick={() => setTheme("dark")}>
              <Moon className="h-4 w-4 mr-2" />
              {t('Dark')}
          </Button>
      </div>
  )
}
