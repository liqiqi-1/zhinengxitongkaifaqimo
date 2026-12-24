package cn.liqiqi.labflow.entity;

import java.time.LocalDate;

public class DailyBookingMetric {
    private LocalDate bookingDate;
    private long scheduledBookings;
    private long conflicts;

    public LocalDate getBookingDate() { return bookingDate; }
    public void setBookingDate(LocalDate bookingDate) { this.bookingDate = bookingDate; }
    public long getScheduledBookings() { return scheduledBookings; }
    public void setScheduledBookings(long scheduledBookings) { this.scheduledBookings = scheduledBookings; }
    public long getConflicts() { return conflicts; }
    public void setConflicts(long conflicts) { this.conflicts = conflicts; }
}
