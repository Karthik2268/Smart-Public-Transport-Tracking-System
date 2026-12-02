"use client"

import Link from "next/link"
import { useCallback } from "react"
import { Home, Settings, Star, MessageSquare, Menu, Share2, Lightbulb, Mail } from "lucide-react"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Logo } from "./logo"
import { ThemeToggle } from "./theme-toggle"
import { LanguageSwitcher } from "./language-switcher"
import { Separator } from "./ui/separator"
import { useI18n } from "@/context/i18n"

const CONTACT_EMAIL = "karthik45256@gmail.com"

export function AppSidebar() {
  const { t } = useI18n()
  const shareApp = useCallback(async () => {
    const shareData = { title: "NavioBus", text: "Find bus routes and track bus information with NavioBus.", url: window.location.origin }
    try {
      if (navigator.share) await navigator.share(shareData)
      else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`)
        window.alert("NavioBus link copied. You can now share it.")
      } else window.prompt("Copy this link to share NavioBus:", shareData.url)
    } catch (error) {
      if ((error as DOMException)?.name !== "AbortError") window.prompt("Copy this link to share NavioBus:", shareData.url)
    }
  }, [])

  const navItems = [
    { href: "/", icon: Home, label: t("Home") },
    { href: `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("NavioBus rating and feedback")}&body=${encodeURIComponent("My rating for NavioBus (out of 5):\n\nFeedback:\n")}`, icon: Star, label: t("Rate Us") },
    { href: `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("NavioBus support request")}`, icon: MessageSquare, label: t("Support") },
    { href: "/messages", icon: Mail, label: t("Messages") },
    { href: `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("NavioBus feature suggestion")}&body=${encodeURIComponent("Feature suggestion:\n\nWhy would this help passengers?\n")}`, icon: Lightbulb, label: t("Suggest a feature") },
    { href: "share", icon: Share2, label: t("Share"), action: shareApp },
    { href: "/settings", icon: Settings, label: t("Settings") },
  ]

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button size="icon" variant="ghost" className="flex">
          <Menu className="h-6 w-6" />
          <span className="sr-only">{t("Toggle Menu")}</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="sm:max-w-xs flex flex-col">
        <SheetTitle className="sr-only">{t("Sidebar Menu")}</SheetTitle>
        <nav className="grid gap-6 text-lg font-medium">
          <Logo title={t("NavioBus")} />
          {navItems.map((item) => item.action ? (
            <button key={item.label} type="button" onClick={item.action} className="flex items-center gap-4 px-2.5 text-left text-muted-foreground hover:text-foreground">
              <item.icon className="h-5 w-5" />{item.label}
            </button>
          ) : (
            <Link key={item.label} href={item.href} className="flex items-center gap-4 px-2.5 text-muted-foreground hover:text-foreground">
              <item.icon className="h-5 w-5" />{item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-4">
          <Separator />
          <div className="px-2.5"><p className="text-sm font-medium text-muted-foreground mb-2">{t("Theme")}</p><ThemeToggle /></div>
          <div className="px-2.5"><p className="text-sm font-medium text-muted-foreground mb-2">{t("Language")}</p><LanguageSwitcher /></div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
