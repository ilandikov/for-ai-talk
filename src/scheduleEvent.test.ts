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
  allowConflict,
}: {
  existingEvents: CalendarEvent[]
  newEvent: CalendarEvent
  expectedResponse: string
  allowConflict?: boolean
}) {
  const actualResponse = scheduleEvent(existingEvents, newEvent, allowConflict)
  expect(actualResponse).toBe(expectedResponse)
}

describe('scheduleEvent', () => {
  it("returns 'invalid time range' when end <= start", () => {
    const events: CalendarEvent[] = []

    testEventCreation({
      existingEvents: events,
      newEvent: makeEvent({ start: atHour(10), end: atHour(10) }),
      expectedResponse: 'invalid time range',
    })

    testEventCreation({
      existingEvents: events,
      newEvent: makeEvent({ start: atHour(12), end: atHour(11) }),
      expectedResponse: 'invalid time range',
    })

    expect(events).toEqual([])
  })

  it('schedules an event with no conflicts within working hours', () => {
    const events: CalendarEvent[] = []

    testEventCreation({
      existingEvents: events,
      newEvent: makeEvent({ start: atHour(9), end: atHour(10) }),
      expectedResponse: 'scheduled',
    })

    expect(events).toEqual([
      {
        end: new Date('2025-01-01T04:00:00.000Z'),
        start: new Date('2025-01-01T03:00:00.000Z'),
        title: 'Event',
      },
    ])
  })

  it('should not schedule event outside of working hours', () => {
    const events: CalendarEvent[] = []

    testEventCreation({
      existingEvents: events,
      newEvent: makeEvent({ start: atHour(7), end: atHour(9) }),
      expectedResponse: 'outside working hours',
    })

    testEventCreation({
      existingEvents: events,
      newEvent: makeEvent({ start: atHour(21), end: atHour(23) }),
      expectedResponse: 'outside working hours',
    })

    expect(events).toEqual([])
  })

  it('detects conflict when overlapping and allowConflict=false', () => {
    const events: CalendarEvent[] = [
      makeEvent({ title: 'existing', start: atHour(10), end: atHour(12) }),
    ]

    testEventCreation({
      existingEvents: events,
      newEvent: makeEvent({ start: atHour(11), end: atHour(13) }),
      expectedResponse: 'conflict with existing',
    })

    expect(events).toEqual([
      {
        title: 'existing',
        start: atHour(10),
        end: atHour(12),
      },
    ])
  })

  it('allows overlap when allowConflict=true', () => {
    const events: CalendarEvent[] = [
      makeEvent({ title: 'existing', start: atHour(10), end: atHour(12) }),
    ]

    testEventCreation({
      existingEvents: events,
      newEvent: makeEvent({ title: 'new', start: atHour(11), end: atHour(13) }),
      expectedResponse: 'scheduled',
      allowConflict: true,
    })

    expect(events).toEqual([
      {
        title: 'existing',
        start: atHour(10),
        end: atHour(12),
      },
      {
        title: 'new',
        start: atHour(11),
        end: atHour(13),
      },
    ])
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

    testEventCreation({
      existingEvents: events,
      newEvent: makeEvent({
        title: 'highB',
        start: atHour(11),
        end: atHour(13),
        priority: 'high',
      }),
      expectedResponse: 'scheduled',
    })

    expect(events).toEqual([
      {
        title: 'normalA',
        start: atHour(10),
        end: atHour(12),
        priority: 'normal',
      },
      {
        title: 'highB',
        start: atHour(11),
        end: atHour(13),
        priority: 'high',
      },
    ])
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

    testEventCreation({
      existingEvents: events,
      newEvent: makeEvent({
        title: 'normalB',
        start: atHour(11),
        end: atHour(13),
        priority: 'normal',
      }),
      expectedResponse: 'conflict with highA',
    })

    expect(events).toEqual([
      {
        title: 'highA',
        start: atHour(10),
        end: atHour(12),
        priority: 'high',
      },
    ])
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

    testEventCreation({
      existingEvents: events,
      newEvent: makeEvent({
        title: 'normalB',
        start: atHour(11),
        end: atHour(13),
        priority: 'normal',
      }),
      expectedResponse: 'scheduled',
    })

    expect(events).toEqual([
      {
        title: 'lowA',
        start: atHour(10),
        end: atHour(12),
        priority: 'low',
      },
      {
        title: 'normalB',
        start: atHour(11),
        end: atHour(13),
        priority: 'normal',
      },
    ])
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

    testEventCreation({
      existingEvents: events,
      newEvent: makeEvent({
        title: 'new',
        start: atHour(11),
        end: atHour(13),
        location: 'Main Hall',
        isOnline: false,
      }),
      allowConflict: true,
      expectedResponse: 'location busy: Main Hall',
    })
    expect(events).toEqual([
      {
        title: 'existing',
        start: atHour(10),
        end: atHour(12),
        location: 'Main Hall',
        isOnline: false,
      },
    ])

    testEventCreation({
      existingEvents: events,
      newEvent: makeEvent({
        title: 'online',
        start: atHour(11),
        end: atHour(13),
        location: 'Main Hall',
        isOnline: true,
      }),
      allowConflict: true,
      expectedResponse: 'scheduled',
    })
    expect(events).toEqual([
      {
        title: 'existing',
        start: atHour(10),
        end: atHour(12),
        location: 'Main Hall',
        isOnline: false,
      },
      {
        title: 'online',
        start: atHour(11),
        end: atHour(13),
        location: 'Main Hall',
        isOnline: true,
      },
    ])

    testEventCreation({
      existingEvents: events,
      newEvent: makeEvent({
        title: 'other room',
        start: atHour(11),
        end: atHour(13),
        location: 'Room B',
        isOnline: false,
      }),
      allowConflict: true,
      expectedResponse: 'scheduled',
    })
    expect(events).toEqual([
      {
        title: 'existing',
        start: atHour(10),
        end: atHour(12),
        location: 'Main Hall',
        isOnline: false,
      },
      {
        title: 'online',
        start: atHour(11),
        end: atHour(13),
        location: 'Main Hall',
        isOnline: true,
      },
      {
        title: 'other room',
        start: atHour(11),
        end: atHour(13),
        location: 'Room B',
        isOnline: false,
      },
    ])

    testEventCreation({
      existingEvents: events,
      newEvent: makeEvent({
        title: 'later main hall',
        start: atHour(13),
        end: atHour(14),
        location: 'Main Hall',
        isOnline: false,
      }),
      expectedResponse: 'scheduled',
    })
    expect(events).toEqual([
      {
        title: 'existing',
        start: atHour(10),
        end: atHour(12),
        location: 'Main Hall',
        isOnline: false,
      },
      {
        title: 'online',
        start: atHour(11),
        end: atHour(13),
        location: 'Main Hall',
        isOnline: true,
      },
      {
        title: 'other room',
        start: atHour(11),
        end: atHour(13),
        location: 'Room B',
        isOnline: false,
      },
      {
        title: 'later main hall',
        start: atHour(13),
        end: atHour(14),
        location: 'Main Hall',
        isOnline: false,
      },
    ])
  })
})
