# Profile photo badge and event colors: design

Status: approved 2026-12-31. Adds to the main spec's §4 (sign-in), §7 (UI shell), §9 (Calendar) and §15 (security), which are updated as part of the work.

## Why

- The signed-in badge in the top bar shows an initial. People already have a Google photo, and sign-in already asks for the `profile` scope that includes it.
- Every calendar event is the same blue, so the calendar doesn't show at a glance whose event is whose. Each person already has a color.

## 1. Profile photo badge

- **Source.** The `picture` claim in the Google ID token. No new scope, API, or setup step.
- **Stored** as a URL in a new nullable `users.picture_url`. Every sign-in replaces it, and a sign-in without the claim clears it. An admin changing the user's email clears it too, as it already clears the Google account binding.
- **Checked at sign-in.** Only an `https` URL on a `googleusercontent.com` host is kept. Anything else counts as no photo, and never blocks the sign-in.
- **Shown** only on the signed-in person's badge in the top bar, as a round image with no text, `referrerPolicy="no-referrer"`. Avatars in Chores, To-do and Admin keep the initial on the person's color, because there the color says whose item it is.
- **Fallback.** With no photo, or one that doesn't load, the badge is today's initial on the person's color.
- **CSP.** `img-src` gains `https://*.googleusercontent.com` on the app's pages. The Plaid Link pages' policy doesn't change.
- **Returned** by `/api/me` for the signed-in user only, not in the admin's user list.

Known limits:

- People who are signed in now keep the initial until they next sign in.
- For an account with no photo, Google may send a generated letter image, which the dashboard can't tell from a real one and would show.

## 2. Event colors

### What people see

- **The form** (new and edit) has a **Color** choice: **Everyone** in a neutral gray, then one option per active user, by name, showing their name and color. There are no other colors.
- **A new event** starts on Everyone. Families that already say whose an event is in its title, such as with a prefix, can keep doing that and ignore colors. An edit starts on the event's current choice. (Changed in review: it first started on the person creating the event.)
- **Everywhere events show** (home card, agenda, week, month) uses that color instead of blue: as the block's fill in the week and month views, and as the marker beside the event in lists. Text on a fill uses the same light-or-dark ink choice as avatars (`avatarInk`), or plain black or white where neither ink reaches 4.5:1.
- **Never color alone.** The event detail names the person, and so does the accessible name of each event's button.
- **Everyone** is used for any event without a choice: those made before this change, those made in Google Calendar, and private events, which still show nothing but their time.

### How it's stored

- In the event's private extended properties, beside `dashboardCreatedBy` (§9.5): `dashboardColor`, holding `<installId>:<userId>` or `<installId>:everyone`. Everyone is written out, not left blank, so one occurrence can be Everyone in a series that belongs to a person.
- It holds the person, not the color. Changing someone's color in Admin recolors their events, with nothing to rewrite in Google.
- A value from another install, or one that can't be read, counts as Everyone.
- Google's own event color isn't read or changed, so these colors don't show in Google Calendar.
- No database change. Cached events from before the upgrade have no choice, and show as Everyone until the cache refreshes (5 minutes).

### API

- Events gain `color: { id, name, color } | null` (null is Everyone).
- Each calendar window gains `people`, the active users' id, name and color, for the form. Anyone with the Calendar panel can see it, as Chores already does for its people.
- Create and edit take `colorUserId: number | null`. Left out, a create is Everyone's and an edit changes nothing, so a page open during the upgrade still works.
- The server refuses a user who doesn't exist or is deactivated, unless the event already has them.

### Edge cases

- **Repeating events.** "This event" colors one occurrence, and "All events" colors the series. The "All events" form starts from the series' color and compares against it, not the occurrence's.
- Coloring one occurrence makes it an exception, so the dashboard won't move that series afterwards. Any edit to one occurrence already does this (§9.4).
- **Deactivated people.** Their events keep their color and name. They're offered in the form only when editing an event that already has them.
- **Read-only events** (invitations, birthdays) can't be given a color.

## Approaches considered

| | Chosen | Alternatives |
|---|---|---|
| **Photo** | Store the URL, and the browser loads it from Google | The server downloads and serves it: no request to Google per page and no CSP change, but adds a fetcher, storage and a route for one small image. |
| **Color** | Store the person on the event | Google's event labels (custom colors, July 2026): colors may also show in Google Calendar, but it needs another OAuth scope, a reconnect, an owner account, and syncing labels when a color changes. Google's `colorId`: a fixed palette that can't match people's colors. |

The stored person is also what a later move to Google's labels would need.

## Testing

Tests are written before the code they cover.

- **Unit:** which picture URLs are kept; storing, replacing and clearing the photo; reading and writing `dashboardColor`, another install's values included; the form's default and change detection; the ink on a fill.
- **Service and routes:** create, edit one, edit all; the field left out; unknown and deactivated people; private and read-only events; old cached events; `/api/me`; the CSP on app pages and on the Plaid pages.
- **e2e:** the photo, and the fallback when it's missing or fails to load; a new event starting on Everyone, given one person, then another, then Everyone again, in each view; the home card.

## Left to the builder

The exact gray in light and dark (4.5:1 with its text), the picker's layout, and file layout.
