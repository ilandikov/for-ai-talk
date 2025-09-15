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

// Reusable fixtures
const existing_10_to_12 = makeEvent({
  title: 'existing',
  start: atHour(10),
  end: atHour(12),
})
const new_11_to_13 = makeEvent({
  title: 'new',
  start: atHour(11),
  end: atHour(13),
})

const normal_10_to_12 = makeEvent({
  title: 'normalA',
  start: atHour(10),
  end: atHour(12),
  priority: 'normal',
})
const high_11_to_13 = makeEvent({
  title: 'highB',
  start: atHour(11),
  end: atHour(13),
  priority: 'high',
})
const high_10_to_12 = makeEvent({
  title: 'highA',
  start: atHour(10),
  end: atHour(12),
  priority: 'high',
})
const normal_11_to_13 = makeEvent({
  title: 'normalB',
  start: atHour(11),
  end: atHour(13),
  priority: 'normal',
})
const low_10_to_12 = makeEvent({
  title: 'lowA',
  start: atHour(10),
  end: atHour(12),
  priority: 'low',
})

const mainHallExisting = makeEvent({
  title: 'existing',
  start: atHour(10),
  end: atHour(12),
  location: 'Main Hall',
  isOnline: false,
})
const mainHallOffline = makeEvent({
  title: 'new',
  start: atHour(11),
  end: atHour(13),
  location: 'Main Hall',
  isOnline: false,
})
const mainHallOnline = makeEvent({
  title: 'online',
  start: atHour(11),
  end: atHour(13),
  location: 'Main Hall',
  isOnline: true,
})
const room_11_to_13_offline = makeEvent({
  title: 'other room',
  start: atHour(11),
  end: atHour(13),
  location: 'Room B',
  isOnline: false,
})
const mainHall_13_to_14 = makeEvent({
  title: 'later main hall',
  start: atHour(13),
  end: atHour(14),
  location: 'Main Hall',
  isOnline: false,
})

const nineToTen = makeEvent({ start: atHour(9), end: atHour(10) })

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
      newEvent: nineToTen,
      expectedResponse: 'scheduled',
    })

    expect(events).toEqual([nineToTen])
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
    const events: CalendarEvent[] = [existing_10_to_12]

    testEventCreation({
      existingEvents: events,
      newEvent: new_11_to_13,
      expectedResponse: 'conflict with existing',
    })

    expect(events).toEqual([existing_10_to_12])
  })

  it('allows overlap when allowConflict=true', () => {
    const events: CalendarEvent[] = [existing_10_to_12]

    testEventCreation({
      existingEvents: events,
      newEvent: new_11_to_13,
      expectedResponse: 'scheduled',
      allowConflict: true,
    })

    expect(events).toEqual([existing_10_to_12, new_11_to_13])
  })

  it('allows higher priority event to overwrite lower priority (no allowConflict)', () => {
    const events: CalendarEvent[] = [normal_10_to_12]

    testEventCreation({
      existingEvents: events,
      newEvent: high_11_to_13,
      expectedResponse: 'scheduled',
    })

    expect(events).toEqual([normal_10_to_12, high_11_to_13])
  })

  it('blocks when existing is high and new is normal (no allowConflict)', () => {
    const events: CalendarEvent[] = [high_10_to_12]

    testEventCreation({
      existingEvents: events,
      newEvent: normal_11_to_13,
      expectedResponse: 'conflict with highA',
    })

    expect(events).toEqual([high_10_to_12])
  })

  it('allows normal to overwrite low (no allowConflict)', () => {
    const events: CalendarEvent[] = [low_10_to_12]

    testEventCreation({
      existingEvents: events,
      newEvent: normal_11_to_13,
      expectedResponse: 'scheduled',
    })

    expect(events).toEqual([low_10_to_12, normal_11_to_13])
  })

  it('blocks overlapping offline events in Main Hall even when allowConflict=true', () => {
    const events: CalendarEvent[] = [mainHallExisting]

    testEventCreation({
      existingEvents: events,
      newEvent: mainHallOffline,
      allowConflict: true,
      expectedResponse: 'location busy: Main Hall',
    })

    expect(events).toEqual([mainHallExisting])
  })

  it('allows overlapping online events in Main Hall', () => {
    const events: CalendarEvent[] = [mainHallExisting]

    testEventCreation({
      existingEvents: events,
      newEvent: mainHallOnline,
      allowConflict: true,
      expectedResponse: 'scheduled',
    })

    expect(events).toEqual([mainHallExisting, mainHallOnline])
  })

  it('allows overlapping offline events in different locations', () => {
    const events: CalendarEvent[] = [mainHallExisting]

    testEventCreation({
      existingEvents: events,
      newEvent: room_11_to_13_offline,
      allowConflict: true,
      expectedResponse: 'scheduled',
    })

    expect(events).toEqual([mainHallExisting, room_11_to_13_offline])
  })

  it('allows non-overlapping offline events in Main Hall', () => {
    const events: CalendarEvent[] = [mainHallExisting]

    testEventCreation({
      existingEvents: events,
      newEvent: mainHall_13_to_14,
      expectedResponse: 'scheduled',
    })

    expect(events).toEqual([mainHallExisting, mainHall_13_to_14])
  })
})
