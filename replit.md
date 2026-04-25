# Life OS

Life OS is a Portuguese-language personal life management Next.js 16 + React 19 + Tailwind v4 app with a soft pastel design and 5 themes (light/dark variants).

## Architecture

- **Framework**: Next.js 16.2.4 (App Router, Turbopack), React 19
- **Styling**: Tailwind v4 with `@theme inline` design tokens in `app/globals.css`
- **UI primitives**: shadcn-style in `components/ui/*`, plus custom `GlassCard` glassmorphism components
- **Icons**: lucide-react
- **Drag & drop**: @dnd-kit
- **State / persistence**: Dual-layer — React Context + `localStorage` (optimistic, instant) + **Replit PostgreSQL** (persistent, cross-device). DB synced via Next.js API Routes with debounced writes.
- **Real-time**: Server-Sent Events (SSE) via `/api/sync` — polls `sync_events` table every 3s, pushes diffs to all open tabs.
- **Intelligence**: `/api/suggestions` generates context-aware suggestions from DB patterns (time of day, habit completion, urgent tasks, active reading).
- **AI (Gemini)**: Real AI via Replit AI Integrations (no API key needed; billed to Replit credits). Server client at `lib/ai/gemini.ts` (`getGeminiClient`, `generateText`, `generateJSON`, `streamText`) using `gemini-2.5-flash`. Endpoints: `POST /api/ai/chat` (SSE-style streamed assistant; receives `messages` + `context` with user profile and today's stats), `POST /api/ai/writing` (`continue` / `revise` / `brainstorm` / `scene` / `character` / `summary`), `POST /api/ai/study` (`explain` / `summary` / `flashcards` / `plan` / `quiz`), `POST /api/ai/hub` (personalized phrase + suggestion + insight, cached per day in `sessionStorage`). UI surfaces:
  - **Lia** — side panel chat in `components/ai/global-chat.tsx`, mounted in `components/app-layout.tsx` as a flex sibling of `<main>`. The panel is open/closed via `lib/chat-context.tsx` (`ChatProvider` + `useChat()`), toggled by `<LiaToggle />` placed in the topbar. When open, it occupies `min(420px, 40vw)` and the main content shrinks alongside (no overlay). Streams Gemini responses, persists last 30 messages in `localStorage` (`lifeos:ai:chat:history`), passes user context (name, mainGoal, course, routine, today's tasks/overdue/habits/reading/project/mood).
  - **WritingHelper** — `components/ai/writing-helper.tsx` (popover with 6 actions), wired into `components/escrita/focus-editor.tsx`. "Inserir no texto" appends back into the chapter.
  - **StudyHelper** — `components/ai/study-helper.tsx` (full modal), replaces the mock chat in `app/estudos/page.tsx` AIHelper section. 5 modes (explain/summary/flashcards/plan/quiz) with topic + optional source text.
  - **AI hub phrase** — `app/page.tsx` calls `/api/ai/hub` on mount and uses the returned `phrase` instead of the static `pickPhrase` fallback when available; cached in `sessionStorage` per day.
  - Reusable `AIPopover` primitive at `components/ai/ai-popover.tsx`.
- **Database**: `pg` npm package. Tables: `users`, `tasks`, `habits`, `events`, `studies`, `writing`, `reading`, `sync_events`.

## Layout

The shell (sidebar, topbar, quick actions) is provided by `components/app-layout.tsx` and wrapped by `LifeOSThemeProvider` and `StoreProvider` in `app/layout.tsx`.

Routes:
- `/` — **Hub** (fully customizable dashboard). Three layers:
  1. **TopBar** (`components/hub/top-bar.tsx`) — greeting (period-aware), user name, simulated weather (temp+condition), motivational AI phrase, daily-state pill (calmo/produtivo/cansado/criativo/equilibrado), live clock, mode switch (estetico/produtividade/inteligente), edit-mode toggle, profile button.
  2. **FocusSection** (`components/hub/focus-section.tsx`) — 3-col: main goal of the day (inline edit) + top 3 priorities (inline edit + checkbox) + overall progress ring with daily mood line.
  3. **Modular widget grid** — drag/drop via @dnd-kit, per-widget resize (small/medium/large = 1/2/3 col-span on a 3-col grid), add/remove from a searchable category-filtered picker. Layout persists in `localStorage` per user.
  - **29 widget types** in 12 categories (productivity, habits, agenda, studies, writing, reading, creative, AI, well-being, news, tools). Catalog in `lib/hub/widget-catalog.ts` with `presetForMode()` (estetico=visual, produtividade=heavy, inteligente=AI smart layout) and `smartLayoutFor(profile)` that adapts widgets to time-of-day + mainGoal + routine.
  - **Profile personalization** (`components/hub/profile-modal.tsx`, 4 tabs: Perfil/Rotina/Objetivo/Noticias) — name, weather city, course/area, routine (manha/tarde/noite/livre), main goal (estudar/escrever/ler/produzir/equilibrio/saude/criar/livre), 16 news interests. Onboarding modal opens on first visit (`hubProfile.configured`).
  - **AI helpers** (`lib/hub/ai-helper.ts`) — `detectDailyState`, `generateSuggestions`, `generateInsights` (week-over-week trends), `pickPhrase` (rotating phrases per state), creative randomizer pools.
  - **Mood/Rest tracking** (`lib/hub/mood-catalog.ts`) — 8 mood options + sleep hours, persisted in `moodLogs` collection.
  - **Personalized news feed** — `lib/hub/news-catalog.ts` has 16 interests + 16 seed items. Users can pin items and add their own via `NewsAddForm`.
  - **Top-3 priorities** & main-goal-of-the-day are stored separately in `localStorage` under `lifeos:hubPriorities` and `lifeos:hubMainGoalToday` (date-scoped to today).
  - Files: `components/hub/{top-bar,focus-section,widget-container,widget-picker,profile-modal,widget-bodies,widget-renderer}.tsx` and `lib/hub/{widget-catalog,news-catalog,ai-helper,mood-catalog}.ts`. Hub state types live at the bottom of `lib/types.ts` (WidgetType, WidgetSize, HubMode, HubProfile, MoodKind, MoodLog, NewsItem).
- `/tarefas` — Task management (categories+subcategories, priority, status, subtasks, progress, deadlines, list+board views). **Extended fields**: `startTime` (HH:MM), `durationMin`, `recurrence` (none/daily/weekdays/weekly/monthly), `reminderMinutes` (5/15/30/60/1440), `dependsOn` (task ids). Card shows time, duration, recurrence and reminder badges.
- `/habitos` — Habit tracking with garden visualization (plants grow with streak), heatmap. Habits can declare `targetTime`, `reminderTime` and `flexible` (no fixed time).
- `/agenda` — Planner with day/week/month, drag-drop on the day view, smart suggestions, auto-pulled events from tasks/habits/study. `combinedEvents` now uses real task `startTime` + `durationMin` (priority-colored) and habit `targetTime`/`reminderTime` instead of fixed defaults.
- `/estudos` — Study system with 3 tracks (Faculdade/Escola, Idiomas, Outros), subjects, sessions, time tracking, absences, AI helper, language module (R/W/L/S)
- `/escrita` — Writing system with projects (genre, chapters, word count, goals, character cards, mind map, structure templates, references to Obsidian/Reedsy/Google Docs). Project workspace tabs: Visão geral, Personagens, **Mundo** (Obsidian-style folder tree with bookmarks, sort modes, "Recolher tudo", "Revelar arquivo atual", auto-reveal, hover wiki link previews, orphan link detection, Constelação and Favoritos sub-tabs), Estrutura, Escaleta, **Manuscrito** (merged Capítulos+Livro into one Reedsy-style tab — left sidebar with Capa, Pré-textuais (Direitos autorais, Sumário, Dedicatória, Epígrafe, Prefácio, Prólogo), Conteúdo (Parts grouping chapters), Pós-textuais (Conclusão, Epílogo, Posfácio, Notas, Sobre o autor, Outros livros, Agradecimentos); top mode tabs Editor/Kindle/PDF/Físico; right action toolbar drawer with Goals, Today check-in, Pinned note, Find&Replace, Export, Collab; per-chapter endnotes (`[^1]` markers), scene-break insertion, image insertion, included-in-book toggle, chapter-level word goals, downloadable .md per chapter), **Equipe** (collaboration: solo/colaborativo, member roles owner/coautor/editor/leitor_beta/viewer, invite links with usage limits, suggestion-mode edits with accept/reject, project chat with pinned messages, activity feed with unread badges, per-author analytics with word distribution, beta-reader emoji reactions), Revisão, Stats. Editorial system in `lib/escrita/book-styles.ts`; book-page renderer + `BookPageData` interface (cover/chapter-start/body/matter/part page types) exported from `components/escrita/tab-book.tsx`; merged manuscript tab in `components/escrita/tab-manuscript.tsx` reuses `BookPage`; Obsidian wiki hover previews in `components/escrita/wiki-hover-card.tsx`; collaboration system in `lib/escrita/team.ts` and `components/escrita/tab-team.tsx`. Types extended: `ChapterPart`, `Endnote`, `WorldFolder`, `FrontMatter`, `BackMatter`, `SessionCheckin`; `Chapter` adds `partId`/`included`/`pinnedNote`/`goalWords`/`endnotes`; `WritingProject` adds `parts`/`worldFolders`/`frontMatter`/`backMatter`/`sessionCheckins`/`totalGoalWords`.
- `/leitura` — Reading library: livros, ebooks, audiolivros, mangas, manhwas, manhuas, novels, fanfics, artigos, HQs. Customizable progress modes (paginas/porcentagem/capitulos/volumes/episodios/tempo/palavras/localizacao). Reading sessions log, journal notes (nota/citacao/reflexao/highlight/duvida), 0-10 ratings, reviews, virtual shelves, series sequel/prequel linking, yearly reading goal, cover upload (URL or file→dataURL).
- `/midia` — Media tracker: filmes, series, animes, doramas, novelas, documentarios, curtas, realities, animacoes, minisseries. Episodic types use full season/episode manager (toggle per ep, mark all season, add ep on demand); movies use minute-based progress. Platform tagging (Netflix/Disney/etc), franchise grouping with prequel/sequel links, journal notes with T/E refs, ratings, reviews, custom watch lists.
- `/configuracoes` — Aparência: switchable design themes (5 options) with light/dark/system mode and per-theme typography preview.

## Hub personalization widgets

Three new "personalizacao" category widgets (in `lib/hub/widget-catalog.ts`, included in the `estetico` preset and `smartLayoutFor`):
- **shortcuts** (`components/hub/shortcuts-widget.tsx`) — favorite links grid (Spotify, Notion, etc). Auto-fetches favicon via `https://www.google.com/s2/favicons?domain=...`, falls back to emoji or custom image. Per-shortcut color and edit/delete.
- **image-decor** (`components/hub/image-decor-widget.tsx`) — decorative image carousel with caption + optional link. Each image accepts URL, file upload (data URL via FileReader) or Pinterest link.
- **quick-note** (`components/hub/quick-note-widget.tsx`) — sticky notes with pastel colors.

State arrays on the store: `shortcuts: Shortcut[]`, `imageDecors: ImageDecor[]`, `quickNotes: QuickNote[]` with persistence keys `lifeos:shortcuts`, `lifeos:imageDecors`, `lifeos:quickNotes`.

## Reusable image picker

`components/ui/image-input.tsx` exports `<ImageInput value onChange placeholder />` and the `fileToDataUrl(file)` helper. Renders tabs URL / Upload with live preview. Used in `app/leitura/page.tsx` and `app/midia/page.tsx` cover dialogs (replacing the URL-only field) and inside the image-decor widget.

## Pomodoro & focus tracking

- `components/hub/pomodoro-widget.tsx` is a full-featured Pomodoro: pick any pending task from the dropdown (auto-uses its `durationMin`), customize foco/pausa durations via the gear popover (presets 25/5, 50/10, 15/3), persists state in `localStorage` (`lifeos:pomodoro:state`) so it survives page refresh, plays a 3-note chime + shows browser notification on cycle end. Completed focus cycles increment the linked task's `focusedMin`.
- `Task.focusedMin` accumulates total focused minutes per task.

## Recurrence & dependencies

- `lib/recurrence.ts` — `nextDateForRecurrence(iso, recurrence)` and `createNextRecurrence(task, newId)` generate the next instance for daily/weekdays/weekly/monthly tasks. When a task with `recurrence` is marked concluido (via `cycleStatus` or by completing all subtasks), the next occurrence is auto-created with reset subtasks/focusedMin and `parentRecurrenceId` linking back.
- Task dialog now includes a "Depende de" multi-select listing pending tasks. Marking a task as concluido shows a confirm dialog if dependencies are still open.

## Browser notifications

- `lib/notifications.ts` — `ensureNotificationPermission()` requests the Web Notifications API permission once; `tickReminders(tasks, habits)` checks every 30s for tasks whose `startTime - reminderMinutes` matches the current minute, and habits whose `reminderTime` matches. Notified ids are deduped via `localStorage` (`lifeos:notified`) and cleaned after 2 days.
- `components/notifications-runner.tsx` — mounted inside `components/app-layout.tsx`. Uses refs so the interval always reads the latest tasks/habits without re-creating the timer.

## Design system

- **7 switchable themes**, each with full light + dark palette. Tokens are plain CSS custom properties in `app/globals.css` (hex colors taken directly from the design spec) and exposed to Tailwind via `@theme inline`.
  - 🌸 `soft-pastel` — Soft Girl/Planner (Playfair + Poppins + Pacifico)
  - 🎨 `artistic-paint` — Arte/Pintura (Abril Fatface + Lato + Caveat)
  - 🌿 `nature-floral` — Natureza/Botânico (Cinzel + Nunito + Dancing Script)
  - 📚 `dark-academia` — Dark Academia (Playfair + Merriweather + Great Vibes)
  - 🧊 `minimal-tech` — Minimal Tech (Inter + Inter + JetBrains Mono)
  - 🧚 `fantasy-magic` — Fantasy/Mágico (Cinzel Decorative + Poppins + Sacramento)
  - 🧸 `cute-kawaii` — Cute/Kawaii (Fredoka + Nunito + Baloo 2)
- **Three font slots per theme** (title · body · script). Each theme overrides `--font-theme-serif`, `--font-theme-sans`, `--font-theme-script`, which feed into Tailwind's `font-serif`, `font-sans`, and the custom `.font-script` utility. All fonts loaded via `next/font/google` in `app/layout.tsx`.
- **Three visual modes** (independent of light/dark) via `data-mode` on `<body>`:
  - `completo` — default, full glass + glow + animations
  - `foco` — disables glow/glass/animations for distraction-free work
  - `noturno` — soft brightness reduction for night use
- **State**: `LifeOSThemeProvider` (`components/life-os-theme-provider.tsx`) holds `theme` + `mode`, applies `data-theme` to `<html>`/`<body>` and `data-mode` to `<body>`, persisted in `localStorage` (`life-os-theme`, `life-os-mode`). Light/dark is handled by `next-themes`.
- **Switching**: `ThemeSwitcher` (palette icon in topbar) — compact dropdown with theme list (emoji + 2-color preview), Claro/Escuro/Auto, and Modo visual. The `/configuracoes` page offers rich preview cards plus separated Claro/Escuro and Modo cards.
- **Reusable primitives**: `GlassCard` (variants: `default`/`strong`/`subtle`, optional `hover`/`glow`), shadcn-style `Button`, `Badge`, `Input`, `Select`, `Tabs`, `Dialog`, `DropdownMenu`, `Progress`, `Avatar`, etc.
- **Utility classes** (in `app/globals.css`): `.glass`, `.glass-strong`, `.glow` / `.glow-sm` / `.glow-lg`, `.shadow-soft`, `.bg-gradient-primary`, `.text-gradient`, `.font-script`, `.hover-lift`, `.hover-glow`, `.animate-fade-in`, `.animate-scale-in`, `.animate-pop`, `.animate-pulse-soft`.
- **Radius scale**: `--radius` = 1rem (cards `rounded-2xl`, controls `rounded-xl`).
- **Smooth transitions**: `* { transition: background-color 0.35s, border-color 0.35s, color 0.25s, box-shadow 0.35s }` so theme/mode swaps animate gracefully.

## Data store (`lib/store.tsx`)

- `StoreProvider` wraps the entire app inside the theme provider.
- Hooks: `useStore()` returns all collections + setters (tasks, categories, habits, events, subjects, sessions, notebooks, projects, writingLogs, readings, medias, shelves, readingGoals, prefs).
- All collections are persisted to `localStorage` under keys prefixed with `lifeos:`.
- Hydration runs in a single `useEffect` after mount and flips a `readyRef` so SSR matches client.
- Helpers: `uid()`, `todayISO()`, `computeStreak()`, `longestStreak()`, `todayCompletionRatio()`.
- Seed data is provided so the app feels alive on first load (sample tasks, habits with 60 days of history, events, study subjects, sessions, one writing project).

## Conventions

- Portuguese UI text without accents (matches existing convention in seeded data and components).
- Always use existing UI primitives (`GlassCard`, `Button`, `Input`, `Select`, `Tabs`, `Dialog`, `Checkbox`, `Progress`, `Badge`, `Textarea`).
- Use `var(--primary)`, `var(--accent)`, etc. tokens via Tailwind classes — never hard-code theme colors except for category/habit user-chosen colors.
- New routes must NOT modify the layout shell. They live in `app/<route>/page.tsx` and use `'use client'`.

## Workflow

- `Start application` runs `npm run dev -- --port 5000 --hostname 0.0.0.0`.
- `next.config.mjs` sets `allowedDevOrigins` for the Replit proxied iframe preview.
