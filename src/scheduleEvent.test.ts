import { describe, expect, it } from 'vitest'

import { type CalendarEvent, scheduleEvent } from './scheduleEvent'

function atHour(hour: number, minute = 0) {
  const d = new Date('2025-01-01T00:00:00.000Z')
  // Use local hours to align with scheduleEvent's use of getHours()
  d.setHours(hour, minute, 0, 0)
  return d
}

function makeEvent(partial: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    title: partial.title ?? 'Event',
    start: partial.start ?? atHour(10),
    end: partial.end ?? atHour(11),
    priority: partial.priority,
    location: partial.location,
    isOnline: partial.isOnline,
  }
}

function testEventCreation({
  existingEvents,
  newEvent,
  expectedResponse,
}: {
  existingEvents: CalendarEvent[]
  newEvent: CalendarEvent
  expectedResponse: string
}) {
  const actualResponse = scheduleEvent(existingEvents, newEvent)
  expect(actualResponse).toBe(expectedResponse)
}

describe('scheduleEvent', () => {
  it("returns 'invalid time range' when end <= start", () => {
    const events: CalendarEvent[] = []

    testEventCreation({
      existingEvents: events,
      newEvent: makeEvent({
        start: atHour(10),
        end: atHour(10),
      }),
      expectedResponse: 'invalid time range',
    })

    const res2 = scheduleEvent(
      events,
      makeEvent({ start: atHour(12), end: atHour(11) }),
    )
    expect(res2).toBe('invalid time range')
    expect(events.length).toBe(0)
  })

  it('schedules an event with no conflicts within working hours', () => {
    const events: CalendarEvent[] = []
    const res = scheduleEvent(
      events,
      makeEvent({ start: atHour(9), end: atHour(10) }),
    )
    expect(res).toBe('scheduled')
    expect(events).toEqual([
      {
        end: new Date('2025-01-01T04:00:00.000Z'),
        start: new Date('2025-01-01T03:00:00.000Z'),
        title: 'Event',
      },
    ])
  })

  it("returns 'outside working hours' if start < 8 or end > 22", () => {
    const events: CalendarEvent[] = []
    const early = scheduleEvent(
      events,
      makeEvent({ start: atHour(7), end: atHour(9) }),
    )
    expect(early).toBe('outside working hours')
    const late = scheduleEvent(
      events,
      makeEvent({ start: atHour(21), end: atHour(23) }),
    )
    expect(late).toBe('outside working hours')
    expect(events.length).toBe(0)
  })

  it('detects conflict when overlapping and allowConflict=false', () => {
    const events: CalendarEvent[] = [
      makeEvent({ title: 'existing', start: atHour(10), end: atHour(12) }),
    ]
    const res = scheduleEvent(
      events,
      makeEvent({ start: atHour(11), end: atHour(13) }),
    )
    expect(res).toBe('conflict with existing')
    // not added
    expect(events.length).toBe(1)
  })

  it('allows overlap when allowConflict=true', () => {
    const events: CalendarEvent[] = [
      makeEvent({ title: 'existing', start: atHour(10), end: atHour(12) }),
    ]
    const res = scheduleEvent(
      events,
      makeEvent({ title: 'new', start: atHour(11), end: atHour(13) }),
      true,
    )
    expect(res).toBe('scheduled')
    expect(events.length).toBe(2)
  })

  it('allows higher priority event to overwrite lower priority (no allowConflict)', () => {
    const events: CalendarEvent[] = [
      makeEvent({
        title: 'normalA',
        start: atHour(10),
        end: atHour(12),
        priority: 'normal',
      }),
    ]
    const res = scheduleEvent(
      events,
      makeEvent({
        title: 'highB',
        start: atHour(11),
        end: atHour(13),
        priority: 'high',
      }),
    )
    expect(res).toBe('scheduled')
    expect(events.length).toBe(2)
  })

  it('blocks when existing is high and new is normal (no allowConflict)', () => {
    const events: CalendarEvent[] = [
      makeEvent({
        title: 'highA',
        start: atHour(10),
        end: atHour(12),
        priority: 'high',
      }),
    ]
    const res = scheduleEvent(
      events,
      makeEvent({
        title: 'normalB',
        start: atHour(11),
        end: atHour(13),
        priority: 'normal',
      }),
    )
    expect(res).toBe('conflict with highA')
    expect(events.length).toBe(1)
  })

  it('allows normal to overwrite low (no allowConflict)', () => {
    const events: CalendarEvent[] = [
      makeEvent({
        title: 'lowA',
        start: atHour(10),
        end: atHour(12),
        priority: 'low',
      }),
    ]
    const res = scheduleEvent(
      events,
      makeEvent({
        title: 'normalB',
        start: atHour(11),
        end: atHour(13),
        priority: 'normal',
      }),
    )
    expect(res).toBe('scheduled')
    expect(events.length).toBe(2)
  })

  it('enforces Main Hall location exclusivity for offline events', () => {
    const events: CalendarEvent[] = [
      makeEvent({
        title: 'existing',
        start: atHour(10),
        end: atHour(12),
        location: 'Main Hall',
        isOnline: false,
      }),
    ]

    // Overlapping offline Main Hall should be blocked
    const res1 = scheduleEvent(
      events,
      makeEvent({
        title: 'new',
        start: atHour(11),
        end: atHour(13),
        location: 'Main Hall',
        isOnline: false,
      }),
      // Bypass generic conflict to exercise location rule
      true,
    )
    expect(res1).toBe('location busy: Main Hall')
    expect(events.length).toBe(1)

    // Online event in Main Hall should not trigger the exclusive check
    const res2 = scheduleEvent(
      events,
      makeEvent({
        title: 'online',
        start: atHour(11),
        end: atHour(13),
        location: 'Main Hall',
        isOnline: true,
      }),
      true,
    )
    expect(res2).toBe('scheduled')
    expect(events.length).toBe(2)

    // Different location overlapping should be allowed
    const res3 = scheduleEvent(
      events,
      makeEvent({
        title: 'other room',
        start: atHour(11),
        end: atHour(13),
        location: 'Room B',
        isOnline: false,
      }),
      true,
    )
    expect(res3).toBe('scheduled')
    expect(events.length).toBe(3)

    // Non-overlapping offline Main Hall should be allowed
    const res4 = scheduleEvent(
      events,
      makeEvent({
        title: 'later main hall',
        start: atHour(13),
        end: atHour(14),
        location: 'Main Hall',
        isOnline: false,
      }),
    )
    expect(res4).toBe('scheduled')
    expect(events.length).toBe(4)
  })
})
