package cn.liqiqi.labflow.entity;

public class BookingAnalyticsTotals {
    private long totalApplications;
    private long pendingBookings;
    private long approvedBookings;
    private long rejectedBookings;
    private long conflictBookings;

    public long getTotalApplications() { return totalApplications; }
    public void setTotalApplications(long totalApplications) { this.totalApplications = totalApplications; }
    public long getPendingBookings() { return pendingBookings; }
    public void setPendingBookings(long pendingBookings) { this.pendingBookings = pendingBookings; }
    public long getApprovedBookings() { return approvedBookings; }
    public void setApprovedBookings(long approvedBookings) { this.approvedBookings = approvedBookings; }
    public long getRejectedBookings() { return rejectedBookings; }
    public void setRejectedBookings(long rejectedBookings) { this.rejectedBookings = rejectedBookings; }
    public long getConflictBookings() { return conflictBookings; }
    public void setConflictBookings(long conflictBookings) { this.conflictBookings = conflictBookings; }
}
