# Module Spec: `src/scheduleEvent.ts`

## Overview

Provides a scheduling utility to add a calendar event with conflict resolution, location constraints, and working-hours
validation.

## Types

### `CalendarEvent`

- `title: string` — Human-readable event name.
- `start: Date` — Inclusive event start time.
- `end: Date` — Exclusive event end time. Must be strictly greater than `start`.
- `priority?: 'low' | 'normal' | 'high'` — Optional priority used for conflict resolution.
- `location?: string` — Optional physical location name.
- `isOnline?: boolean` — If `true`, event is online and not subject to physical location constraints.

## API

### `scheduleEvent(events: CalendarEvent[], newEvent: CalendarEvent, allowConflict: boolean = false): string`

Attempts to schedule `newEvent` by validating time range, conflicts, location occupancy, and working hours. On success,
mutates `events` by pushing `newEvent` and returns `'scheduled'`. On failure, returns a specific error string.

#### Parameters

- `events`: Array of existing events. This array is mutated on success.
- `newEvent`: The event to schedule.
- `allowConflict` (default `false`): When `true`, time conflicts are permitted and the function skips conflict errors.

#### Returns

One of:

- `'scheduled'` — Event successfully added to `events`.
- `'invalid time range'` — `end` is not strictly greater than `start`.
- `'conflict with <title>'` — Overlaps an existing event and conflicts are not allowed per the rules below.
- `'location busy: <location>'` — Physical location is occupied by another overlapping event.
- `'outside working hours'` — Violates working hours (8:00–22:00 inclusive for start, end must not exceed 22:00).

## Validation and Rules

1. Time range
    - Reject if `newEvent.end <= newEvent.start` → `'invalid time range'`.

2. Conflict detection (time overlap)
    - Overlap check: `newEvent.start < event.end && newEvent.end > event.start`.
    - If overlap exists and `allowConflict === false`:
        - Priority override rules allow scheduling to proceed (no error) if either:
            - `newEvent.priority === 'high'` and `event.priority !== 'high'`, or
            - `newEvent.priority === 'normal'` and `event.priority === 'low'`.
        - Otherwise, return `'conflict with ${event.title}'`.
    - If `allowConflict === true`, conflicts are ignored.

3. Location rules
    - Only apply when `newEvent.location` is defined and `newEvent.isOnline !== true`.
    - Special-case constraint for `'Main Hall'`:
        - If any existing event in `'Main Hall'` overlaps the new event time window, return
          `'location busy: Main Hall'`.

4. Working hours
    - Allowed hours are 08:00–22:00.
    - If `newEvent.start.getHours() < 8` or `newEvent.end.getHours() > 22`, return `'outside working hours'`.

5. Mutation on success
    - On success, `newEvent` is appended to `events` and `'scheduled'` is returned.

## Notes and Assumptions

- Overlap uses strict inequality on boundaries, implying end-exclusive semantics; e.g., an event ending exactly at
  another’s start does not overlap.
- Priority comparison only considers the three discrete levels and only for permitting a new event to proceed when
  overlapping. It does not remove or mutate existing events.
- Location constraint currently only enforces conflicts for `'Main Hall'` and only for offline events (
  `isOnline !== true`).
- Working-hours check uses `Date.getHours()` (local time) and does not inspect minutes for the boundary; e.g., an event
  ending at 22:30 will be rejected.
- Complexity: O(n) over `events` for both conflict and location checks.

## Edge Cases

- End equals start → `'invalid time range'`.
- Back-to-back events (end equals next start) are allowed; not considered overlaps.
- `allowConflict === true` bypasses conflict errors but not location or working-hours rules.
- Undefined `priority` behaves as neither high nor normal; it does not gain override privileges over existing events
  unless the existing event is strictly lower per the implemented rules.
