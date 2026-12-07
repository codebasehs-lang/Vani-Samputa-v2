"use client"

import { Gauge, Moon, Settings, Volume2 } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { usePlayerStore } from "@/store/playerStore"
import { ThemeToggle } from "@/components/ThemeToggle"
import { PageHeader } from "@/components/PageHeader"

export default function SettingsPage() {
  const { speed, volume, setSpeed, setVolume } = usePlayerStore()

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <PageHeader
        icon={Settings}
        eyebrow="Make it yours"
        title="Settings"
        description="Choose the appearance and playback settings that work best for you."
        crumbs={[{ label: "Home", href: "/" }, { label: "Profile", href: "/profile" }, { label: "Settings" }]}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Appearance">
          <Row label="Theme" description="Switch between light and dark mode" Icon={Moon}>
            <ThemeToggle />
          </Row>
        </Section>

        <Section title="Playback">
          <Row label={`Default Speed · ${speed}×`} description="Choose your preferred playback speed" Icon={Gauge}>
            <input
              type="range" min={0.5} max={2} step={0.25}
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              aria-label="Default playback speed"
              className="w-28 accent-[var(--accent)] sm:w-32"
            />
          </Row>
          <Row label={`Volume · ${Math.round(volume * 100)}%`} description="Set the default player volume" Icon={Volume2}>
            <input
              type="range" min={0} max={1} step={0.05}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Default playback volume"
              className="w-28 accent-[var(--accent)] sm:w-32"
            />
          </Row>
        </Section>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="surface-panel overflow-hidden">
      <p className="border-b border-[var(--border)] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-widest text-[var(--accent)]">
        {title}
      </p>
      <div className="divide-y divide-[var(--border)]">{children}</div>
    </div>
  )
}

function Row({ label, description, Icon, children }: { label: string; description: string; Icon: LucideIcon; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-4 py-4">
      <span className="settings-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
        <Icon size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-[var(--foreground)]">{label}</span>
        <span className="mt-0.5 block text-xs text-[var(--muted)]">{description}</span>
      </span>
      {children}
    </div>
  )
}
