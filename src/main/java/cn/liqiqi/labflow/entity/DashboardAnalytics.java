package cn.liqiqi.labflow.entity;

import java.time.LocalDate;
import java.util.List;

public record DashboardAnalytics(
        LocalDate startDate,
        LocalDate endDate,
        int periodDays,
        long totalApplications,
        long pendingBookings,
        long approvedBookings,
        long rejectedBookings,
        long conflictBookings,
        List<DailyBookingMetric> dailyBookings,
        List<EquipmentBookingMetric> equipmentRanking) {
}
