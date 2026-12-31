# Quizzo — UI/UX audit

31 December 2026 · Web experience only · Hebrew RTL

## Coverage and method

Reviewed the screen templates and shared components in `public/app.js`, `public/style.css`, and `cloud/admin.html`; inspected the live entry/setup/question-bank flow and the local demo's entry/setup/quiz-builder flow at mobile widths; and used the existing browser QA flows for host, participant, solo, couch, challenge, account, admin, and modal states. Responsive checks cover 320–1440px widths, including phone, tablet, and desktop layouts. This is browser-based verification, not a physical-device or user-research study.

| Screen family | States reviewed | Assessment |
| --- | --- | --- |
| Entry and identity | Home, PIN, account, loading, avatar, exit/closed room | Clear primary actions and RTL; avatar join action fits small phones. |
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

## Verified improvements in this release

| Finding | Change | Acceptance measure |
| --- | --- | --- |
| Remote-pad dialog blocked `Tab`; topic-swap dialog allowed keyboard focus to leave the modal | Keep focus within either dialog, allow forward/backward Tab navigation, close with Escape, and return focus to its opener | Browser tests assert first/last focus behavior and focus restoration. |
| Admin filters used 38px-high controls, below the game's 44px touch baseline | Raise filter, tab, and general admin control minimum height to 44px | Responsive browser test checks every visible enabled admin button/select. |
| Many clickable buttons had no pointer hover cue | Add a subtle hover state on hover-capable devices without changing touch behavior | CSS applies only with `hover:hover`; existing focus and pressed states remain. |
| Example nickname was grammatically inconsistent with the generated nickname format | Use “רימון סקרן,” an actual available combination | Copy matches the game’s fruit/trait vocabulary. |
| Admin acquisition label still said “האפליקציה” for an old source key | Label historical records “מקור ישן” | Current web-only experience is no longer described as a native app. |

Color check: white answer text against the four answer colors is approximately 5.7:1–8.4:1, above WCAG AA's 4.5:1 normal-text threshold. The primary dark ink on yellow is above 10:1. No palette change was justified. Focus-visible styling and reduced-motion behavior already exist, so they were retained.

## Deliberately deferred

- A full setup redesign, new animations, and new engagement mechanics require usability or funnel evidence before changing established flows.
- The admin analytics charts offer data tables, but a dedicated keyboard-operable chart interaction would be a separate enhancement.
- Physical iPhone/Android/tablet testing remains useful before claiming device certification; this audit uses browser viewport emulation and the existing cross-browser QA.
