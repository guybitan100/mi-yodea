# Quizzo — UI/UX audit

1 January 2027 · Web experience only · Hebrew RTL

## Coverage and method

Reviewed the screen templates and shared components in `public/app.js`, `public/style.css`, and `cloud/admin.html`; inspected the live entry/setup/question-bank flow and the local demo's entry/setup/quiz-builder flow at mobile widths; and used the existing browser QA flows for host, participant, solo, couch, challenge, account, admin, and modal states. Responsive checks cover 320–1440px widths, including phone, tablet, and desktop layouts. This is browser-based verification, not a physical-device or user-research study.

| Screen family | States reviewed | Assessment |
| --- | --- | --- |
| Entry and identity | Home, PIN, share dialog, account, loading, avatar, exit/closed room | Clear primary actions and RTL; avatar join and share actions fit small phones. |
| Discovery and setup | My quizzes, ready-made subjects, question bank, topic board, game modes/settings | Subject-to-quiz flow is clear; long setup screens scroll naturally and keep the launch action in a dock. |
| Authoring | Quiz type/template, editor, image/answer controls, import | Touch controls and labels are generally clear; editor scroll is expected on phone. |
| Host game | Lobby/QR, waiting, question, answers, reveal, board, end, remote pad | PIN/QR and next action are prominent; dialog keyboard containment needed correction. |
| Participant game | Avatar, lobby, answer types, feedback, board/end, solo, couch, link challenge | Answers and feedback are shown on the participant device; major answer targets are large. |
| Informational | Guide, privacy | Text is readable and RTL; long-form content intentionally scrolls. |
| Admin | Login, overview, audience, games, performance, charts/tables | Dense data layout is appropriate; filter touch targets and a legacy source label needed correction. |

## Benchmark

