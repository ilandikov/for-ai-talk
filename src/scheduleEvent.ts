export type CalendarEvent = {
    title: string;
    start: Date;
    end: Date;
    priority?: "low" | "normal" | "high";
    location?: string;
    isOnline?: boolean;
};

export function scheduleEvent(
    events: CalendarEvent[],
    newEvent: CalendarEvent,
    allowConflict: boolean = false
): string {
    if (newEvent.end <= newEvent.start) {
        return "invalid time range";
    }

    // Check conflicts
    for (const event of events) {
        const overlaps =
            newEvent.start < event.end && newEvent.end > event.start;

        if (overlaps) {
            if (!allowConflict) {
                // Higher priority can replace lower priority
                if (
                    (newEvent.priority === "high" &&
                        event.priority !== "high") ||
                    (newEvent.priority === "normal" &&
                        event.priority === "low")
                ) {
                    continue; // allow overwrite
                }

                return `conflict with ${event.title}`;
            }
        }
    }

    // Location rules
    if (newEvent.location) {
        if (!newEvent.isOnline && newEvent.location === "Main Hall") {
            const sameLocation = events.find(
                (e) =>
                    e.location === "Main Hall" &&
                    e.start < newEvent.end &&
                    e.end > newEvent.start
            );
            if (sameLocation) {
                return `location busy: ${newEvent.location}`;
            }
        }
    }

    // Working hours: 8–22
    if (newEvent.start.getHours() < 8 || newEvent.end.getHours() > 22) {
        return "outside working hours";
    }

    // Add event
    events.push(newEvent);
    return "scheduled";
}