- [Kahoot! live-game guidance](https://support.kahoot.com/hc/en-us/articles/115016055107-Live-game-settings) and [character guidance](https://support.kahoot.com/hc/en-us/articles/10712953904147-How-to-use-game-characters) emphasize an obvious join lobby, visible player identities, and a single host start action. Quizzo already has QR/PIN, personalized characters, and an explicit host start action.
- [Kahoot!'s participant-screen guidance](https://support.kahoot.com/hc/en-us/articles/115003197928-How-to-enable-See-questions-on-participant-s-screen-in-Kahoot-live-games?page=2&sort_by=votes) highlights question/answer visibility on phones. Quizzo already shows both on player screens.
- [Mentimeter's join guidance](https://help.mentimeter.com/en/articles/410537-how-to-participate-in-a-menti) offers link, QR, and code entry. Quizzo supports QR and PIN for live rooms; the direct challenge link covers asynchronous play.
- [Wayground/Quizizz live-session guidance](https://help.wayground.com/support/solutions/articles/158000404965-what-s-the-difference-between-live-and-assigned-hw-sessions-) separates live and assigned flows. Quizzo likewise separates a live room from a link challenge.

The main remaining flow difference is density: on a 320×568 viewport, the empty-library setup is about 1,366px tall and the quiz-type chooser about 1,791px. A progressive setup could reduce decision load, but changing that flow without completion/drop-off evidence would be speculative and could hide useful controls. It was therefore not redesigned in this release.

## Verified improvements in v3.9.10

| Finding | Change | Acceptance measure |
| --- | --- | --- |
| Remote-pad dialog blocked `Tab`; topic-swap dialog allowed keyboard focus to leave the modal | Keep focus within either dialog, allow forward/backward Tab navigation, close with Escape, and return focus to its opener | Browser tests assert first/last focus behavior and focus restoration. |
| Admin filters used 38px-high controls, below the game's 44px touch baseline | Raise filter, tab, and general admin control minimum height to 44px | Responsive browser test checks every visible enabled admin button/select. |
| Many clickable buttons had no pointer hover cue | Add a subtle hover state on hover-capable devices without changing touch behavior | CSS applies only with `hover:hover`; existing focus and pressed states remain. |
| Example nickname was grammatically inconsistent with the generated nickname format | Use “רימון סקרן,” an actual available combination | Copy matches the game’s fruit/trait vocabulary. |
| Admin acquisition label still said “האפליקציה” for an old source key | Label historical records “מקור ישן” | Current web-only experience is no longer described as a native app. |

Color check: white answer text against the four answer colors is approximately 5.7:1–8.4:1, above WCAG AA's 4.5:1 normal-text threshold. The primary dark ink on yellow is above 10:1. No palette change was justified. Focus-visible styling and reduced-motion behavior already exist, so they were retained.

## Sharing audit and v3.9.11 upgrade

The live room already has a QR/PIN, and link challenges already invoke native sharing where possible, but the home screen had no way to recommend Quizzo itself. This was a concrete discovery gap, not a reason to change the game flow.

- [Kahoot!](https://support.kahoot.com/hc/en-us/articles/115001615507-How-to-share-a-kahoot?sort_by=votes) offers a share dialog with Copy and social/email destinations; its [mobile flow](https://support.kahoot.com/hc/en-us/articles/115016109648-How-to-assign-a-kahoot-in-Kahoot-mobile-app) opens the device share menu.
- [Wayground/Quizizz](https://help.wayground.com/support/solutions/articles/158000405114-share-a-wayground-resource) uses a Share → Copy link pattern; [live sessions](https://help.wayground.com/support/solutions/articles/158000404926-host-an-assessment-quiz-in-mastery-peak-mode) expose a session link, code, and QR.
- [Mentimeter](https://help.mentimeter.com/en/articles/410895-let-your-audience-connect-to-your-menti-via-a-link) makes Copy link available in a Share menu and keeps join instructions accessible during a presentation. The [Web Share API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Share_API) is a progressive enhancement requiring a user gesture and a supported secure browser, so it cannot be the only route.

Quizzo now has a visible “שתפו חברים” action alongside the guide without adding a row to the short mobile home screen. Its dialog offers native device sharing when supported, plus WhatsApp, Telegram, Facebook, X/Twitter, email, and a one-click Copy Link with visible confirmation. The message explicitly shares the public home page—not a temporary live-room invitation—and explains that players join a room with its code later. The dialog is keyboard-contained, background content becomes inert, and all destinations use the canonical `https://www.quizzo.co.il/` URL.

The public page now supplies a canonical link, `he_IL` Open Graph metadata, a branded JPEG preview with alt text, and Twitter card fields. The share action and dialog fit a 320×568 viewport; browser tests verify the destinations, copy feedback, native-share payload, focus behavior, and metadata. These tests do not post to external platforms or certify their logged-in previews.

## Share-surface polish in v3.9.12

Visual review of the 320px share sheet found an oversized display heading, wrapping platform names, and placeholder letter icons. The home action now has a distinct outlined treatment and a contained share icon. The sheet uses a readable heading, a concise distinction between sharing the site and inviting players to a live room, a branded URL preview, consistent vector platform icons, and a high-contrast Copy Link button with a confirmed state. The layout was visually checked at 320px mobile and 1440px desktop; responsive tests cover every icon, the preview, and both native-share and fallback actions on the narrow viewport.

## Admin dashboard and measurement in v3.9.14

The former 320px dashboard header split its actions and filters into uneven rows, placing the first KPI below a dense control stack. The dashboard now groups identity/live status, actions, period selection, and country/device filters into predictable rows. Four equal-width tabs, 44px-or-larger controls, a two-column phone KPI layout, three-column tablet KPI layout, and six-column desktop layout were checked at 320, 390, 768, 1024, and 1440px across every tab. Charts and detail tables remain available without page-level horizontal overflow.

Authenticated super-admin activity is excluded at the database layer: tracking with the admin's JWT hides an existing visit (and its associated games) or skips a new one; summaries, active-now, lifetime totals, countries, and account-signup metrics exclude it. The admin dashboard no longer offers a misleading manual “do not count this device” toggle. Other users and anonymous visitors retain their existing measurement behavior. Previously stored anonymous visits that cannot be linked to an account remain unchanged.

## Full screen review and room invitations in v3.9.17

Every screen family was photographed again at 390px and 1280px: entry, share sheet, account, setup (empty and with a quiz), question bank, topic board, editor, import, guide, privacy, host lobby, six question types through to the results, participant screens, one-screen play, link challenge, remote and topic swap. An automated pass measured text contrast, control size, missing names, clipping and horizontal overflow on each. It found no text below WCAG AA contrast and no horizontal overflow. It covers browser emulation in Chromium, not physical devices.

Hosting is now the primary home action, with “ללא צורך בקוד” inside the button; joining with a code is a secondary card.

| Finding | Change | Acceptance measure |
| --- | --- | --- |
| The share dialog said a room code is shared “from the game screen”, but the lobby had no way to send one. [Kahoot!](https://support.kahoot.com/hc/en-us/articles/360000109048) copies a direct link when the host clicks the PIN, and [Mentimeter](https://help.mentimeter.com/en/articles/410895-let-your-audience-connect-to-your-menti-via-a-link) offers a participation link during a session. | The lobby now has “שליחת הזמנה” (device share sheet, or WhatsApp where that is unavailable) and “העתקת קישור” under the code. Both use the same link as the QR. | Browser test checks the shared link and text, the copied link, the WhatsApp fallback, and that both controls stay on one row from 320 to 1280px. |
| A sixth ready-made subject had been added to a grid built for five, leaving “מה שונה?” alone on its own row. | Two rows of three on phones, one row of six on wider screens. | Browser test checks the number of cards in each row. |
| The link preview image was 4:3, so wide previews cropped the logo. | A dedicated 1200×630 `docs/share.jpg` with Hebrew text, about 90KB. | Metadata test checks the address. Real previews on each platform were not checked. |
| “פרטיות” in the footer was 36px high and “עזרה” in the lobby was 41px wide. | Both are at least 44px. | Measured in the same automated pass. |
| The account screen called hosts “מנהלים”, while the home screen calls them “מארחים”. | The account screen now says “מארחים”. | Text review. |

## Home panel and faster room opening in v3.9.18

| Finding | Change | Acceptance measure |
| --- | --- | --- |
| On the home screen, helper text sat directly on the sunburst pattern and four outlined boxes competed for attention. | One solid panel holds both choices: the host button with an icon, a divider, and a single joined code field. Share and guide are equal, quieter buttons below it. | The responsive test checks order, relative size and visibility from 320 to 1440px. |
| Submitting an empty code showed the browser's own message, in the browser's language. | A Hebrew message, and focus returns to the field. | Browser test with an empty and a short code. |
| Opening a room right after preparing a ready-made quiz waited for the matchmaking service (about 0.4 to 0.7 seconds here; slower networks take longer), and the button did not react at first. | The connection is prepared while the topic is being chosen, and the button says “פותחים חדר…” at once. | Browser test with a service delayed by 1.5 seconds. |
| In “ניסיון מול המחשב” the six computer players took about four seconds to arrive. | They arrive within about 1.4 seconds. | Code change; existing game tests. |

## Sharing and playful fruits in v3.9.19

| Finding | Change | Acceptance measure |
| --- | --- | --- |
| The share dialog repeated itself: a label, a title, a description, a preview card and a second label came before the first action. | One short header, then device sharing, five round targets in one row, and the address with its copy button. On phones it opens from the bottom, near the thumb. | The responsive test checks that it fits from 320 to 1440px, that labels do not collide and that the address is not cut. |
| The share button looked the same as the guide button. | A solid button with a purple icon; the guide button stays quieter. | Screenshots at 320, 390 and 1440px. |
| The fruits at the bottom were only decoration. | They hop with a short springy sound when the pointer reaches them or when tapped. Browsers allow sound only after the first click or tap on the page. The sound setting and reduced motion are respected. | Browser test: one hop and one sound per visit, none while the pointer rests, no hop with reduced motion. |

## Room name in v3.9.19

| Decision | Reason | Acceptance measure |
| --- | --- | --- |
| The name is optional and is given inside the open room, not in a step before it. | Opening a room stays one click, and players can already join while the host types. | Browser test: a player joins while the field is open and the typed text and focus stay. |
| Three one-tap suggestions: names used before on this device, then the audience and the day. | Most hosts run the same family, class or group again. | Browser test. Previous names are kept only in this browser. |
| A click elsewhere saves the name; Escape cancels; an empty name removes it. | A typed name is never lost when the host goes straight to “מתחילים” or to the invitation. | Browser test. |
| The name stays at the top for the whole game: a small sign hanging from the bar on the big screen, and a second line beside the character on phones. | It gives the game an identity without taking a row from the question on a phone. | Browser test in the lobby and on a question: no overlap with the clock or question, and no added scrolling at 1280×720. The end screen was checked by eye. |
| Players see the name before choosing a character, and the host's invitation text includes it. | It confirms they entered the right room. | Browser test on a 320px phone. |

## Deliberately deferred

- The seven host tools on a phone use 12px labels. Larger labels would clip, so this needs a design that moves some tools into a menu.

- A full setup redesign, new animations, and new engagement mechanics require usability or funnel evidence before changing established flows.
- The admin analytics charts offer data tables, but a dedicated keyboard-operable chart interaction would be a separate enhancement.
- Physical iPhone/Android/tablet testing remains useful before claiming device certification; this audit uses browser viewport emulation and the existing cross-browser QA.
